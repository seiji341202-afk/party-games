import {
  ref,
  update,
  onValue,
  get,
  runTransaction,
  onDisconnect,
} from 'firebase/database';

import { db } from './firebase';

export async function createRoom(roomId, initialData) {
  const result = await runTransaction(ref(db, `rooms/${roomId}`), (currentRoom) => {
    if (currentRoom !== null) return undefined;
    return initialData;
  });

  if (!result.committed) {
    throw new Error('部屋番号が重複しました。もう一度お試しください');
  }
}

export async function getRoom(roomId) {
  const snapshot = await get(ref(db, `rooms/${roomId}`));
  return snapshot.val();
}

export async function joinRoom(roomId, player) {
  const roomRef = ref(db, `rooms/${roomId}`);
  let failureMessage = '';

  const result = await runTransaction(roomRef, (room) => {
    if (!room) {
      failureMessage = '存在しない部屋番号です';
      return undefined;
    }

    if (!room.hostId) {
      failureMessage = 'ホストがいない部屋です';
      return undefined;
    }

    const disconnectedPlayers = room.disconnectedPlayers || {};
    const currentPlayers = (room.players || []).filter(
      (currentPlayer) => currentPlayer && !disconnectedPlayers[currentPlayer.id],
    );
    const filteredPlayers = currentPlayers.filter(
      (currentPlayer) => currentPlayer.id !== player.id,
    );

    return {
      ...room,
      players: [...filteredPlayers, player],
      disconnectedPlayers: {
        ...disconnectedPlayers,
        [player.id]: null,
      },
    };
  });

  if (!result.committed) {
    throw new Error(failureMessage || '部屋への参加に失敗しました');
  }
}

export async function armDisconnectCleanup(roomId, playerId, isHost) {
  const disconnectRef = isHost
    ? ref(db, `rooms/${roomId}`)
    : ref(db, `rooms/${roomId}/disconnectedPlayers/${playerId}`);
  const operation = onDisconnect(disconnectRef);

  if (isHost) {
    await operation.remove();
  } else {
    await operation.set(true);
  }

  return operation;
}

export async function cancelDisconnectCleanup(operation) {
  if (operation) await operation.cancel();
}

export async function leaveRoom(roomId, playerId) {
  const roomRef = ref(db, `rooms/${roomId}`);

  await runTransaction(roomRef, (room) => {
    if (!room) return null;

    const disconnectedPlayers = room.disconnectedPlayers || {};
    const nextPlayers = (room.players || []).filter(
      (player) => player && player.id !== playerId && !disconnectedPlayers[player.id],
    );

    if (room.hostId === playerId || nextPlayers.length === 0) {
      return null;
    }

    return {
      ...room,
      players: nextPlayers,
      disconnectedPlayers: {
        ...disconnectedPlayers,
        [playerId]: null,
      },
    };
  });
}

function flattenUpdate(value, prefix = '', result = {}) {
  if (
    value !== null
    && typeof value === 'object'
    && !Array.isArray(value)
  ) {
    const entries = Object.entries(value);

    if (entries.length === 0 && prefix) {
      result[prefix] = null;
      return result;
    }

    entries.forEach(([key, childValue]) => {
      flattenUpdate(childValue, prefix ? `${prefix}/${key}` : key, result);
    });

    return result;
  }

  if (prefix) result[prefix] = value;
  return result;
}

export async function updateRoomState(roomId, data) {
  await update(ref(db, `rooms/${roomId}`), flattenUpdate(data));
}

export function listenRoom(roomId, callback) {
  const roomRef = ref(db, `rooms/${roomId}`);

  return onValue(roomRef, (snapshot) => {
    const room = snapshot.val();

    if (!room) {
      callback(null);
      return;
    }

    const disconnectedPlayers = room.disconnectedPlayers || {};
    callback({
      ...room,
      players: (room.players || []).filter(
        (player) => player && !disconnectedPlayers[player.id],
      ),
    });
  });
}

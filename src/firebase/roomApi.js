import {
  ref,
  set,
  update,
  onValue,
  get,
  remove,
} from 'firebase/database';

import { db } from './firebase';

export async function createRoom(roomId, initialData) {
  await set(ref(db, `rooms/${roomId}`), initialData);
}

export async function getRoom(roomId) {
  const snapshot = await get(ref(db, `rooms/${roomId}`));
  return snapshot.val();
}

export async function joinRoom(roomId, player) {
  const roomRef = ref(db, `rooms/${roomId}`);
  const roomSnapshot = await get(roomRef);
  const room = roomSnapshot.val();

  if (!room) {
    throw new Error('存在しない部屋番号です');
  }

  if (!room.hostId) {
    throw new Error('ホストがいない部屋です');
  }

  const currentPlayers = room.players || [];

  const filteredPlayers = currentPlayers.filter(
    (currentPlayer) => currentPlayer.id !== player.id,
  );

  await update(roomRef, {
    players: [...filteredPlayers, player],
  });
}

export async function leaveRoom(roomId, playerId) {
  const roomRef = ref(db, `rooms/${roomId}`);
  const roomSnapshot = await get(roomRef);
  const room = roomSnapshot.val();

  if (!room) return;

  const currentPlayers = room.players || [];

  const nextPlayers = currentPlayers.filter(
    (player) => player.id !== playerId,
  );

  if (room.hostId === playerId || nextPlayers.length === 0) {
    await remove(roomRef);
    return;
  }

  await update(roomRef, {
    players: nextPlayers,
  });
}

export async function updateRoomState(roomId, data) {
  await update(ref(db, `rooms/${roomId}`), data);
}

export function listenRoom(roomId, callback) {
  const roomRef = ref(db, `rooms/${roomId}`);

  return onValue(roomRef, (snapshot) => {
    callback(snapshot.val());
  });
}
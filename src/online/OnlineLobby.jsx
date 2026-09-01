import { useEffect, useMemo, useRef, useState } from 'react';
import {
  armDisconnectCleanup,
  cancelDisconnectCleanup,
  createRoom,
  joinRoom,
  leaveRoom,
  listenRoom,
  updateRoomState,
} from '../firebase/roomApi';
import { OnlineAverageEscapeGame } from '../games/averageEscape/OnlineAverageEscapeGame';
import { OnlineMajorityJackGame } from '../games/majorityJack/OnlineMajorityJackGame';
import { OnlineRankingDraftGame } from '../games/rankingDraft/OnlineRankingDraftGame';
import { OnlineKansouGoiGame } from '../games/kansouGoi/OnlineKansouGoiGame';
import { OnlineSmartWerewolfGame } from '../games/smartWerewolf/OnlineSmartWerewolfGame';
import { OnlineFrontlineSevenGame } from '../games/frontlineSeven/OnlineFrontlineSevenGame';
import { OnlineProvidenceGame } from '../games/providence/OnlineProvidenceGame';
import { OnlineBombOniGame } from '../games/bombOni/OnlineBombOniGame';
import { OnlineCommonSenseEscapeGame } from '../games/commonSenseEscape/OnlineCommonSenseEscapeGame';
import { OnlineChikiChikiChickenRaceGame } from '../games/chikiChikiChickenRace/OnlineChikiChikiChickenRaceGame';
import { OnlineNgWordGame } from '../games/ngWord/OnlineNgWordGame';
import { OnlineMatchingPairtrisGame } from '../games/matchingPairtris/OnlineMatchingPairtrisGame';
import { OnlineNiceAuctionGame } from '../games/niceAuction/OnlineNiceAuctionGame';
import { OnlineShittakaKingGame } from '../games/shittakaKing/OnlineShittakaKingGame';
import { OnlineSugorokuParaleloGame } from '../games/sugorokuParalelo/OnlineSugorokuParaleloGame';
import { OnlineBudgetMeetingGame } from '../games/budgetMeeting/OnlineBudgetMeetingGame';
import { OnlineBibiBingoGame } from '../games/bibiBingo/OnlineBibiBingoGame';
import { GameSessionBoundary } from '../components/GameSessionContext';
import './OnlineLobby.css';

function createRoomId() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function createPlayerId() {
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function getPlayableInfo(game, playerTotal) {
  let playable = game.status === 'プレイ可能';
  let reason = game.status;

  if (typeof game.minPlayers === 'number' && playerTotal < game.minPlayers) {
    playable = false;
    reason = '人数が少ないため';
  }

  if (typeof game.maxPlayers === 'number' && playerTotal > game.maxPlayers) {
    playable = false;
    reason = '人数が多いため';
  }

  return {
    ...game,
    playable,
    reason,
  };
}

export function OnlineLobby({
  onlineGames = [],
  onBack,
  onOpenSingle,
  defaultPlayerName = 'プレイヤー',
}) {
  const [mode, setMode] = useState('menu');
  const [roomId, setRoomId] = useState('');
  const [joinRoomId, setJoinRoomId] = useState('');
  const [playerName, setPlayerName] = useState(defaultPlayerName?.trim() || 'プレイヤー');
  const [playerId, setPlayerId] = useState(() => createPlayerId());
  const [room, setRoom] = useState(null);
  const [message, setMessage] = useState('');
  const disconnectOperationRef = useRef(null);

  const playerTotal = room?.players?.length || 0;
  const isHost = room?.hostId === playerId;

  const sortedOnlineGames = useMemo(() => {
    return [...onlineGames]
      .map((game) => getPlayableInfo(game, playerTotal))
      .sort((a, b) => Number(b.playable) - Number(a.playable));
  }, [onlineGames, playerTotal]);

  useEffect(() => {
    if (!roomId) return undefined;

    const unsubscribe = listenRoom(roomId, (nextRoom) => {
      setRoom(nextRoom);

      if (!nextRoom && mode === 'room') {
        setMessage('部屋が解散されました');
        setMode('menu');
        setRoomId('');
      }
    });

    return () => {
      unsubscribe();
    };
  }, [roomId, mode]);

  useEffect(() => {
    if (!roomId) {
      setPlayerName(defaultPlayerName?.trim() || 'プレイヤー');
    }
  }, [defaultPlayerName, roomId]);

  async function handleCreateRoom() {
    try {
      setMessage('部屋を作成中...');

      const nextPlayerId = createPlayerId();

      const hostPlayer = {
        id: nextPlayerId,
        name: playerName.trim() || 'ホスト',
        isHost: true,
        joinedAt: Date.now(),
      };

      let nextRoomId = '';
      let lastError = null;

      for (let attempt = 0; attempt < 5; attempt += 1) {
        nextRoomId = createRoomId();

        try {
          await createRoom(nextRoomId, {
            roomId: nextRoomId,
            game: null,
            status: 'waiting',
            hostId: nextPlayerId,
            players: [hostPlayer],
            createdAt: Date.now(),
            state: {
              text: '部屋を作成しました',
              count: 0,
            },
          });
          lastError = null;
          break;
        } catch (error) {
          lastError = error;
        }
      }

      if (lastError) throw lastError;

      try {
        disconnectOperationRef.current = await armDisconnectCleanup(
          nextRoomId,
          nextPlayerId,
          true,
        );
      } catch (disconnectError) {
        console.warn('切断時の部屋削除を登録できませんでした', disconnectError);
      }

      setPlayerId(nextPlayerId);
      setRoomId(nextRoomId);
      setJoinRoomId('');
      setMode('room');
      setMessage('部屋を作成しました');
    } catch (error) {
      console.error(error);
      setMessage(`部屋作成に失敗しました：${error.message}`);
    }
  }

  async function handleJoinRoom() {
    try {
      const targetRoomId = joinRoomId.trim();

      if (!targetRoomId) {
        setMessage('部屋番号を入力してください');
        return;
      }

      setMessage('部屋に参加中...');

      const nextPlayerId = createPlayerId();

      await joinRoom(targetRoomId, {
        id: nextPlayerId,
        name: playerName.trim() || 'ゲスト',
        isHost: false,
        joinedAt: Date.now(),
      });

      try {
        disconnectOperationRef.current = await armDisconnectCleanup(
          targetRoomId,
          nextPlayerId,
          false,
        );
      } catch (disconnectError) {
        console.warn('切断時の退出処理を登録できませんでした', disconnectError);
      }

      setPlayerId(nextPlayerId);
      setRoomId(targetRoomId);
      setMode('room');
      setMessage('部屋に参加しました');
    } catch (error) {
      console.error(error);
      setMessage(`部屋参加に失敗しました：${error.message}`);
    }
  }

  async function handleLeaveRoom() {
    try {
      await cancelDisconnectCleanup(disconnectOperationRef.current);
    } catch (disconnectError) {
      console.warn('切断時処理の解除に失敗しました', disconnectError);
    }
    disconnectOperationRef.current = null;

    if (roomId && playerId) {
      await leaveRoom(roomId, playerId);
    }

    setMode('menu');
    setRoomId('');
    setRoom(null);
    setMessage('部屋から退出しました');
  }

  async function handleBackToPlayStyle() {
    try {
      await cancelDisconnectCleanup(disconnectOperationRef.current);
    } catch (disconnectError) {
      console.warn('切断時処理の解除に失敗しました', disconnectError);
    }
    disconnectOperationRef.current = null;

    if (roomId && playerId) {
      await leaveRoom(roomId, playerId);
    }

    setMode('menu');
    setRoomId('');
    setRoom(null);
    setMessage('');

    if (onBack) {
      onBack();
    }
  }

  async function handleTestUpdate() {
    if (!roomId || !room || !isHost) return;

    await updateRoomState(roomId, {
      state: {
        ...(room.state || {}),
        text: `${playerName} が更新しました`,
        count: (room.state?.count || 0) + 1,
        updatedAt: Date.now(),
      },
    });
  }

  async function handleSelectOnlineGame(game) {
    if (!roomId || !game.playable || !isHost) return;

    await updateRoomState(roomId, {
      game: game.id,
      status: 'game-selected',
      state: {
        ...(room?.state || {}),
        selectedGameTitle: game.title,
        text: `${game.title}を選択しました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function handleBackToRoomGameList() {
    if (!roomId || !isHost) return;

    await updateRoomState(roomId, {
      game: null,
      status: 'waiting',

      averageEscape: null,
      majorityJack: null,
      rankingDraft: null,
      kansouGoi: null,
      smartWerewolf: null,
      frontlineSeven: null,
      providence: null,
      bombOni: null,
      commonSenseEscape: null,
      chikiChikiChickenRace: null,
      ngWord: null,
      matchingPairtris: null,
      niceAuction: null,
      shittakaKing: null,
      sugorokuParalelo: null,
      budgetMeeting: null,
      bibiBingo: null,

      state: {
        ...(room?.state || {}),
        text: 'ゲーム一覧に戻りました',
        selectedGameTitle: '',
        updatedAt: Date.now(),
      },
    });
  }

  if (mode === 'menu') {
    return (
      <div className="online-lobby">
        <section className="screen-card online-card">
          <p className="eyebrow">ONLINE ROOM</p>
          <h2>複数端末プレイ</h2>

          <button
            type="button"
            className="online-single-play-btn"
            onClick={() => onOpenSingle?.()}
          >
            1端末プレイへ
          </button>

          <label className="online-field">
            <span>名前</span>
            <input
              type="text"
              value={playerName}
              onChange={(event) => setPlayerName(event.target.value)}
              placeholder="名前"
            />
          </label>

          <button type="button" className="primary-btn" onClick={handleCreateRoom}>
            部屋を作る
          </button>

          <div className="online-divider">または</div>

          <label className="online-field">
            <span>部屋番号</span>
            <input
              type="text"
              inputMode="numeric"
              value={joinRoomId}
              onChange={(event) => setJoinRoomId(event.target.value)}
              placeholder="4821"
            />
          </label>

          <button type="button" className="secondary-btn" onClick={handleJoinRoom}>
            部屋に入る
          </button>

          {message ? <p className="online-message">{message}</p> : null}
        </section>
      </div>
    );
  }

  if (room?.game) {
    let OnlineGameComponent = null;

    if (room.game === 'average-escape-online') OnlineGameComponent = OnlineAverageEscapeGame;
    if (room.game === 'majority-jack-online') OnlineGameComponent = OnlineMajorityJackGame;
    if (room.game === 'ranking-draft-online') OnlineGameComponent = OnlineRankingDraftGame;
    if (room.game === 'kansou-goi-online') OnlineGameComponent = OnlineKansouGoiGame;
    if (room.game === 'smart-werewolf-online') OnlineGameComponent = OnlineSmartWerewolfGame;
    if (room.game === 'frontline-seven-online') OnlineGameComponent = OnlineFrontlineSevenGame;
    if (room.game === 'providence-online') OnlineGameComponent = OnlineProvidenceGame;
    if (room.game === 'bomb-oni-online') OnlineGameComponent = OnlineBombOniGame;
    if (room.game === 'common-sense-escape-online') OnlineGameComponent = OnlineCommonSenseEscapeGame;
    if (room.game === 'chiki-chiki-chicken-race-online') {OnlineGameComponent = OnlineChikiChikiChickenRaceGame;}
    if (room.game === 'ng-word-online') {OnlineGameComponent = OnlineNgWordGame;}
    if (room.game === 'matching-pairtris-online') {OnlineGameComponent = OnlineMatchingPairtrisGame;}
    if (room.game === 'nice-auction-online') {OnlineGameComponent = OnlineNiceAuctionGame;}
    if (room.game === 'shittaka-king-online') OnlineGameComponent = OnlineShittakaKingGame;
    if (room.game === 'sugoroku-paralelo-online') {OnlineGameComponent = OnlineSugorokuParaleloGame;}
    if (room.game === 'budget-meeting-online') {OnlineGameComponent = OnlineBudgetMeetingGame;}
    if (room.game === 'bibi-bingo-online') {OnlineGameComponent = OnlineBibiBingoGame;}

    if (OnlineGameComponent) {
      return (
        <div className="online-lobby">
          <section className="screen-card online-card">
            {isHost ? (
              <button
                type="button"
                className="secondary-btn"
                onClick={handleBackToRoomGameList}
              >
                同じ部屋のゲーム一覧へ戻る
              </button>
            ) : null}
          </section>

          <GameSessionBoundary isController={isHost}>
            <OnlineGameComponent
              roomId={roomId}
              room={room}
              playerId={playerId}
            />
          </GameSessionBoundary>
        </div>
      );
    }
  }

  return (
    <div className="online-lobby">
      <section className="screen-card online-card">
        <p className="eyebrow">ONLINE ROOM</p>
        <h2>部屋番号：{roomId}</h2>

        <p className="online-message">
          別端末で、この部屋番号を入力してください。
        </p>

        <div className="online-player-list">
          <h3>参加者</h3>

          {(room?.players || []).map((player) => (
            <div
              key={player.id}
              className={`online-player ${player.id === playerId ? 'me' : ''}`}
            >
              <span>{player.name}</span>
              <small>{player.isHost ? 'ホスト' : 'ゲスト'}</small>
            </div>
          ))}
        </div>

        <div className="online-game-list">
          <h3>対応ゲーム</h3>

          {sortedOnlineGames.length > 0 ? (
            sortedOnlineGames.map((game) => (
              <button
                key={game.id}
                type="button"
                className={[
                  "online-game-card",
                  !game.playable ? "disabled" : "",
                ].join(" ")}
                disabled={!game.playable || !isHost}
                onClick={() => handleSelectOnlineGame(game)}
              >

                <div className="online-game-image">

                  {game.image ? (
                    <img
                      src={game.image}
                      alt={game.title}
                    />
                  ) : (
                    <span>
                      {game.title.slice(0,2)}
                    </span>
                  )}

                </div>

                <strong>{game.title}</strong>

                <small>
                  {game.minPlayers}〜{game.maxPlayers}人 / {game.reason}
                </small>

              </button>
            ))
          ) : (
            <p className="online-message">
              まだ複数端末プレイ対応ゲームが登録されていません。
            </p>
          )}
        </div>

        <button type="button" className="secondary-btn" onClick={handleLeaveRoom}>
          部屋から退出
        </button>
      </section>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import {
  BOMB_ONI_FIELD,
  BOMB_ONI_MAPS,
  getBombOniMap,
  getPlayerSize,
  getHitSize,
} from './bombOniMaps';
import './BombOniGame.css';

const RULE_IMAGE_PATH = '/rules/bomb-oni-1.png';

const ROUND_TIME = 30;
const TOTAL_ROUNDS = 5;

const PLAYER_SPEED = 2.8;
const BOMB_SPEED_MULTIPLIER = 1.15;
const POST_PASS_BOOST = 1.3;

const PASS_LOCK_TIME = 2000;
const START_PROTECT_TIME = 1000;
const POST_PASS_BOOST_TIME = 500;

const MOVE_TICK_RATE = 1000 / 15;
const COLLISION_TICK_RATE = 80;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isCircleRectHit(circleX, circleY, radius, rect) {
  const rectLeft = rect.x - rect.width / 2;
  const rectRight = rect.x + rect.width / 2;
  const rectTop = rect.y - rect.height / 2;
  const rectBottom = rect.y + rect.height / 2;

  const closestX = clamp(circleX, rectLeft, rectRight);
  const closestY = clamp(circleY, rectTop, rectBottom);

  return Math.hypot(circleX - closestX, circleY - closestY) < radius;
}

function hitsObstacle(x, y, radius, map) {
  return map.obstacles.some((obstacle) =>
    isCircleRectHit(x, y, radius, obstacle)
  );
}

function randomChoice(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function createInitialPlayers(roomPlayers, mapId, oldPlayers = {}) {
  const map = getBombOniMap(mapId);

  return roomPlayers.reduce((acc, player, index) => {
    const spawn = map.spawnPoints[index % map.spawnPoints.length];

    acc[player.id] = {
      id: player.id,
      name: player.name,
      x: spawn.x,
      y: spawn.y,
      moveX: 0,
      moveY: 0,
      score: oldPlayers[player.id]?.score || 0,
      boostUntil: 0,
      cannotReturnTo: null,
      cannotReturnUntil: 0,
    };

    return acc;
  }, {});
}

export function OnlineBombOniGame({ room, roomId, playerId }) {
  const roomPlayers = room?.players || [];
  const gameData = room?.bombOni || {};

  const phase = gameData.phase || 'waiting';
  const round = gameData.round || 1;
  const roundTotal = gameData.roundTotal || TOTAL_ROUNDS;
  const mapId = gameData.mapId || 'simple';
  const map = getBombOniMap(mapId);

  const players = gameData.players || {};
  const bombHolderId = gameData.bombHolderId || null;

  const roundEndsAt = gameData.roundEndsAt || null;
  const roundStartedAt = gameData.roundStartedAt || 0;

  const isHost = room?.hostId === playerId;
  const myPlayer = players[playerId];

  const playerSize = getPlayerSize(roomPlayers.length);
  const hitSize = getHitSize(roomPlayers.length);

  const [timeLeft, setTimeLeft] = useState(ROUND_TIME);
  const [stickVisual, setStickVisual] = useState({ x: 0, y: 0 });
  const [selectedMapId, setSelectedMapId] = useState(mapId);

  const finishedRoundRef = useRef(false);
  const lastCollisionAtRef = useRef(0);

  const latestRef = useRef({
    gameData,
    players,
    bombHolderId,
    round,
    roundTotal,
    phase,
    roundEndsAt,
    roundStartedAt,
  });

  const pressedKeys = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
  });

  const joystickRef = useRef({
    active: false,
    x: 0,
    y: 0,
  });

  useEffect(() => {
    latestRef.current = {
      gameData,
      players,
      bombHolderId,
      round,
      roundTotal,
      phase,
      roundEndsAt,
      roundStartedAt,
    };
  }, [
    gameData,
    players,
    bombHolderId,
    round,
    roundTotal,
    phase,
    roundEndsAt,
    roundStartedAt,
  ]);

  const sortedPlayers = useMemo(() => {
    return Object.values(players).sort((a, b) => b.score - a.score);
  }, [players]);

  useEffect(() => {
    if (phase !== 'playing' || !roundEndsAt) {
      setTimeLeft(ROUND_TIME);
      finishedRoundRef.current = false;
      return undefined;
    }

    finishedRoundRef.current = false;

    const interval = window.setInterval(() => {
      const remain = Math.max(
        0,
        Math.ceil((roundEndsAt - Date.now()) / 1000),
      );

      setTimeLeft(remain);

      if (isHost && remain <= 0 && !finishedRoundRef.current) {
        finishedRoundRef.current = true;
        finishRound();
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [phase, roundEndsAt, isHost]);

  useEffect(() => {
    if (phase !== 'playing') return undefined;

    function handleKeyDown(event) {
      if (event.key === 'ArrowUp' || event.key === 'w') pressedKeys.current.up = true;
      if (event.key === 'ArrowDown' || event.key === 's') pressedKeys.current.down = true;
      if (event.key === 'ArrowLeft' || event.key === 'a') pressedKeys.current.left = true;
      if (event.key === 'ArrowRight' || event.key === 'd') pressedKeys.current.right = true;
    }

    function handleKeyUp(event) {
      if (event.key === 'ArrowUp' || event.key === 'w') pressedKeys.current.up = false;
      if (event.key === 'ArrowDown' || event.key === 's') pressedKeys.current.down = false;
      if (event.key === 'ArrowLeft' || event.key === 'a') pressedKeys.current.left = false;
      if (event.key === 'ArrowRight' || event.key === 'd') pressedKeys.current.right = false;
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [phase]);

  useEffect(() => {
    if (!myPlayer || phase !== 'playing') return undefined;

    const moveLoop = window.setInterval(() => {
      moveMyPlayer();
    }, MOVE_TICK_RATE);

    return () => window.clearInterval(moveLoop);
  }, [phase, playerId, roomId, playerSize]);

  useEffect(() => {
    if (!isHost || phase !== 'playing') return undefined;

    const collisionLoop = window.setInterval(() => {
      checkBombCollision();
    }, COLLISION_TICK_RATE);

    return () => window.clearInterval(collisionLoop);
  }, [isHost, phase, roomId, hitSize]);

  async function startGame() {
    if (!isHost) return;
    if (roomPlayers.length < 3) return;

    const initialPlayers = createInitialPlayers(roomPlayers, selectedMapId);
    const firstBomb = randomChoice(roomPlayers);
    const now = Date.now();

    await updateRoomState(roomId, {
      status: 'playing',
      bombOni: {
        phase: 'playing',
        round: 1,
        roundTotal: TOTAL_ROUNDS,
        mapId: selectedMapId,
        players: initialPlayers,
        bombHolderId: firstBomb.id,
        roundStartedAt: now,
        roundEndsAt: now + ROUND_TIME * 1000,
        explodedPlayerId: null,
      },
      state: {
        ...(room?.state || {}),
        selectedGameTitle: 'ボムおに！',
        text: 'ボムおに開始',
        updatedAt: now,
      },
    });
  }

    async function moveMyPlayer() {
    const latest = latestRef.current;

    if (latest.phase !== 'playing') return;

    const currentPlayer = latest.players[playerId];

    if (!currentPlayer) return;

    let moveX = 0;
    let moveY = 0;

    if (pressedKeys.current.up) moveY -= 1;
    if (pressedKeys.current.down) moveY += 1;
    if (pressedKeys.current.left) moveX -= 1;
    if (pressedKeys.current.right) moveX += 1;

    moveX += joystickRef.current.x;
    moveY += joystickRef.current.y;

    const length = Math.hypot(moveX, moveY);

    if (length > 0) {
        moveX /= length;
        moveY /= length;
    }

    if (length === 0) return;

    let speed = PLAYER_SPEED;

    if (latest.bombHolderId === playerId) {
        speed *= BOMB_SPEED_MULTIPLIER;
    }

    if (Date.now() < currentPlayer.boostUntil) {
        speed *= POST_PASS_BOOST;
    }

    const currentMap = getBombOniMap(latest.gameData.mapId || 'simple');

    const rawNextX = clamp(
        currentPlayer.x + moveX * speed,
        playerSize,
        BOMB_ONI_FIELD.width - playerSize,
    );

    const rawNextY = clamp(
        currentPlayer.y + moveY * speed,
        playerSize,
        BOMB_ONI_FIELD.height - playerSize,
    );

    let nextX = rawNextX;
    let nextY = rawNextY;

    const radius = playerSize / 2 - 4;

    if (hitsObstacle(rawNextX, currentPlayer.y, radius, currentMap)) {
        nextX = currentPlayer.x;
    }

    if (hitsObstacle(nextX, rawNextY, radius, currentMap)) {
        nextY = currentPlayer.y;
    }

    await updateRoomState(roomId, {
        [`bombOni/players/${playerId}`]: {
        ...currentPlayer,
        x: nextX,
        y: nextY,
        moveX,
        moveY,
        },
    });
    }

  async function checkBombCollision() {
    const latest = latestRef.current;

    if (latest.phase !== 'playing') return;

    const holderId = latest.bombHolderId;
    const currentPlayers = latest.players;
    const holder = currentPlayers[holderId];

    if (!holder) return;

    const now = Date.now();

    if (now - lastCollisionAtRef.current < 250) return;
    if (now < latest.roundStartedAt + START_PROTECT_TIME) return;

    const target = Object.values(currentPlayers).find((player) => {
      if (player.id === holder.id) return false;

      if (
        holder.cannotReturnTo === player.id &&
        now < holder.cannotReturnUntil
      ) {
        return false;
      }

      return distance(holder, player) <= hitSize;
    });

    if (!target) return;

    lastCollisionAtRef.current = now;

    await updateRoomState(roomId, {
      'bombOni/bombHolderId': target.id,

      [`bombOni/players/${holder.id}`]: {
        ...holder,
        boostUntil: now + POST_PASS_BOOST_TIME,
        cannotReturnTo: null,
        cannotReturnUntil: 0,
      },

      [`bombOni/players/${target.id}`]: {
        ...target,
        cannotReturnTo: holder.id,
        cannotReturnUntil: now + PASS_LOCK_TIME,
      },

      state: {
        ...(room?.state || {}),
        text: `${holder.name} → ${target.name}`,
        updatedAt: now,
      },
    });
  }

  async function finishRound() {
    const latest = latestRef.current;

    if (latest.phase !== 'playing') return;

    const loserId = latest.bombHolderId;
    const nextPlayers = {};

    Object.values(latest.players).forEach((player) => {
      nextPlayers[player.id] = {
        ...player,
        score: player.id === loserId ? player.score : player.score + 1,
        moveX: 0,
        moveY: 0,
      };
    });

    const isFinalRound = latest.round >= latest.roundTotal;
    const now = Date.now();

    await updateRoomState(roomId, {
      bombOni: {
        ...latest.gameData,
        phase: isFinalRound ? 'final' : 'roundResult',
        players: nextPlayers,
        explodedPlayerId: loserId,
      },
      state: {
        ...(room?.state || {}),
        text: `${latest.players[loserId]?.name} が爆発！`,
        updatedAt: now,
      },
    });
  }

  async function nextRound() {
    if (!isHost) return;

    const latest = latestRef.current;
    const resetPlayers = createInitialPlayers(roomPlayers, mapId, latest.players);
    const firstBomb = randomChoice(roomPlayers);
    const now = Date.now();

    await updateRoomState(roomId, {
      bombOni: {
        phase: 'playing',
        round: latest.round + 1,
        roundTotal: latest.roundTotal,
        mapId,
        players: resetPlayers,
        bombHolderId: firstBomb.id,
        roundStartedAt: now,
        roundEndsAt: now + ROUND_TIME * 1000,
        explodedPlayerId: null,
      },
      state: {
        ...(room?.state || {}),
        text: `${latest.round + 1}ラウンド開始`,
        updatedAt: now,
      },
    });
  }

  function handleStickStart(event) {
    event.preventDefault();
    joystickRef.current.active = true;
  }

  function handleStickMove(event) {
    if (!joystickRef.current.active) return;

    const touch = event.touches?.[0];

    if (!touch) return;

    const rect = event.currentTarget.getBoundingClientRect();

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = (touch.clientX - centerX) / (rect.width / 2);
    const dy = (touch.clientY - centerY) / (rect.height / 2);

    const nextX = clamp(dx, -1, 1);
    const nextY = clamp(dy, -1, 1);

    joystickRef.current.x = nextX;
    joystickRef.current.y = nextY;

    setStickVisual({ x: nextX, y: nextY });
  }

  function handleStickEnd() {
    joystickRef.current.active = false;
    joystickRef.current.x = 0;
    joystickRef.current.y = 0;
    setStickVisual({ x: 0, y: 0 });
  }

  const returnToSettings = () => updateRoomState(roomId, {
    bombOni: { ...gameData, phase: 'waiting' },
  });

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'final',
    onEnd: () => updateRoomState(roomId, { bombOni: { ...gameData, phase: 'final' } }),
    onReplaySame: startGame,
    onReplaySettings: returnToSettings,
  });

  if (phase === 'waiting') {
    return (
      <div className="bomb-oni-game">
        <section className="screen-card">
          <p className="eyebrow">ONLINE BOMB ONI</p>

          <h2>ボムおに！</h2>

          <div className="ae-online-rule-box">
            <span>ルール確認</span>

            <img src={RULE_IMAGE_PATH} alt="ボムおに ルール" />
          </div>

          <div className="bomb-score-grid">
            <div className="bomb-score-card">
              <span>参加人数</span>
              <strong>{roomPlayers.length}/6</strong>
            </div>

            <div className="bomb-score-card">
              <span>ラウンド</span>
              <strong>{TOTAL_ROUNDS}</strong>
            </div>
          </div>

          <div className="bomb-map-select">
            <h3>ステージ選択</h3>

            <div className="bomb-map-grid">
              {BOMB_ONI_MAPS.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  className={[
                    'bomb-map-card',
                    selectedMapId === stage.id ? 'active' : '',
                  ].join(' ')}
                  onClick={() => setSelectedMapId(stage.id)}
                  disabled={!isHost}
                >
                  <strong>{stage.name}</strong>
                  <span>{stage.description}</span>
                </button>
              ))}
            </div>

            {!isHost ? (
              <p className="bomb-message">
                ステージはホストが選択します
              </p>
            ) : null}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startGame}
              disabled={roomPlayers.length < 3}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="bomb-message">
              ホストを待っています
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'roundResult') {
    const loser = players[gameData.explodedPlayerId];

    return (
      <div className="bomb-oni-game">
        <section className="screen-card">
          <p className="eyebrow">ROUND RESULT</p>

          <h2>💥 爆発！</h2>

          <p className="bomb-message">
            {loser?.name} が爆弾を持っていました！
          </p>

          <div className="bomb-score-list">
            {sortedPlayers.map((player) => (
              <div key={player.id} className="bomb-score-row">
                <strong>{player.name}</strong>
                <span>{player.score}点</span>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={nextRound}
            >
              次ラウンド
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'final') {
    const winner = sortedPlayers[0];

    return (
      <div className="bomb-oni-game">
        <section className="screen-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>

          <h2>👑 {winner?.name} 勝利！</h2>

          <div className="bomb-score-list">
            {sortedPlayers.map((player) => (
              <div key={player.id} className="bomb-score-row">
                <strong>{player.name}</strong>
                <span>{player.score}点</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="bomb-oni-game">
      <section className="screen-card">
        <div className="bomb-top-bar">
          <div>
            ROUND {round}/{roundTotal}
          </div>

          <div className={timeLeft <= 5 ? 'danger' : ''}>
            ⏱{timeLeft <= 5 ? '???' : `${timeLeft}s`}
          </div>
        </div>

        <div
          className={[
            'bomb-field',
            timeLeft <= 5 ? 'danger' : '',
          ].join(' ')}
          style={{
            width: BOMB_ONI_FIELD.width,
            height: BOMB_ONI_FIELD.height,
          }}
        >
          {map.obstacles.map((obstacle, index) => (
            <div
              key={`obstacle-${index}`}
              className="bomb-obstacle"
              style={{
                left: obstacle.x - obstacle.width / 2,
                top: obstacle.y - obstacle.height / 2,
                width: obstacle.width,
                height: obstacle.height,
              }}
            />
          ))}

          {Object.values(players).map((player) => (
            <div
              key={player.id}
              className={[
                'bomb-player',
                bombHolderId === player.id ? 'bomb-holder' : '',
                player.id === playerId ? 'me' : '',
              ].join(' ')}
              style={{
                width: playerSize,
                height: playerSize,
                left: player.x - playerSize / 2,
                top: player.y - playerSize / 2,
              }}
            >
              <span>{player.name}</span>

              {bombHolderId === player.id ? (
                <div className="bomb-icon">💣</div>
              ) : null}
            </div>
          ))}
        </div>

        <div className="bomb-score-list">
          {sortedPlayers.map((player) => (
            <div key={player.id} className="bomb-score-row">
              <strong>{player.name}</strong>
              <span>{player.score}点</span>
            </div>
          ))}
        </div>

        <div className="bomb-stick-wrap">
          <div
            className="bomb-stick-base"
            onTouchStart={handleStickStart}
            onTouchMove={handleStickMove}
            onTouchEnd={handleStickEnd}
            onMouseDown={handleStickStart}
            onMouseMove={(event) => {
              if (!joystickRef.current.active) return;

              const rect = event.currentTarget.getBoundingClientRect();
              const centerX = rect.left + rect.width / 2;
              const centerY = rect.top + rect.height / 2;

              const dx = (event.clientX - centerX) / (rect.width / 2);
              const dy = (event.clientY - centerY) / (rect.height / 2);

              const nextX = clamp(dx, -1, 1);
              const nextY = clamp(dy, -1, 1);

              joystickRef.current.x = nextX;
              joystickRef.current.y = nextY;

              setStickVisual({ x: nextX, y: nextY });
            }}
            onMouseUp={handleStickEnd}
            onMouseLeave={handleStickEnd}
          >
            <div
              className="bomb-stick"
              style={{
                transform: `translate(${stickVisual.x * 30}px, ${stickVisual.y * 30}px)`,
              }}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

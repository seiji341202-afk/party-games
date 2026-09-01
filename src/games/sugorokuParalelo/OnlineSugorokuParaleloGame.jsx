import { useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import {
  SUGOROKU_PARALELO_MAP_IMAGE,
  SUGOROKU_PARALELO_BOARD_SIZE,
  SUGOROKU_PARALELO_GOAL_BONUS,
  SUGOROKU_PARALELO_MAX_MISSIONS,
  sugorokuParaleloMissionTemplates,
  sugorokuParaleloPinColors,
  getSugorokuParaleloSquare,
} from './sugorokuParaleloData';
import './OnlineSugorokuParaleloGame.css';

const RULE_IMAGE_PATH = '/rules/sugoroku-paralelo-1.png';

const DICE_MODES = [
  { id: 'low', label: '1〜3', min: 1, max: 3 },
  { id: 'high', label: '4〜6', min: 4, max: 6 },
  { id: 'normal', label: '1〜6', min: 1, max: 6 },
];

function shuffleArray(array) {
  return [...array].sort(() => Math.random() - 0.5);
}

function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function getDiceMode(game) {
  return DICE_MODES.find((mode) => mode.id === game?.diceMode) || DICE_MODES[2];
}

function rollDiceByMode(mode) {
  return Math.floor(Math.random() * (mode.max - mode.min + 1)) + mode.min;
}

function createMissionDeck() {
  return shuffleArray(sugorokuParaleloMissionTemplates);
}

function drawMission(deck, usedMissionIds = []) {
  const available = (deck || []).filter((mission) => !usedMissionIds.includes(mission.id));
  return available[0] || shuffleArray(sugorokuParaleloMissionTemplates)[0];
}

function createInitialStats() {
  return {
    greenStopCount: 0,
    yellowStopCount: 0,
    blueStopCount: 0,
    redStopCount: 0,
    sameSquareCount: 0,
    lastPlaceTurnCount: 0,
    afterPositionTurnCount: 0,
  };
}

function normalizePlayer(player) {
  return {
    ...player,
    pinColor: player.pinColor || 'red',
    position: player.position || 0,
    score: player.score || 0,
    skipNextTurn: Boolean(player.skipNextTurn),
    secretMissions: player.secretMissions || [],
    completedMissionIds: player.completedMissionIds || [],
    stats: {
      ...createInitialStats(),
      ...(player.stats || {}),
    },
  };
}

function createInitialGame(players) {
  const missionDeck = createMissionDeck();

  return {
    phase: 'playing',
    turnIndex: 0,
    currentTurnPlayerId: players[0]?.id || '',
    diceMode: 'normal',
    diceValue: null,
    isRolling: false,
    firstGoalPlayerId: '',
    firstPass10PlayerId: '',
    firstPass20PlayerId: '',
    log: ['ゲーム開始！'],
    players: players.map((player, index) => {
      const mission = missionDeck[index % missionDeck.length];
      const pinColor = sugorokuParaleloPinColors[index % sugorokuParaleloPinColors.length];

      return {
        id: player.id,
        name: player.name,
        pinColor: pinColor.id,
        position: 0,
        score: 0,
        skipNextTurn: false,
        secretMissions: [mission],
        completedMissionIds: [],
        stats: createInitialStats(),
      };
    }),
    missionDeck,
    winner: null,
  };
}

function isMissionCompleted(mission, player, game, nextPosition) {
  const stats = {
    ...createInitialStats(),
    ...(player.stats || {}),
  };

  const completedMissionIds = player.completedMissionIds || [];

  if (mission.type === 'greenStopCount') return stats.greenStopCount >= mission.target;
  if (mission.type === 'yellowStopCount') return stats.yellowStopCount >= mission.target;
  if (mission.type === 'blueStopCount') return stats.blueStopCount >= mission.target;
  if (mission.type === 'avoidRed') return stats.redStopCount === 0 && nextPosition >= 25;
  if (mission.type === 'avoidGreen') return stats.greenStopCount === 0 && nextPosition >= 25;

  if (mission.type === 'firstPassPosition') {
    if (mission.target === 10) return game.firstPass10PlayerId === player.id;
    if (mission.target === 20) return game.firstPass20PlayerId === player.id;
  }

  if (mission.type === 'sameSquareCount') return stats.sameSquareCount >= mission.target;
  if (mission.type === 'lastPlaceTurnCount') return stats.lastPlaceTurnCount >= mission.target;
  if (mission.type === 'afterPositionTurnCount') return stats.afterPositionTurnCount >= mission.target;
  if (mission.type === 'reachPosition') return nextPosition >= mission.target;
  if (mission.type === 'completedMissionCount') return completedMissionIds.length >= mission.target;

  return false;
}

function getNextTurnIndex(players, currentIndex) {
  return (currentIndex + 1) % players.length;
}

function getWinner(players) {
  const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
  const topScore = sortedPlayers[0]?.score ?? 0;

  return {
    topScore,
    winners: sortedPlayers.filter((player) => player.score === topScore),
    ranking: sortedPlayers,
  };
}

export function OnlineSugorokuParaleloGame({ roomId, room, playerId }) {
  const game = room?.sugorokuParalelo || null;
  const roomPlayers = room?.players || [];
  const isHost = room?.hostId === playerId;

  const gamePlayers = useMemo(() => {
    return (game?.players || []).map((player) => normalizePlayer(player));
  }, [game?.players]);

  const me = gamePlayers.find((player) => player.id === playerId);
  const currentPlayer = gamePlayers.find(
    (player) => player.id === game?.currentTurnPlayerId
  );
  const isMyTurn = game?.currentTurnPlayerId === playerId;

  const [rollingFace, setRollingFace] = useState(1);

  async function updateGame(nextGame) {
    await updateRoomState(roomId, {
      sugorokuParalelo: nextGame,
    });
  }

  async function handleStartGame() {
    if (!isHost || roomPlayers.length < 3) return;
    await updateGame(createInitialGame(roomPlayers.slice(0, 8)));
  }

  async function handleResetGame() {
    await updateGame(null);
  }

  async function handleChangeDiceMode(nextDiceMode) {
    if (!game || !isMyTurn || game.isRolling || game.phase !== 'playing') return;

    await updateGame({
      ...game,
      diceMode: nextDiceMode,
      diceValue: null,
      log: [
        `サイコロを${getDiceMode({ diceMode: nextDiceMode }).label}に変更しました。`,
        ...(game.log || []),
      ].slice(0, 8),
    });
  }

  async function handleRollDice() {
    if (!game || !me || !isMyTurn || game.isRolling || game.phase !== 'playing') return;

    const diceMode = getDiceMode(game);

    await updateGame({
      ...game,
      isRolling: true,
      diceValue: null,
      log: [
        `${me.name}さんが${diceMode.label}サイコロを振っています……`,
        ...(game.log || []),
      ].slice(0, 8),
    });

    for (let i = 0; i < 12; i += 1) {
      setRollingFace(rollDiceByMode(diceMode));
      await wait(80);
    }

    const dice = rollDiceByMode(diceMode);
    setRollingFace(dice);

    const rolledGame = {
      ...game,
      diceMode: diceMode.id,
      isRolling: false,
      diceValue: dice,
      log: [
        `${me.name}さんの出目：${dice}（${diceMode.label}）`,
        ...(game.log || []),
      ].slice(0, 8),
    };

    await updateGame(rolledGame);
    await wait(1500);
    await resolveMove(dice, rolledGame);
  }

  async function resolveMove(dice, baseGame = null) {
    const freshGame = baseGame || room?.sugorokuParalelo || game;
    if (!freshGame) return;

    const normalizedPlayers = (freshGame.players || []).map((player) => normalizePlayer(player));
    const activePlayer = normalizedPlayers.find(
      (player) => player.id === freshGame.currentTurnPlayerId
    );

    if (!activePlayer) return;

    if (activePlayer.skipNextTurn) {
      const nextPlayers = normalizedPlayers.map((player) =>
        player.id === activePlayer.id
          ? { ...player, skipNextTurn: false }
          : player
      );

      const nextTurnIndex = getNextTurnIndex(nextPlayers, freshGame.turnIndex || 0);

      await updateGame({
        ...freshGame,
        players: nextPlayers,
        turnIndex: nextTurnIndex,
        currentTurnPlayerId: nextPlayers[nextTurnIndex].id,
        isRolling: false,
        diceValue: null,
        log: [
          `${activePlayer.name}さんは1回休みでした。`,
          ...(freshGame.log || []),
        ].slice(0, 8),
      });

      return;
    }

    const beforePosition = activePlayer.position || 0;
    const nextPosition = Math.min(SUGOROKU_PARALELO_BOARD_SIZE, beforePosition + dice);
    const square = getSugorokuParaleloSquare(nextPosition);

    let nextGame = {
      ...freshGame,
      players: normalizedPlayers,
      diceValue: dice,
      isRolling: false,
    };

    if (!nextGame.firstPass10PlayerId && beforePosition < 10 && nextPosition >= 10) {
      nextGame.firstPass10PlayerId = activePlayer.id;
    }

    if (!nextGame.firstPass20PlayerId && beforePosition < 20 && nextPosition >= 20) {
      nextGame.firstPass20PlayerId = activePlayer.id;
    }

    let extraRoll = false;
    let addedMission = null;
    let effectLog = `${activePlayer.name}さんは${dice}を出して${nextPosition}マス目へ進みました。`;

    const otherPlayersOnSameSquare = normalizedPlayers.filter(
      (player) => player.id !== activePlayer.id && player.position === nextPosition
    );

    const nextPlayers = normalizedPlayers.map((player) => {
      if (player.id !== activePlayer.id) return player;

      const nextStats = {
        ...createInitialStats(),
        ...(player.stats || {}),
      };

      if (square.type === 'green') {
        nextStats.greenStopCount += 1;
        effectLog += ' 緑マスで4点獲得！';
      }

      if (square.type === 'yellow') nextStats.yellowStopCount += 1;
      if (square.type === 'blue') nextStats.blueStopCount += 1;
      if (square.type === 'red') nextStats.redStopCount += 1;

      if (otherPlayersOnSameSquare.length > 0) {
        nextStats.sameSquareCount += 1;
      }

      if (nextPosition >= 20) {
        nextStats.afterPositionTurnCount += 1;
      }

      let nextSecretMissions = [...(player.secretMissions || [])];
      let nextSkip = Boolean(player.skipNextTurn);

      if (square.type === 'red') {
        nextSkip = true;
        effectLog += ' 赤マスなので次の番は1回休みです。';
      }

      if (square.type === 'yellow') {
        extraRoll = true;
        effectLog += ' 黄マスなのでもう一度サイコロを振れます。';
      }

      if (
        square.type === 'blue' &&
        nextSecretMissions.length < SUGOROKU_PARALELO_MAX_MISSIONS
      ) {
        const usedIds = nextSecretMissions.map((mission) => mission.id);
        const mission = drawMission(nextGame.missionDeck || [], usedIds);
        nextSecretMissions = [...nextSecretMissions, mission];
        addedMission = mission;
        effectLog += ' 青マスなので秘密指令が追加されました。';
      }

      if (
        square.type === 'blue' &&
        nextSecretMissions.length >= SUGOROKU_PARALELO_MAX_MISSIONS &&
        !addedMission
      ) {
        effectLog += ' 青マスですが、秘密指令は上限のため追加されません。';
      }

      return {
        ...player,
        position: nextPosition,
        score: (player.score || 0) + (square.type === 'green' ? 4 : 0),
        skipNextTurn: nextSkip,
        secretMissions: nextSecretMissions,
        completedMissionIds: player.completedMissionIds || [],
        stats: nextStats,
      };
    });

    const lowestPosition = Math.min(...nextPlayers.map((player) => player.position || 0));

    let missionLogs = [];

    let playersAfterMission = nextPlayers.map((player) => {
      let nextPlayer = {
        ...player,
        completedMissionIds: player.completedMissionIds || [],
        secretMissions: player.secretMissions || [],
        stats: {
          ...createInitialStats(),
          ...(player.stats || {}),
        },
      };

      if (player.position === lowestPosition) {
        nextPlayer = {
          ...nextPlayer,
          stats: {
            ...(nextPlayer.stats || {}),
            lastPlaceTurnCount: (nextPlayer.stats?.lastPlaceTurnCount || 0) + 1,
          },
        };
      }

      const newlyCompleted = nextPlayer.secretMissions.filter(
        (mission) =>
          !nextPlayer.completedMissionIds.includes(mission.id) &&
          isMissionCompleted(mission, nextPlayer, nextGame, nextPlayer.position)
      );

      if (newlyCompleted.length === 0) return nextPlayer;

      missionLogs = [
        ...missionLogs,
        ...newlyCompleted.map(
          (mission) => `${nextPlayer.name}さんが秘密指令を達成！ +${mission.point}点`
        ),
      ];

      return {
        ...nextPlayer,
        score:
          (nextPlayer.score || 0) +
          newlyCompleted.reduce((total, mission) => total + mission.point, 0),
        completedMissionIds: [
          ...nextPlayer.completedMissionIds,
          ...newlyCompleted.map((mission) => mission.id),
        ],
      };
    });

    const goalPlayer = playersAfterMission.find(
      (player) =>
        player.id === activePlayer.id &&
        player.position >= SUGOROKU_PARALELO_BOARD_SIZE
    );

    if (goalPlayer) {
      playersAfterMission = playersAfterMission.map((player) =>
        player.id === goalPlayer.id
          ? { ...player, score: (player.score || 0) + SUGOROKU_PARALELO_GOAL_BONUS }
          : player
      );

      const winnerData = getWinner(playersAfterMission);

      await updateGame({
        ...nextGame,
        phase: 'final',
        players: playersAfterMission,
        diceValue: null,
        firstGoalPlayerId: goalPlayer.id,
        winner: winnerData,
        log: [
          `${goalPlayer.name}さんがゴール！ +${SUGOROKU_PARALELO_GOAL_BONUS}点`,
          ...missionLogs,
          effectLog,
          ...(nextGame.log || []),
        ].slice(0, 10),
      });

      return;
    }

    const nextTurnIndex = extraRoll
      ? nextGame.turnIndex || 0
      : getNextTurnIndex(playersAfterMission, nextGame.turnIndex || 0);

    await updateGame({
      ...nextGame,
      players: playersAfterMission,
      turnIndex: nextTurnIndex,
      currentTurnPlayerId: playersAfterMission[nextTurnIndex].id,
      diceValue: null,
      log: [
        ...missionLogs,
        addedMission ? `${activePlayer.name}さんに新しい指令が追加されました。` : '',
        effectLog,
        ...(nextGame.log || []),
      ].filter(Boolean).slice(0, 10),
    });
  }

  const sortedPlayers = useMemo(() => {
    return [...gamePlayers].sort((a, b) => (b.position || 0) - (a.position || 0));
  }, [gamePlayers]);

  useGameSession({
    isSetup: !game,
    isResult: game?.phase === 'final',
    onEnd: () => updateGame({ ...game, phase: 'final' }),
    onReplaySame: handleStartGame,
    onReplaySettings: handleResetGame,
  });

  if (!game) {
    return (
      <div className="paralelo-game">
        <section className="paralelo-card">
          <p className="paralelo-eyebrow">SUGOROKU PARALELO</p>
          <h2>すごろくパラレーロ</h2>
          <p>
            全員で同じすごろく盤を進みながら、本人だけが見える秘密指令を達成するゲームです。
          </p>

          <div className="paralelo-rule-box">
            <span>ルール確認</span>
            <img src={RULE_IMAGE_PATH} alt="すごろくパラレーロ ルール" />
          </div>

          <div className="paralelo-player-list">
            {roomPlayers.map((player, index) => {
              const pinColor = sugorokuParaleloPinColors[index % sugorokuParaleloPinColors.length];

              return (
                <div key={player.id} className="paralelo-player-row">
                  <span className="paralelo-player-name-with-pin">
                    <i
                      className={`paralelo-mini-pin ${pinColor.id}`}
                      aria-hidden="true"
                    />
                    {player.name}
                  </span>
                  <small>{player.isHost ? 'ホスト' : 'ゲスト'}</small>
                </div>
              );
            })}
          </div>

          {roomPlayers.length < 3 ? (
            <p className="paralelo-message">
              3人以上で遊べます。あと{3 - roomPlayers.length}人必要です。
            </p>
          ) : null}

          {isHost ? (
            <button
              type="button"
              className="paralelo-primary-btn"
              onClick={handleStartGame}
              disabled={roomPlayers.length < 3}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="paralelo-message">
              ホストがゲームを開始するまで待ってください。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (game.phase === 'final') {
    const winnerData = game.winner || getWinner(gamePlayers);
    const ranking = winnerData.ranking || [];
    const winners = winnerData.winners || [];

    return (
      <div className="paralelo-game">
        <section className="paralelo-card game-result-screen">
          <p className="paralelo-eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="paralelo-winner-box">
            <span>勝者</span>
            <strong>{winners.map((player) => player.name).join('・')}</strong>
          </div>

          <div className="paralelo-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="paralelo-score-row">
                <span>
                  {index + 1}位　{player.name}
                </span>
                <strong>{player.score || 0}点</strong>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="paralelo-primary-btn"
              onClick={handleResetGame}
            >
              もう一度遊ぶ
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  const currentDiceMode = getDiceMode(game);

  return (
    <div className="paralelo-game">
      <section className="paralelo-board-card">
        <div className="paralelo-map-wrap">
          <img
            src={SUGOROKU_PARALELO_MAP_IMAGE}
            alt="すごろくパラレーロ マップ"
            className="paralelo-map-image"
          />

          {gamePlayers.map((player) => {
            const square = getSugorokuParaleloSquare(player.position || 0);
            const sameSquarePlayers = gamePlayers.filter(
              (target) => target.position === player.position
            );
            const sameIndex = sameSquarePlayers.findIndex((target) => target.id === player.id);
            const offsetX = (sameIndex % 3) * 10 - 10;
            const offsetY = Math.floor(sameIndex / 3) * 10;

            return (
              <div
                key={player.id}
                className={`paralelo-map-pin ${player.pinColor || 'red'} ${
                  player.id === currentPlayer?.id ? 'active' : ''
                }`}
                style={{
                  left: `${square.x}%`,
                  top: `${square.y}%`,
                  transform: `translate(calc(-50% + ${offsetX}px), calc(-100% + ${offsetY}px))`,
                }}
                title={`${player.name}：${player.position || 0}マス目`}
              >
                {player.name.slice(0, 1)}
              </div>
            );
          })}
        </div>

        <div className="paralelo-turn-box">
          {currentPlayer?.skipNextTurn && isMyTurn ? (
            <>
              <p>あなたは1回休みです。</p>
              <button
                type="button"
                className="paralelo-primary-btn"
                onClick={() => resolveMove(0)}
              >
                休みを処理する
              </button>
            </>
          ) : isMyTurn ? (
            <>
              <p>あなたの番です。サイコロを選んでタップしてください。</p>

              <div className="paralelo-dice-control">
                <div className="paralelo-dice-mode vertical">
                  {DICE_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className={currentDiceMode.id === mode.id ? 'active' : ''}
                      onClick={() => handleChangeDiceMode(mode.id)}
                      disabled={game.isRolling}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className={`paralelo-dice ${game.isRolling ? 'rolling' : ''}`}
                  onClick={handleRollDice}
                  disabled={game.isRolling}
                >
                  {game.isRolling
                    ? rollingFace
                    : game.diceValue !== null && game.diceValue !== undefined
                      ? game.diceValue
                      : '振る'}
                </button>
              </div>
            </>
          ) : (
            <p>
              {currentPlayer?.name || '他のプレイヤー'}さんの操作を待っています。
              現在のサイコロ：{currentDiceMode.label}
            </p>
          )}
        </div>

        <div className="paralelo-score-list">
          {sortedPlayers.map((player) => (
            <div key={player.id} className="paralelo-score-row">
              <span className="paralelo-player-name-with-pin">
                <i className={`paralelo-mini-pin ${player.pinColor || 'red'}`} aria-hidden="true" />
                {player.name}：{player.position || 0}マス目
                {player.skipNextTurn ? ' / 1回休み' : ''}
              </span>
              <strong>{player.score || 0}点</strong>
            </div>
          ))}
        </div>

        <div className="paralelo-my-missions">
          <h3>あなたの秘密指令</h3>

          {(me?.secretMissions || []).map((mission) => {
            const completedMissionIds = me?.completedMissionIds || [];
            const isCompleted = completedMissionIds.includes(mission.id);

            return (
              <div
                key={mission.id}
                className={`paralelo-mission ${isCompleted ? 'completed' : ''}`}
              >
                <strong>{mission.title}</strong>
                <small>{mission.description}</small>
                <span>{isCompleted ? '達成済み' : `+${mission.point}点`}</span>
              </div>
            );
          })}
        </div>

        <div className="paralelo-log">
          <h3>ログ</h3>
          {(game.log || []).map((log, index) => (
            <p key={`${log}-${index}`}>{log}</p>
          ))}
        </div>
      </section>
    </div>
  );
}

export default OnlineSugorokuParaleloGame;

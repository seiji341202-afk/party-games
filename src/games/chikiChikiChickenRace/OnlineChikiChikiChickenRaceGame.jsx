import { useMemo } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import './OnlineChikiChikiChickenRaceGame.css';

const RULE_IMAGE_PATH = '/rules/chiki-chiki-chicken-race-1.png';

const MIN_START_LEVEL = 2;
const MAX_LEVEL = 15;
const DECREASE_AMOUNT = 1;

function createInitialScores(players) {
  const scores = {};

  players.forEach((player) => {
    scores[player.id] =
      Math.floor(Math.random() * (MAX_LEVEL - MIN_START_LEVEL + 1)) +
      MIN_START_LEVEL;
  });

  return scores;
}

function getPlayerStatus(playerId, stoppedPlayers, bustedPlayers) {
  if (bustedPlayers.includes(playerId)) return 'bust';
  if (stoppedPlayers.includes(playerId)) return 'stop';
  return 'playing';
}

function isGameFinished(players, stoppedPlayers, bustedPlayers) {
  return players.every(
    (player) =>
      stoppedPlayers.includes(player.id) || bustedPlayers.includes(player.id),
  );
}

function buildRanking(players, scores, stoppedPlayers, bustedPlayers) {
  const allPlayers = players.map((player) => ({
    ...player,
    score: scores[player.id] ?? 0,
    stopped: stoppedPlayers.includes(player.id),
    busted: bustedPlayers.includes(player.id) || (scores[player.id] ?? 0) < 0,
  }));

  const safePlayers = allPlayers
    .filter((player) => !player.busted)
    .sort((a, b) => a.score - b.score);

  const busted = allPlayers.filter((player) => player.busted);

  let currentRank = 1;

  const rankedSafePlayers = safePlayers.map((player, index) => {
    if (index > 0 && player.score > safePlayers[index - 1].score) {
      currentRank = index + 1;
    }

    return {
      ...player,
      rank: currentRank,
    };
  });

  return {
    safePlayers: rankedSafePlayers,
    busted,
    allPlayers: [...rankedSafePlayers, ...busted],
  };
}

function getLevelWidth(score) {
  const safeScore = Math.max(0, Math.min(MAX_LEVEL, score));
  return `${(safeScore / MAX_LEVEL) * 100}%`;
}

function LevelBar({ score, status }) {
  const displayScore = Math.max(0, Math.min(MAX_LEVEL, score));

  return (
    <div className={`chicken-level-bar ${status}`}>
      <div className="chicken-zero-line" />

      <div
        className={`chicken-level-fill ${status}`}
        style={{
          width: getLevelWidth(score),
        }}
      />

      <div className="chicken-level-cells">
        {Array.from({ length: MAX_LEVEL + 1 }, (_, index) => (
          <span key={`level-cell-${index}`} />
        ))}
      </div>

      <strong className={`chicken-level-number ${status}`}>
        {score < 0 ? '×' : displayScore}
      </strong>
    </div>
  );
}

function PlayerGaugeCard({
  player,
  score,
  status,
  isMe = false,
}) {
  return (
    <div className={`chicken-player-card ${status} ${isMe ? 'me' : ''}`}>
      <div className="chicken-player-header">
        <div>
          <strong className="player-name">
            {player.name}
            {isMe ? '（あなた）' : ''}
          </strong>
        </div>

        {status === 'bust' ? (
          <em className="chicken-status-badge bust">ドボン</em>
        ) : status === 'stop' ? (
          <em className="chicken-status-badge stop">STOP</em>
        ) : null}
      </div>

      <LevelBar score={score} status={status} />
    </div>
  );
}

function ResultGaugeCard({
  player,
  score,
  status,
  rank,
  isMe = false,
}) {
  return (
    <div className={`chicken-result-card ${status} ${isMe ? 'me' : ''}`}>
      <div className="chicken-result-main">
        <strong>
          {rank ? `${rank}位` : 'ドボン'}
        </strong>

        <span>
          {player.name}
          {isMe ? '（あなた）' : ''}
        </span>

        <small>
          {score}段階
        </small>
      </div>

      <LevelBar score={score} status={status} />
    </div>
  );
}

export function OnlineChikiChikiChickenRaceGame({
  room,
  roomId,
  playerId,
}) {
  const players = room?.players || [];
  const gameData = room?.chikiChikiChickenRace || {};

  const phase = gameData.phase || 'waiting';
  const scores = gameData.scores || {};
  const stoppedPlayers = gameData.stoppedPlayers || [];
  const bustedPlayers = gameData.bustedPlayers || [];
  const message = gameData.message || 'ゲーム開始を待っています';

  const myPlayer = players.find((player) => player.id === playerId);
  const isHost = room?.hostId === playerId;

  const otherPlayers = players.filter((player) => player.id !== playerId);

  const myStatus = getPlayerStatus(playerId, stoppedPlayers, bustedPlayers);
  const isMyTurnAvailable = phase === 'play' && myStatus === 'playing';

  const ranking = useMemo(() => {
    return buildRanking(players, scores, stoppedPlayers, bustedPlayers);
  }, [players, scores, stoppedPlayers, bustedPlayers]);

  async function startGame() {
    if (!isHost) return;

    const initialScores = createInitialScores(players);

    await updateRoomState(roomId, {
      status: 'playing',

      chikiChikiChickenRace: {
        phase: 'play',
        scores: initialScores,
        stoppedPlayers: [],
        bustedPlayers: [],
        message: 'チキンレース開始！',
        startedAt: Date.now(),
        updatedAt: Date.now(),
      },

      state: {
        ...(room?.state || {}),
        selectedGameTitle: 'チキチキチキンレース',
        text: 'チキチキチキンレースを開始しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function decreaseScore() {
    if (!isMyTurnAvailable) return;

    const currentScore = scores[playerId];

    if (typeof currentScore !== 'number') return;

    const nextScore = currentScore - DECREASE_AMOUNT;

    const nextScores = {
      ...scores,
      [playerId]: nextScore,
    };

    const nextBustedPlayers =
      nextScore < 0
        ? [...new Set([...bustedPlayers, playerId])]
        : bustedPlayers;

    const finished = isGameFinished(
      players,
      stoppedPlayers,
      nextBustedPlayers,
    );

    await updateRoomState(roomId, {
      chikiChikiChickenRace: {
        ...gameData,
        phase: finished ? 'result' : 'play',
        scores: nextScores,
        stoppedPlayers,
        bustedPlayers: nextBustedPlayers,
        message:
          nextScore < 0
            ? `${myPlayer.name} がドボンしました`
            : `${myPlayer.name} が1段階下げました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function stopPlayer() {
    if (!isMyTurnAvailable) return;

    const nextStoppedPlayers = [
      ...new Set([...stoppedPlayers, playerId]),
    ];

    const finished = isGameFinished(
      players,
      nextStoppedPlayers,
      bustedPlayers,
    );

    await updateRoomState(roomId, {
      chikiChikiChickenRace: {
        ...gameData,
        phase: finished ? 'result' : 'play',
        scores,
        stoppedPlayers: nextStoppedPlayers,
        bustedPlayers,
        message: `${myPlayer.name} がSTOPしました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function restartGame() {
    if (!isHost) return;

    await updateRoomState(roomId, {
      chikiChikiChickenRace: {
        phase: 'waiting',
        scores: {},
        stoppedPlayers: [],
        bustedPlayers: [],
        message: 'ゲーム開始を待っています',
        updatedAt: Date.now(),
      },

      status: 'game-selected',
    });
  }

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'result',
    onEnd: () => updateRoomState(roomId, { chikiChikiChickenRace: { ...gameData, phase: 'result' } }),
    onReplaySame: startGame,
    onReplaySettings: restartGame,
  });

  if (!myPlayer) {
    return null;
  }

  if (phase === 'waiting') {
    return (
      <div className="chicken-race">
        <section className="screen-card">
          <p className="eyebrow">CHIKI CHIKI CHICKEN RACE</p>

          <h2>チキチキチキンレース</h2>

          <div
            className="goi-player-row"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '10px',
            }}
          >
            <div className="goi-player-card">
              <span>参加人数</span>
              <strong>{players.length}</strong>
            </div>

            <div className="goi-player-card">
              <span>あなた</span>
              <strong>{myPlayer.name}</strong>
            </div>
          </div>

          <div className="ae-online-rule-box">
            <img
              src={RULE_IMAGE_PATH}
              alt="チキチキチキンレース ルール"
            />
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startGame}
              disabled={players.length < 2}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="chicken-message">
              ホストの開始を待っています
            </p>
          )}

          {players.length < 2 ? (
            <p className="chicken-message">
              2人以上で開始できます
            </p>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    return (
      <div className="chicken-race">
        <section className="screen-card">
          <p className="eyebrow">RESULT</p>

          <h2>結果発表</h2>

          <p className="chicken-result-note">
            0段階に一番近い人が勝ちです。マイナスはドボンです。
          </p>

          <div className="chicken-result-list">
            {ranking.safePlayers.map((player) => (
              <ResultGaugeCard
                key={player.id}
                player={player}
                score={player.score}
                status="stop"
                rank={player.rank}
                isMe={player.id === playerId}
              />
            ))}

            {ranking.busted.map((player) => (
              <ResultGaugeCard
                key={player.id}
                player={player}
                score={player.score}
                status="bust"
                rank={null}
                isMe={player.id === playerId}
              />
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={restartGame}
            >
              もう一度遊ぶ
            </button>
          ) : (
            <p className="chicken-message">
              ホストの操作を待っています
            </p>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="chicken-race">
      <section className="screen-card">
        <p className="eyebrow">CHIKI CHIKI CHICKEN RACE</p>

        <h2>チキチキチキンレース</h2>

        <p className="chicken-message">
          あなたの点数は表示されません。
        </p>

        <p className="chicken-sub-message">
          0段階がゴール。マイナスになったらドボンです。
        </p>

        <p className="chicken-message">
          {message}
        </p>

        <div className="chicken-player-list">
          {otherPlayers.map((player) => {
            const score = scores[player.id] ?? 0;
            const status = getPlayerStatus(
              player.id,
              stoppedPlayers,
              bustedPlayers,
            );

            return (
              <PlayerGaugeCard
                key={player.id}
                player={player}
                score={score}
                status={status}
              />
            );
          })}
        </div>

        <div className="chicken-hidden-me-card">
          <strong>あなたの点数は見えません</strong>
          <span>？</span>
        </div>

        {myStatus === 'playing' ? (
          <div className="chicken-buttons">
            <button
              className="primary-btn"
              type="button"
              onClick={decreaseScore}
            >
              点数を下げる（-1）
            </button>

            <button
              className="secondary-btn"
              type="button"
              onClick={stopPlayer}
            >
              STOP
            </button>
          </div>
        ) : (
          <div className="screen-card emphasis-card">
            <p className="eyebrow">
              {myStatus === 'bust' ? 'BUST' : 'STOP'}
            </p>

            <h2>
              {myStatus === 'bust'
                ? 'ドボン！'
                : 'STOPしました'}
            </h2>

            <p>
              結果発表まで待ってください。
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default OnlineChikiChikiChickenRaceGame;

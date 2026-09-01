import { useEffect, useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import {
  BUDGET_MEETING_DEFAULT_ROUNDS,
  BUDGET_MEETING_TIMER_SECONDS,
  BUDGET_MEETING_TOTAL_PERCENT,
  budgetMeetingRoundOptions,
  budgetMeetingTopics,
  createInitialAllocations,
  createBudgetMission,
  getAllocationTotal,
  judgeBudgetMission,
} from './budgetMeetingData';
import './OnlineBudgetMeetingGame.css';

const RULE_IMAGE_PATH = '/rules/budget-meeting-1.png';

function shuffleArray(array) {
  return [...array].sort(() => Math.random() - 0.5);
}

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function PieChart({ allocations }) {
  const entries = Object.entries(allocations || {});
  let current = 0;

  return (
    <div className="online-budget-pie-wrap">
      <svg viewBox="0 0 32 32" className="online-budget-pie">
        {entries.map(([label, value], index) => {
          const percent = Number(value || 0);
          const dash = `${percent} ${100 - percent}`;
          const rotate = current * 3.6 - 90;
          current += percent;

          return (
            <circle
              key={label}
              r="16"
              cx="16"
              cy="16"
              className={`online-budget-pie-slice slice-${index}`}
              strokeDasharray={dash}
              transform={`rotate(${rotate} 16 16)`}
            />
          );
        })}
      </svg>

      <div className="online-budget-pie-legend">
        {entries.map(([label, value], index) => (
          <span key={label}>
            <i className={`slice-${index}`} />
            {label} {value}%
          </span>
        ))}
      </div>
    </div>
  );
}

function createInitialGame(players, roundCount) {
  const topicDeck = shuffleArray(budgetMeetingTopics);
  const topic = topicDeck[0];

  const missions = {};
  players.forEach((player, index) => {
    missions[player.id] = createBudgetMission(topic, index);
  });

  return {
    phase: 'meeting',
    round: 0,
    roundCount,
    topicDeck,
    topic,
    currentHostId: players[0]?.id || '',
    missions,
    allocations: createInitialAllocations(topic.items),
    timerStartedAt: Date.now(),
    scores: players.map((player) => ({
      id: player.id,
      name: player.name,
      score: 0,
    })),
    result: null,
  };
}

function getRoundHost(players, round) {
  if (!players.length) return null;
  return players[round % players.length];
}

export function OnlineBudgetMeetingGame({ roomId, room, playerId }) {
  const game = room?.budgetMeeting || null;
  const players = room?.players || [];
  const isRoomHost = room?.hostId === playerId;
  const me = players.find((player) => player.id === playerId);

  const [roundCount, setRoundCount] = useState(BUDGET_MEETING_DEFAULT_ROUNDS);
  const [now, setNow] = useState(Date.now());

  const currentRoundHost = game
    ? players.find((player) => player.id === game.currentHostId)
    : null;

  const isRoundHost = game?.currentHostId === playerId;

  const elapsedSeconds = game?.timerStartedAt
    ? Math.floor((now - game.timerStartedAt) / 1000)
    : 0;

  const timeLeft = game
    ? Math.max(0, BUDGET_MEETING_TIMER_SECONDS - elapsedSeconds)
    : BUDGET_MEETING_TIMER_SECONDS;

  const total = useMemo(() => {
    return getAllocationTotal(game?.allocations || {});
  }, [game?.allocations]);

  useEffect(() => {
    if (game?.phase !== 'meeting') return undefined;

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 500);

    return () => window.clearInterval(timer);
  }, [game?.phase]);

  async function updateGame(nextGame) {
    await updateRoomState(roomId, {
      budgetMeeting: nextGame,
    });
  }

  async function handleStartGame() {
    if (!isRoomHost || players.length < 2) return;
    await updateGame(createInitialGame(players.slice(0, 8), roundCount));
  }

  async function handleResetGame() {
    await updateGame(null);
  }

  async function changeAllocation(item, amount) {
    if (!game || !isRoundHost || game.phase !== 'meeting') return;

    const nextAllocations = {
      ...(game.allocations || {}),
      [item]: Math.max(0, Math.min(100, Number(game.allocations?.[item] || 0) + amount)),
    };

    await updateGame({
      ...game,
      allocations: nextAllocations,
    });
  }

  async function setAllocationValue(item, value) {
    if (!game || !isRoundHost || game.phase !== 'meeting') return;

    const numberValue = Number(value);
    if (Number.isNaN(numberValue)) return;

    const nextAllocations = {
      ...(game.allocations || {}),
      [item]: Math.max(0, Math.min(100, numberValue)),
    };

    await updateGame({
      ...game,
      allocations: nextAllocations,
    });
  }

  async function handleFinishRound() {
    if (!game || !isRoundHost || total !== BUDGET_MEETING_TOTAL_PERCENT) return;

    const playerResults = players.slice(0, 8).map((player) => {
      const mission = game.missions?.[player.id];
      const achieved = mission ? judgeBudgetMission(mission, game.allocations) : false;
      const point = achieved ? mission.point : 0;

      return {
        playerId: player.id,
        playerName: player.name,
        mission,
        achieved,
        point,
      };
    });

    const nextScores = (game.scores || []).map((scorePlayer) => {
      const result = playerResults.find((item) => item.playerId === scorePlayer.id);

      return {
        ...scorePlayer,
        score: scorePlayer.score + (result?.point || 0),
      };
    });

    await updateGame({
      ...game,
      phase: 'result',
      scores: nextScores,
      result: {
        round: game.round,
        topic: game.topic,
        allocations: game.allocations,
        results: playerResults,
        scores: nextScores,
      },
    });
  }

  async function handleNextRound() {
    if (!game || !isRoomHost) return;

    const nextRound = game.round + 1;

    if (nextRound >= game.roundCount) {
      await updateGame({
        ...game,
        phase: 'final',
      });
      return;
    }

    const nextTopic =
      game.topicDeck?.[nextRound] || shuffleArray(budgetMeetingTopics)[0];

    const missions = {};
    players.slice(0, 8).forEach((player, index) => {
      missions[player.id] = createBudgetMission(nextTopic, index + nextRound);
    });

    const nextHost = getRoundHost(players.slice(0, 8), nextRound);

    await updateGame({
      ...game,
      phase: 'meeting',
      round: nextRound,
      topic: nextTopic,
      currentHostId: nextHost?.id || players[0]?.id || '',
      missions,
      allocations: createInitialAllocations(nextTopic.items),
      timerStartedAt: Date.now(),
      result: null,
    });
  }

  useGameSession({
    isSetup: !game,
    isResult: game?.phase === 'final',
    onEnd: () => updateGame({ ...game, phase: 'final' }),
    onReplaySame: handleStartGame,
    onReplaySettings: handleResetGame,
  });

  if (!game) {
    return (
      <div className="online-budget-game">
        <section className="online-budget-card">
          <p className="online-budget-eyebrow">BUDGET MEETING</p>
          <h2>せーので予算会議</h2>
          <p>
            5つの項目に合計100％の予算を割り振りながら、本人だけの秘密目標を狙う会議ゲームです。
          </p>

          <div className="online-budget-rule-box">
            <span>ルール確認</span>
            <img src={RULE_IMAGE_PATH} alt="せーので予算会議 ルール" />
          </div>

          <div className="online-budget-round-select">
            <span>ラウンド数</span>
            <div>
              {budgetMeetingRoundOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={roundCount === option ? 'active' : ''}
                  onClick={() => setRoundCount(option)}
                  disabled={!isRoomHost}
                >
                  {option}R
                </button>
              ))}
            </div>
          </div>

          <div className="online-budget-player-list">
            {players.map((player) => (
              <div key={player.id} className="online-budget-player">
                <span>{player.name}</span>
                <small>{player.isHost ? 'ホスト' : 'ゲスト'}</small>
              </div>
            ))}
          </div>

          {players.length < 2 ? (
            <p className="online-budget-message">
              2人以上で遊べます。あと{2 - players.length}人必要です。
            </p>
          ) : null}

          {isRoomHost ? (
            <button
              type="button"
              className="online-budget-primary-btn"
              onClick={handleStartGame}
              disabled={players.length < 2}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="online-budget-message">
              ホストがゲームを開始するまで待ってください。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (game.phase === 'meeting') {
    const myMission = game.missions?.[playerId];

    return (
      <div className="online-budget-game">
        <section className="online-budget-card wide">
          <p className="online-budget-eyebrow">
            ROUND {game.round + 1} / {game.roundCount}
          </p>
          <h2>{game.topic?.title}</h2>

          <div className="online-budget-host-box">
            <span>今回の操作係</span>
            <strong>{currentRoundHost?.name || '確認中'}</strong>
          </div>

          <div className="online-budget-secret-box">
            <span>あなたの秘密目標</span>
            <strong>{myMission?.title}</strong>
            <small>{myMission?.description}</small>
          </div>

          <div className="online-budget-timer">{formatTime(timeLeft)}</div>

          <PieChart allocations={game.allocations} />

          <div className="online-budget-allocation-list">
            {game.topic?.items.map((item) => (
              <div key={item} className="online-budget-allocation-row">
                <span>{item}</span>

                <button
                  type="button"
                  onClick={() => changeAllocation(item, -1)}
                  disabled={!isRoundHost}
                >
                  -
                </button>

                <input
                  type="number"
                  value={game.allocations?.[item] ?? 0}
                  onChange={(event) => setAllocationValue(item, event.target.value)}
                  disabled={!isRoundHost}
                />

                <button
                  type="button"
                  onClick={() => changeAllocation(item, 1)}
                  disabled={!isRoundHost}
                >
                  +
                </button>

                <strong>%</strong>
              </div>
            ))}
          </div>

          <div className={`online-budget-total ${total === 100 ? 'ok' : 'ng'}`}>
            合計：{total}%
            <small>
              {total === 100
                ? 'この配分で確定できます。'
                : total > 100
                  ? `${total - 100}% 多いです。`
                  : `あと${100 - total}% 必要です。`}
            </small>
          </div>

          {isRoundHost ? (
            <button
              type="button"
              className="online-budget-primary-btn"
              onClick={handleFinishRound}
              disabled={total !== BUDGET_MEETING_TOTAL_PERCENT}
            >
              この配分で確定
            </button>
          ) : (
            <p className="online-budget-message">
              操作係に希望の配分を伝えてください。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (game.phase === 'result') {
    return (
      <div className="online-budget-game">
        <section className="online-budget-card wide">
          <p className="online-budget-eyebrow">ROUND RESULT</p>
          <h2>第{game.round + 1}ラウンド結果</h2>

          <div className="online-budget-topic-box">
            <span>お題</span>
            <strong>{game.result?.topic?.title}</strong>
          </div>

          <PieChart allocations={game.result?.allocations} />

          <div className="online-budget-result-list">
            {(game.result?.results || []).map((result) => (
              <div
                key={result.playerId}
                className={`online-budget-result-row ${result.achieved ? 'achieved' : ''}`}
              >
                <strong>{result.playerName}</strong>
                <span>{result.mission?.title}</span>
                <small>
                  {result.achieved ? `達成 +${result.point}点` : '未達成 0点'}
                </small>
              </div>
            ))}
          </div>

          <div className="online-budget-score-list">
            {(game.scores || []).map((scorePlayer) => (
              <div key={scorePlayer.id} className="online-budget-score-row">
                <span>{scorePlayer.name}</span>
                <strong>{scorePlayer.score}点</strong>
              </div>
            ))}
          </div>

          {isRoomHost ? (
            <button
              type="button"
              className="online-budget-primary-btn"
              onClick={handleNextRound}
            >
              {game.round + 1 >= game.roundCount ? '最終結果へ' : '次のラウンドへ'}
            </button>
          ) : (
            <p className="online-budget-message">
              ホストが次へ進めるまで待ってください。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (game.phase === 'final') {
    const sortedScores = [...(game.scores || [])].sort((a, b) => b.score - a.score);
    const topScore = sortedScores[0]?.score ?? 0;
    const winners = sortedScores.filter((player) => player.score === topScore);

    return (
      <div className="online-budget-game">
        <section className="online-budget-card game-result-screen">
          <p className="online-budget-eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="online-budget-winner-box">
            <span>勝者</span>
            <strong>{winners.map((player) => player.name).join('・')}</strong>
          </div>

          <div className="online-budget-score-list">
            {sortedScores.map((scorePlayer, index) => (
              <div key={scorePlayer.id} className="online-budget-score-row">
                <span>
                  {index + 1}位　{scorePlayer.name}
                </span>
                <strong>{scorePlayer.score}点</strong>
              </div>
            ))}
          </div>

          {isRoomHost ? (
            <button
              type="button"
              className="online-budget-primary-btn"
              onClick={handleResetGame}
            >
              もう一度遊ぶ
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  return null;
}

export default OnlineBudgetMeetingGame;

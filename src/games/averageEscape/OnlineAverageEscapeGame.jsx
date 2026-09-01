import { useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import { averageEscapeTopics } from './averageEscapeTopics';
import './AverageEscapeGame.css';

const RULE_IMAGE_PATH = '/rules/average-escape-1.png';

const WIN_CONDITIONS = [
  {
    id: 'average-near',
    title: '平均ピタリ',
    description: '平均値に一番近い人が勝利',
  },
  {
    id: 'average-far',
    title: '平均から逃げろ',
    description: '平均値から一番遠い人が勝利',
  },
  {
    id: 'average-upper',
    title: '平均より上',
    description: '平均より上で一番近い人が勝利',
  },
  {
    id: 'average-lower',
    title: '平均より下',
    description: '平均より下で一番近い人が勝利',
  },
  {
    id: 'median-near',
    title: '中央値ピタリ',
    description: '中央値に一番近い人が勝利',
  },
  {
    id: 'edge-middle',
    title: '端っこ手前',
    description: '最高値・最低値以外で平均から最も遠い人が勝利',
  },
];

function shuffle(array) {
  const copied = [...array];

  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }

  return copied;
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }

  return sorted[middle];
}

function getDistance(a, b) {
  return Math.abs(a - b);
}

function normalizeValue(value) {
  let fixed = Number(value);

  if (Number.isNaN(fixed)) fixed = 1;

  fixed = Math.round(fixed);

  if (fixed < 1) fixed = 1;
  if (fixed > 100) fixed = 100;

  return fixed;
}

function calculateResult({ players, answers, condition }) {
  const entries = players
    .filter((player) => answers[player.id] !== undefined)
    .map((player) => ({
      playerId: player.id,
      playerName: player.name,
      value: answers[player.id],
    }));

  const values = entries.map((entry) => entry.value);
  const avg = average(values);
  const med = median(values);
  const max = Math.max(...values);
  const min = Math.min(...values);

  let candidates = [];

  if (condition.id === 'average-near') {
    const best = Math.min(...entries.map((entry) => getDistance(entry.value, avg)));
    candidates = entries.filter((entry) => getDistance(entry.value, avg) === best);
  }

  if (condition.id === 'average-far') {
    const best = Math.max(...entries.map((entry) => getDistance(entry.value, avg)));
    candidates = entries.filter((entry) => getDistance(entry.value, avg) === best);
  }

  if (condition.id === 'average-upper') {
    const upper = entries.filter((entry) => entry.value > avg);

    if (upper.length > 0) {
      const best = Math.min(...upper.map((entry) => getDistance(entry.value, avg)));
      candidates = upper.filter((entry) => getDistance(entry.value, avg) === best);
    }
  }

  if (condition.id === 'average-lower') {
    const lower = entries.filter((entry) => entry.value < avg);

    if (lower.length > 0) {
      const best = Math.min(...lower.map((entry) => getDistance(entry.value, avg)));
      candidates = lower.filter((entry) => getDistance(entry.value, avg) === best);
    }
  }

  if (condition.id === 'median-near') {
    const best = Math.min(...entries.map((entry) => getDistance(entry.value, med)));
    candidates = entries.filter((entry) => getDistance(entry.value, med) === best);
  }

  if (condition.id === 'edge-middle') {
    const filtered = entries.filter((entry) => entry.value !== max && entry.value !== min);

    if (filtered.length > 0) {
      const best = Math.max(...filtered.map((entry) => getDistance(entry.value, avg)));
      candidates = filtered.filter((entry) => getDistance(entry.value, avg) === best);
    }
  }

  const winnerIds = candidates.map((entry) => entry.playerId);

  return {
    avg,
    med,
    max,
    min,
    entries,
    winnerIds,
  };
}

function getMyPlayer(room, playerId) {
  return (room?.players || []).find((player) => player.id === playerId) || null;
}

export function OnlineAverageEscapeGame({ roomId, room, playerId }) {
  const [currentValue, setCurrentValue] = useState(50);

  const players = room?.players || [];
  const gameData = room?.averageEscape || {};
  const answers = gameData.answers || {};
  const scores = gameData.scores || {};
  const topic = gameData.topic;
  const condition = gameData.condition;
  const round = gameData.round || 1;
  const roundCount = gameData.roundCount || 5;
  const phase = gameData.phase || 'waiting';

  const myPlayer = getMyPlayer(room, playerId);
  const isHost = room?.hostId === playerId;
  const hasAnswered = Boolean(myPlayer && answers[myPlayer.id] !== undefined);

  const answerCount = Object.keys(answers).length;
  const allAnswered = players.length > 0 && answerCount >= players.length;

  const resultData = useMemo(() => {
    if (!topic || !condition || Object.keys(answers).length === 0) return null;

    return calculateResult({
      players,
      answers,
      condition,
    });
  }, [players, answers, topic, condition]);

  async function startOnlineGame() {
    if (!isHost) return;

    const nextTopic = shuffle(averageEscapeTopics)[0];
    const nextCondition = shuffle(WIN_CONDITIONS)[0];

    const initialScores = {};
    players.forEach((player) => {
      initialScores[player.id] = 0;
    });

    await updateRoomState(roomId, {
      status: 'playing',
      averageEscape: {
        phase: 'answering',
        round: 1,
        roundCount: 5,
        topic: nextTopic,
        condition: nextCondition,
        answers: {},
        scores: initialScores,
      },
      state: {
        ...(room?.state || {}),
        text: '平均値から逃げろを開始しました',
        selectedGameTitle: '平均値から逃げろ',
        updatedAt: Date.now(),
      },
    });
  }

  async function submitAnswer() {
    if (!myPlayer || hasAnswered || phase !== 'answering') return;

    const fixedValue = normalizeValue(currentValue);

    await updateRoomState(roomId, {
      averageEscape: {
        ...gameData,
        answers: {
          ...answers,
          [myPlayer.id]: fixedValue,
        },
      },
      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} が回答しました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function revealResult() {
    if (!isHost || !allAnswered || !resultData) return;

    const nextScores = { ...scores };

    resultData.winnerIds.forEach((winnerId) => {
      nextScores[winnerId] = (nextScores[winnerId] || 0) + 2;
    });

    resultData.entries.forEach((entry) => {
      if (entry.value === resultData.avg || entry.value === resultData.med) {
        nextScores[entry.playerId] = (nextScores[entry.playerId] || 0) + 2;
      }
    });

    await updateRoomState(roomId, {
      averageEscape: {
        ...gameData,
        phase: 'result',
        scores: nextScores,
        result: resultData,
      },
      state: {
        ...(room?.state || {}),
        text: '結果を表示しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function nextRound() {
    if (!isHost) return;

    if (round >= roundCount) {
      await updateRoomState(roomId, {
        averageEscape: {
          ...gameData,
          phase: 'final',
        },
        state: {
          ...(room?.state || {}),
          text: '最終結果を表示しました',
          updatedAt: Date.now(),
        },
      });
      return;
    }

    const nextTopic = shuffle(averageEscapeTopics)[0];
    const nextCondition = shuffle(WIN_CONDITIONS)[0];

    await updateRoomState(roomId, {
      averageEscape: {
        ...gameData,
        phase: 'answering',
        round: round + 1,
        topic: nextTopic,
        condition: nextCondition,
        answers: {},
        result: null,
      },
      state: {
        ...(room?.state || {}),
        text: `第${round + 1}ラウンドを開始しました`,
        updatedAt: Date.now(),
      },
    });

    setCurrentValue(50);
  }

  if (!myPlayer) {
    return (
      <div className="average-escape-game">
        <section className="screen-card">
          <p className="eyebrow">ONLINE</p>
          <h2>平均値から逃げろ</h2>
          <p className="ae-condition">プレイヤー情報を読み込み中です。</p>
        </section>
      </div>
    );
  }

  const returnToSettings = () => updateRoomState(roomId, {
    averageEscape: { ...gameData, phase: 'waiting' },
  });

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'final',
    onEnd: () => updateRoomState(roomId, { averageEscape: { ...gameData, phase: 'final' } }),
    onReplaySame: startGame,
    onReplaySettings: returnToSettings,
  });

  if (phase === 'waiting') {
    return (
      <div className="average-escape-game">
        <section className="screen-card">
          <p className="eyebrow">ONLINE AVERAGE ESCAPE</p>
          <h2>平均値から逃げろ</h2>

          <div className="ae-stats-grid">
            <div>
              参加人数
              <strong>{players.length}</strong>
            </div>

            <div>
              あなた
              <strong>{myPlayer.name}</strong>
            </div>
          </div>

          <div className="ae-online-rule-box">
            <img
              src={RULE_IMAGE_PATH}
              alt="平均値から逃げろ ルール説明"
            />
          </div>

          {isHost ? (
            <button type="button" className="primary-btn large-btn" onClick={startOnlineGame}>
              ゲーム開始
            </button>
          ) : (
            <p className="ae-condition">ホストが開始するまで待ってください。</p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'answering') {
    return (
      <div className="average-escape-game">
        <section className="screen-card">
          <p className="eyebrow">ROUND {round}</p>
          <h2>{condition?.title}</h2>

          <p className="ae-condition">{condition?.description}</p>

          <div className="ae-question-box">
            <strong>{topic?.question}</strong>

            <div className="ae-label-row">
              <span>{topic?.leftLabel}</span>
              <span>{topic?.rightLabel}</span>
            </div>
          </div>

          <div className="ae-stats-grid">
            <div>
              回答済み
              <strong>
                {answerCount}/{players.length}
              </strong>
            </div>

            <div>
              あなた
              <strong>{hasAnswered ? '回答済み' : '未回答'}</strong>
            </div>
          </div>

          {!hasAnswered ? (
            <>
              <div className="ae-current-value">{currentValue}</div>

              <input
                type="range"
                min={1}
                max={100}
                value={currentValue}
                onChange={(event) => setCurrentValue(normalizeValue(event.target.value))}
                className="ae-slider"
              />

              <div className="ae-scale">
                <span>1</span>
                <span>25</span>
                <span>50</span>
                <span>75</span>
                <span>100</span>
              </div>

              <input
                type="number"
                min={1}
                max={100}
                value={currentValue}
                onChange={(event) => setCurrentValue(normalizeValue(event.target.value))}
                className="ae-number-input"
              />

              <button type="button" className="primary-btn large-btn" onClick={submitAnswer}>
                この数字で回答
              </button>
            </>
          ) : (
            <p className="ae-condition">回答を送信しました。他の人を待っています。</p>
          )}

          {isHost && allAnswered ? (
            <button type="button" className="primary-btn large-btn" onClick={revealResult}>
              結果を表示
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    const savedResult = gameData.result;

    return (
      <div className="average-escape-game">
        <section className="screen-card">
          <p className="eyebrow">RESULT</p>
          <h2>第{round}ラウンド結果</h2>

          <div className="ae-stats-grid">
            <div>
              平均値
              <strong>{savedResult?.avg?.toFixed(2)}</strong>
            </div>

            <div>
              中央値
              <strong>{savedResult?.med?.toFixed(2)}</strong>
            </div>

            <div>
              最高値
              <strong>{savedResult?.max}</strong>
            </div>

            <div>
              最低値
              <strong>{savedResult?.min}</strong>
            </div>
          </div>

          <div className="ae-result-list">
            {(savedResult?.entries || []).map((entry) => (
              <div
                key={entry.playerId}
                className={[
                  'ae-result-card',
                  savedResult?.winnerIds?.includes(entry.playerId) ? 'winner' : '',
                ].join(' ')}
              >
                <strong>{entry.playerName}</strong>
                <span>{entry.value}</span>
                <small>平均との差：{getDistance(entry.value, savedResult.avg).toFixed(2)}</small>
              </div>
            ))}
          </div>

          {isHost ? (
            <button type="button" className="primary-btn large-btn" onClick={nextRound}>
              {round >= roundCount ? '最終結果へ' : '次ラウンド'}
            </button>
          ) : (
            <p className="ae-condition">ホストの操作を待っています。</p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'final') {
    const ranking = [...players]
      .map((player) => ({
        ...player,
        score: scores[player.id] || 0,
      }))
      .sort((a, b) => b.score - a.score);

    return (
      <div className="average-escape-game">
        <section className="screen-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h2>最終順位</h2>

          <div className="ae-final-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="ae-final-card">
                <strong>{index + 1}位</strong>
                <span>{player.name}</span>
                <small>{player.score}点</small>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return null;
}

import { useEffect, useMemo, useState } from 'react';
import './AverageEscapeGame.css';
import { averageEscapeTopics } from './averageEscapeTopics';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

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

function getPercent(value) {
  return ((value - 1) / 99) * 100;
}

export function AverageEscapeGame({
  players: appPlayers = [],
  playerCount,
}) {
  const [screen, setScreen] = useState('setup');

  const [roundCount, setRoundCount] = useState(5);

  const initialPlayerNames = useMemo(() => {
    const count = Math.min(
      10,
      Math.max(3, Number(playerCount) || appPlayers.length || 4),
    );

    return Array.from({ length: count }, (_, index) => {
      const player = appPlayers[index];

      return player?.name?.trim() || `プレイヤー${index + 1}`;
    });
  }, [appPlayers, playerCount]);

  const [playerNames, setPlayerNames] = useState(initialPlayerNames);

  useEffect(() => {
    setPlayerNames(initialPlayerNames);
  }, [initialPlayerNames]);

  const [scores, setScores] = useState([]);
  const [round, setRound] = useState(1);
  const [topic, setTopic] = useState(null);
  const [condition, setCondition] = useState(null);

  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [currentValue, setCurrentValue] = useState(50);
  const [answers, setAnswers] = useState({});

  const [nextScreen, setNextScreen] = useState('answer');
  const [handoffText, setHandoffText] = useState('');
  const [resultData, setResultData] = useState(null);

  const activePlayerName = playerNames[currentPlayer] || '';

  function normalizeValue(value) {
    let fixed = Number(value);

    if (Number.isNaN(fixed)) {
      fixed = 1;
    }

    fixed = Math.round(fixed);

    if (fixed < 1) {
      fixed = 1;
    }

    if (fixed > 100) {
      fixed = 100;
    }

    return fixed;
  }

  function startGame() {
    const fixedNames = playerNames.map(
      (name, index) => name.trim() || `プレイヤー${index + 1}`,
    );

    const initialScores = fixedNames.map(() => 0);

    setPlayerNames(fixedNames);
    setScores(initialScores);

    startRound(1, fixedNames, initialScores);
  }

  function startRound(nextRound, nextNames = playerNames, nextScores = scores) {
    const nextTopic = shuffle(averageEscapeTopics)[0];
    const nextCondition = shuffle(WIN_CONDITIONS)[0];

    setRound(nextRound);
    setTopic(nextTopic);
    setCondition(nextCondition);
    setScores(nextScores);

    setCurrentPlayer(0);
    setCurrentValue(50);
    setAnswers({});
    setResultData(null);

    setNextScreen('answer');
    setHandoffText(`次は${nextNames[0]}さんの回答です`);
    setScreen('roundIntro');
  }

  function goToNextPlayer(nextPlayerIndex) {
    setCurrentPlayer(nextPlayerIndex);
    setCurrentValue(50);
    setNextScreen('answer');
    setHandoffText(`次は${playerNames[nextPlayerIndex]}さんの回答です`);
    setScreen('handoff');
  }

  function submitAnswer() {
    const fixedValue = normalizeValue(currentValue);

    const nextAnswers = {
      ...answers,
      [currentPlayer]: fixedValue,
    };

    setAnswers(nextAnswers);

    if (currentPlayer < playerNames.length - 1) {
      goToNextPlayer(currentPlayer + 1);
      return;
    }

    calculateResult(nextAnswers);
  }

  function calculateResult(finalAnswers) {
    const entries = Object.entries(finalAnswers).map(([playerIndex, value]) => ({
      playerIndex: Number(playerIndex),
      value,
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
      const filtered = entries.filter(
        (entry) => entry.value !== max && entry.value !== min,
      );

      if (filtered.length > 0) {
        const best = Math.max(...filtered.map((entry) => getDistance(entry.value, avg)));
        candidates = filtered.filter((entry) => getDistance(entry.value, avg) === best);
      }
    }

    const nextScores = [...scores];
    const winnerIndexes = candidates.map((entry) => entry.playerIndex);

    winnerIndexes.forEach((index) => {
      nextScores[index] += 2;
    });

    entries.forEach((entry) => {
      if (entry.value === avg || entry.value === med) {
        nextScores[entry.playerIndex] += 2;
      }
    });

    setScores(nextScores);

    setResultData({
      avg,
      med,
      max,
      min,
      entries,
      winners: winnerIndexes,
      scores: nextScores,
    });

    setScreen('result');
  }

  function nextRound() {
    if (round >= roundCount) {
      setScreen('final');
      return;
    }

    startRound(round + 1, playerNames, scores);
  }

  useGameSession({
    isSetup: screen === 'setup',
    isResult: screen === 'final',
    onEnd: () => setScreen('final'),
    onReplaySame: startGame,
    onReplaySettings: () => setScreen('setup'),
  });

  return (
    <div className="average-escape-game">
      {screen === 'setup' && (
        <GameSetup
          title="平均値から逃げろ"
          eyebrow="AVERAGE ESCAPE"
          description="1〜100の数字を出し合い、平均値や中央値との距離で勝敗が決まるゲームです。"
          playerNames={playerNames}
          onPlayerNamesChange={setPlayerNames}
          minPlayers={3}
          maxPlayers={10}
          onStart={startGame}
          startLabel="ゲーム開始"
        >
          <label>
            <span>ラウンド数</span>

            <select
              value={roundCount}
              onChange={(e) => setRoundCount(Number(e.target.value))}
            >
              <option value={3}>3</option>
              <option value={5}>5</option>
              <option value={7}>7</option>
            </select>
          </label>
        </GameSetup>
      )}

      {screen === 'roundIntro' && (
        <div className="screen-card">
          <p className="eyebrow">ROUND {round}</p>

          <h2>第{round}ラウンド</h2>

          <div className="ae-condition-box">
            <span>勝利条件</span>
            <strong>{condition?.title}</strong>
            <small>{condition?.description}</small>
          </div>

          <div className="ae-question-box">
            <strong>{topic?.question}</strong>

            <div className="ae-pole-row">
              <div className="ae-pole-card low">
                <span>1</span>
                <strong>{topic?.leftLabel}</strong>
              </div>

              <div className="ae-pole-card high">
                <span>100</span>
                <strong>{topic?.rightLabel}</strong>
              </div>
            </div>
          </div>

          <p className="ae-player-box">{handoffText}</p>

          <div className="ae-score-row force-two-columns">
            {playerNames.map((name, index) => (
              <div key={`${name}-${index}`} className="ae-score-card">
                <span>{name}</span>
                <strong>{scores[index] || 0}点</strong>
              </div>
            ))}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={() => setScreen(nextScreen)}>
            開始
          </button>
        </div>
      )}

      {screen === 'handoff' && (
        <div className="screen-card">
          <p className="eyebrow">PASS THE PHONE</p>

          <h2>{handoffText}</h2>

          <p className="ae-condition">
            端末を次のプレイヤーに渡してからボタンを押してください。
          </p>

          <button type="button" className="primary-btn large-btn" onClick={() => setScreen(nextScreen)}>
            はじめる
          </button>
        </div>
      )}

      {screen === 'answer' && (
        <div className="screen-card">
          <p className="eyebrow">ROUND {round}</p>

          <h2>{condition?.title}</h2>

          <p className="ae-condition">{condition?.description}</p>

          <div className="ae-question-box">
            <strong>{topic?.question}</strong>

            <div className="ae-pole-row">
              <div className="ae-pole-card low">
                <span>1</span>
                <strong>{topic?.leftLabel}</strong>
              </div>

              <div className="ae-pole-card high">
                <span>100</span>
                <strong>{topic?.rightLabel}</strong>
              </div>
            </div>
          </div>

          <div className="ae-player-box">{activePlayerName}さんの回答</div>

          <div className="ae-current-value">{currentValue}</div>

          <div
            className="ae-slider-wrap"
            style={{
              '--ae-percent': `${getPercent(currentValue)}%`,
            }}
          >
            <input
              type="range"
              min={1}
              max={100}
              value={currentValue}
              onChange={(e) => setCurrentValue(normalizeValue(e.target.value))}
              className="ae-slider"
            />
          </div>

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
            onChange={(e) => setCurrentValue(normalizeValue(e.target.value))}
            className="ae-number-input"
          />

          <button type="button" className="primary-btn large-btn" onClick={submitAnswer}>
            この数字で決定
          </button>
        </div>
      )}

      {screen === 'result' && resultData && (
        <div className="screen-card">
          <p className="eyebrow">RESULT</p>

          <h2>第{round}ラウンド結果</h2>

          <div className="ae-condition-box">
            <span>勝利条件</span>
            <strong>{condition?.title}</strong>
            <small>{condition?.description}</small>
          </div>

          <div className="ae-stats-grid">
            <div>
              平均値
              <strong>{resultData.avg.toFixed(2)}</strong>
            </div>

            <div>
              中央値
              <strong>{resultData.med.toFixed(2)}</strong>
            </div>

            <div>
              最高値
              <strong>{resultData.max}</strong>
            </div>

            <div>
              最低値
              <strong>{resultData.min}</strong>
            </div>
          </div>

          <div className="ae-result-list">
            {resultData.entries.map((entry) => (
              <div
                key={entry.playerIndex}
                className={[
                  'ae-result-card',
                  resultData.winners.includes(entry.playerIndex) ? 'winner' : '',
                ].join(' ')}
              >
                <strong>{playerNames[entry.playerIndex]}</strong>
                <span>{entry.value}</span>
                <small>平均差：{getDistance(entry.value, resultData.avg).toFixed(2)}</small>
                <small>合計：{resultData.scores[entry.playerIndex]}点</small>
              </div>
            ))}
          </div>

          <div className="ae-graph">
            {resultData.entries.map((entry) => (
              <div key={`graph-${entry.playerIndex}`} className="ae-graph-row">
                <span>{playerNames[entry.playerIndex]}</span>

                <div className="ae-bar-track">
                  <div
                    className="ae-bar-point"
                    style={{
                      left: `${getPercent(entry.value)}%`,
                    }}
                  >
                    {entry.value}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={nextRound}>
            {round >= roundCount ? '最終結果へ' : '次ラウンド'}
          </button>
        </div>
      )}

      {screen === 'final' && (
        <div className="screen-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>

          <h2>最終順位</h2>

          <div className="ae-final-list">
            {playerNames
              .map((name, index) => ({
                name,
                score: scores[index],
              }))
              .sort((a, b) => b.score - a.score)
              .map((player, index) => (
                <div key={player.name} className="ae-final-card">
                  <strong>{index + 1}位</strong>
                  <span>{player.name}</span>
                  <small>{player.score}点</small>
                </div>
              ))}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={() => setScreen('setup')}>
            最初に戻る
          </button>
        </div>
      )}
    </div>
  );
}

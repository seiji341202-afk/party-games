import { useMemo, useState } from 'react';
import { GameSetup } from '../../components/GameSetup';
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
import './BudgetMeetingGame.css';

function shuffleArray(array) {
  return [...array].sort(() => Math.random() - 0.5);
}

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function createDefaultNames() {
  return ['プレイヤー1', 'プレイヤー2', 'プレイヤー3'];
}

function PieChart({ allocations }) {
  const entries = Object.entries(allocations || {});
  let current = 0;

  return (
    <div className="budget-pie-wrap">
      <svg viewBox="0 0 32 32" className="budget-pie">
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
              className={`budget-pie-slice slice-${index}`}
              strokeDasharray={dash}
              transform={`rotate(${rotate} 16 16)`}
            />
          );
        })}
      </svg>

      <div className="budget-pie-legend">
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

export function BudgetMeetingGame({ players = [] }) {
  const incomingNames = useMemo(() => {
    const names =
      players.length > 0
        ? players.map((player, index) => player?.name?.trim() || `プレイヤー${index + 1}`)
        : createDefaultNames();

    return names.slice(0, 8);
  }, [players]);

  const [screen, setScreen] = useState('setup');
  const [setupPlayerNames, setSetupPlayerNames] = useState(() =>
    incomingNames.length >= 2 ? incomingNames : createDefaultNames()
  );
  const [setupError, setSetupError] = useState('');
  const [roundCount, setRoundCount] = useState(BUDGET_MEETING_DEFAULT_ROUNDS);

  const [gamePlayers, setGamePlayers] = useState([]);
  const [topicDeck, setTopicDeck] = useState([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [scores, setScores] = useState([]);
  const [currentTopic, setCurrentTopic] = useState(null);
  const [missions, setMissions] = useState({});
  const [missionCheckIndex, setMissionCheckIndex] = useState(0);
  const [allocations, setAllocations] = useState({});
  const [timeLeft, setTimeLeft] = useState(BUDGET_MEETING_TIMER_SECONDS);
  const [timerId, setTimerId] = useState(null);
  const [roundResult, setRoundResult] = useState(null);
  const [isMissionHidden, setIsMissionHidden] = useState(true);

  const total = useMemo(() => getAllocationTotal(allocations), [allocations]);
  const currentMissionPlayer = gamePlayers[missionCheckIndex];

  function clearTimer() {
    if (timerId) {
      window.clearInterval(timerId);
      setTimerId(null);
    }
  }

  function createRoundMissions(topic, targetPlayers, offset = 0) {
    const nextMissions = {};

    targetPlayers.forEach((player, index) => {
      nextMissions[player.id] = createBudgetMission(topic, index + offset);
    });

    return nextMissions;
  }

  function startGame() {
    const names = setupPlayerNames
      .map((name, index) => name.trim() || `プレイヤー${index + 1}`)
      .slice(0, 8);

    if (names.length < 2 || names.length > 8) {
      setSetupError('せーので予算会議は2〜8人で遊べます。');
      return;
    }

    const nextPlayers = names.map((name, index) => ({
      id: index + 1,
      name,
    }));

    const nextTopicDeck = shuffleArray(budgetMeetingTopics);
    const firstTopic = nextTopicDeck[0];

    const nextScores = nextPlayers.map((player) => ({
      id: player.id,
      name: player.name,
      score: 0,
    }));

    clearTimer();
    setGamePlayers(nextPlayers);
    setTopicDeck(nextTopicDeck);
    setRoundIndex(0);
    setScores(nextScores);
    setCurrentTopic(firstTopic);
    setMissions(createRoundMissions(firstTopic, nextPlayers));
    setAllocations(createInitialAllocations(firstTopic.items));
    setMissionCheckIndex(0);
    setRoundResult(null);
    setTimeLeft(BUDGET_MEETING_TIMER_SECONDS);
    setIsMissionHidden(true);
    setSetupError('');
    setScreen('mission');
  }

  function confirmMission() {
    if (missionCheckIndex + 1 >= gamePlayers.length) {
      setScreen('ready');
      return;
    }

    setMissionCheckIndex((prev) => prev + 1);
    setIsMissionHidden(true);
  }

  function startMeeting() {
    clearTimer();
    setScreen('meeting');
    setTimeLeft(BUDGET_MEETING_TIMER_SECONDS);

    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerId(null);
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    setTimerId(id);
  }

  function changeAllocation(item, amount) {
    setAllocations((prev) => ({
      ...prev,
      [item]: Math.max(0, Math.min(100, Number(prev[item] || 0) + amount)),
    }));
  }

  function setAllocationValue(item, value) {
    const numberValue = Number(value);

    if (Number.isNaN(numberValue)) return;

    setAllocations((prev) => ({
      ...prev,
      [item]: Math.max(0, Math.min(100, numberValue)),
    }));
  }

  function finishRound() {
    clearTimer();

    if (total !== BUDGET_MEETING_TOTAL_PERCENT) return;

    const playerResults = gamePlayers.map((player) => {
      const mission = missions[player.id];
      const achieved = judgeBudgetMission(mission, allocations);
      const point = achieved ? mission.point : 0;

      return {
        playerId: player.id,
        playerName: player.name,
        mission,
        achieved,
        point,
      };
    });

    const nextScores = scores.map((scorePlayer) => {
      const result = playerResults.find((item) => item.playerId === scorePlayer.id);

      return {
        ...scorePlayer,
        score: scorePlayer.score + (result?.point || 0),
      };
    });

    setScores(nextScores);
    setRoundResult({
      topic: currentTopic,
      allocations,
      results: playerResults,
      scores: nextScores,
    });
    setScreen('result');
  }

  function nextRound() {
    const nextRoundIndex = roundIndex + 1;

    if (nextRoundIndex >= roundCount) {
      setScreen('final');
      return;
    }

    const nextTopic =
      topicDeck[nextRoundIndex] || shuffleArray(budgetMeetingTopics)[0];

    setRoundIndex(nextRoundIndex);
    setCurrentTopic(nextTopic);
    setMissions(createRoundMissions(nextTopic, gamePlayers, nextRoundIndex));
    setAllocations(createInitialAllocations(nextTopic.items));
    setMissionCheckIndex(0);
    setRoundResult(null);
    setTimeLeft(BUDGET_MEETING_TIMER_SECONDS);
    setIsMissionHidden(true);
    setScreen('mission');
  }

  function resetGame() {
    clearTimer();
    setScreen('setup');
    setSetupError('');
    setRoundCount(BUDGET_MEETING_DEFAULT_ROUNDS);
    setGamePlayers([]);
    setTopicDeck([]);
    setRoundIndex(0);
    setScores([]);
    setCurrentTopic(null);
    setMissions({});
    setMissionCheckIndex(0);
    setAllocations({});
    setTimeLeft(BUDGET_MEETING_TIMER_SECONDS);
    setRoundResult(null);
    setIsMissionHidden(true);
  }

  useGameSession({
    isSetup: screen === 'setup',
    isResult: screen === 'final',
    onEnd: () => setScreen('final'),
    onReplaySame: startGame,
    onReplaySettings: resetGame,
  });

  if (screen === 'setup') {
    return (
      <GameSetup
        title="せーので予算会議"
        eyebrow="BUDGET MEETING"
        description="5つの項目に合計100％の予算を割り振りながら、自分だけの秘密目標達成を狙うゲームです。"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={2}
        maxPlayers={8}
        errorMessage={setupError}
        onStart={startGame}
        startLabel="ゲーム開始"
      >
        <div className="budget-round-select">
          <span>ラウンド数</span>
          <div>
            {budgetMeetingRoundOptions.map((option) => (
              <button
                key={option}
                type="button"
                className={roundCount === option ? 'active' : ''}
                onClick={() => setRoundCount(option)}
              >
                {option}R
              </button>
            ))}
          </div>
        </div>
      </GameSetup>
    );
  }

  if (screen === 'mission') {
    const mission = missions[currentMissionPlayer?.id];

    if (isMissionHidden) {
      return (
        <div className="budget-game">
          <section className="budget-card secret">
            <p className="budget-eyebrow">
              ROUND {roundIndex + 1} / {roundCount}
            </p>

            <h2>{currentMissionPlayer?.name}さんに端末を渡してください</h2>

            <p>
              このあと、お題と秘密目標が表示されます。
              他の人に見られないようにしてください。
            </p>

            <button
              type="button"
              className="budget-primary-btn"
              onClick={() => setIsMissionHidden(false)}
            >
              お題と秘密目標を見る
            </button>
          </section>
        </div>
      );
    }

    return (
      <div className="budget-game">
        <section className="budget-card secret">
          <p className="budget-eyebrow">
            ROUND {roundIndex + 1} / {roundCount}
          </p>

          <h2>{currentMissionPlayer?.name}さんの秘密目標</h2>
          <p>他の人に見られないように確認してください。</p>

          <div className="budget-topic-box">
            <span>お題</span>
            <strong>{currentTopic?.title}</strong>
          </div>

          <div className="budget-mission-box">
            <span>秘密目標</span>
            <strong>{mission?.title}</strong>
            <small>{mission?.description}</small>
          </div>

          <button type="button" className="budget-primary-btn" onClick={confirmMission}>
            確認した
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'ready') {
    return (
      <div className="budget-game">
        <section className="budget-card">
          <p className="budget-eyebrow">
            ROUND {roundIndex + 1} / {roundCount}
          </p>

          <h2>会議準備完了</h2>

          <div className="budget-topic-box">
            <span>お題</span>
            <strong>{currentTopic?.title}</strong>
          </div>

          <div className="budget-item-list">
            {currentTopic?.items.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>

          <p>3分間話し合って、合計100％になるように予算を決めます。</p>

          <button type="button" className="budget-primary-btn" onClick={startMeeting}>
            会議開始
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'meeting') {
    return (
      <div className="budget-game">
        <section className="budget-card wide">
          <p className="budget-eyebrow">
            ROUND {roundIndex + 1} / {roundCount}
          </p>

          <h2>{currentTopic?.title}</h2>

          <div className="budget-timer">{formatTime(timeLeft)}</div>

          <PieChart allocations={allocations} />

          <div className="budget-allocation-list">
            {currentTopic?.items.map((item) => (
              <div key={item} className="budget-allocation-row">
                <span>{item}</span>

                <button type="button" onClick={() => changeAllocation(item, -1)}>
                  -
                </button>

                <input
                  type="number"
                  value={allocations[item] ?? 0}
                  onChange={(event) => setAllocationValue(item, event.target.value)}
                />

                <button type="button" onClick={() => changeAllocation(item, 1)}>
                  +
                </button>

                <strong>%</strong>
              </div>
            ))}
          </div>

          <div className={`budget-total ${total === 100 ? 'ok' : 'ng'}`}>
            合計：{total}%
            <small>
              {total === 100
                ? 'この配分で確定できます。'
                : total > 100
                  ? `${total - 100}% 多いです。`
                  : `あと${100 - total}% 必要です。`}
            </small>
          </div>

          <button
            type="button"
            className="budget-primary-btn"
            onClick={finishRound}
            disabled={total !== BUDGET_MEETING_TOTAL_PERCENT}
          >
            この配分で確定
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'result' && roundResult) {
    return (
      <div className="budget-game">
        <section className="budget-card wide">
          <p className="budget-eyebrow">ROUND RESULT</p>
          <h2>第{roundIndex + 1}ラウンド結果</h2>

          <div className="budget-topic-box">
            <span>お題</span>
            <strong>{roundResult.topic.title}</strong>
          </div>

          <PieChart allocations={roundResult.allocations} />

          <div className="budget-result-list">
            {roundResult.results.map((result) => (
              <div
                key={result.playerId}
                className={`budget-result-row ${result.achieved ? 'achieved' : ''}`}
              >
                <strong>{result.playerName}</strong>
                <span>{result.mission.title}</span>
                <small>
                  {result.achieved ? `達成 +${result.point}点` : '未達成 0点'}
                </small>
              </div>
            ))}
          </div>

          <div className="budget-score-list">
            {roundResult.scores.map((player) => (
              <div key={player.id} className="budget-score-row">
                <span>{player.name}</span>
                <strong>{player.score}点</strong>
              </div>
            ))}
          </div>

          <button type="button" className="budget-primary-btn" onClick={nextRound}>
            {roundIndex + 1 >= roundCount ? '最終結果へ' : '次のラウンドへ'}
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'final') {
    const sortedScores = [...scores].sort((a, b) => b.score - a.score);
    const topScore = sortedScores[0]?.score ?? 0;
    const winners = sortedScores.filter((player) => player.score === topScore);

    return (
      <div className="budget-game">
        <section className="budget-card game-result-screen">
          <p className="budget-eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="budget-winner-box">
            <span>勝者</span>
            <strong>{winners.map((player) => player.name).join('・')}</strong>
          </div>

          <div className="budget-score-list">
            {sortedScores.map((player, index) => (
              <div key={player.id} className="budget-score-row">
                <span>
                  {index + 1}位　{player.name}
                </span>
                <strong>{player.score}点</strong>
              </div>
            ))}
          </div>

          <button type="button" className="budget-primary-btn" onClick={resetGame}>
            もう一度遊ぶ
          </button>
        </section>
      </div>
    );
  }

  return null;
}

export default BudgetMeetingGame;

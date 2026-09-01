import { useMemo, useState } from 'react';
import {
  getRandomCommonSenseEscapeQuestion,
} from './commonSenseEscapeQuestions';
import './CommonSenseEscapeGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;
const POINT_OPTIONS = [50, 100, 150, 200];
const DEFAULT_BASE_POINTS = 100;

function normalizePlayers(incomingPlayers = [], playerCount = 4) {
  const safeCount = Math.min(
    MAX_PLAYERS,
    Math.max(MIN_PLAYERS, Number(playerCount) || incomingPlayers.length || 4),
  );

  return Array.from({ length: safeCount }, (_, index) => {
    const incoming = incomingPlayers[index];

    return {
      id: index + 1,
      name: incoming?.name?.trim() || `プレイヤー${index + 1}`,
    };
  });
}

function clampNumber(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function getDifference(answer, guess) {
  return Math.abs(Number(answer) - Number(guess));
}

function getRoundResults(players, answers, question) {
  const results = players.map((player) => {
    const guess = Number(answers[player.id] ?? question.min);
    const diff = getDifference(question.answer, guess);
    const isPerfect = diff === 0;

    return {
      playerId: player.id,
      name: player.name,
      guess,
      diff,
      isPerfect,
      pointChange: isPerfect ? 100 : -diff,
    };
  });

  const maxDiff = Math.max(...results.map((item) => item.diff));
  const noCommonSensePlayers = results.filter((item) => item.diff === maxDiff);

  return {
    results,
    maxDiff,
    noCommonSensePlayers,
  };
}

function getRanking(players, scores) {
  return [...players]
    .map((player) => ({
      ...player,
      score: scores[player.id] ?? 0,
    }))
    .sort((a, b) => b.score - a.score);
}

function CommonSenseEscapeGame({
  players: appPlayers = [],
  playerCount,
}) {
  const initialPlayers = useMemo(
    () => normalizePlayers(appPlayers, playerCount),
    [appPlayers, playerCount],
  );

  const [screen, setScreen] = useState('setup');
  const [players, setPlayers] = useState(initialPlayers);
  const [basePoints, setBasePoints] = useState(DEFAULT_BASE_POINTS);

  const [currentRound, setCurrentRound] = useState(1);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [usedQuestionIds, setUsedQuestionIds] = useState([]);
  const [scores, setScores] = useState({});
  const [answers, setAnswers] = useState({});
  const [pendingResultAnswers, setPendingResultAnswers] = useState(null);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentGuess, setCurrentGuess] = useState(50);
  const [roundResult, setRoundResult] = useState(null);

  const currentPlayer = players[currentPlayerIndex] || null;
  const answeredCount = Object.keys(answers).length;
  const isLastPlayer = currentPlayerIndex >= players.length - 1;

  const isGameOver = Object.values(scores).some((score) => score < 0);

  function updateSetupPlayerNames(nextNames) {
    setPlayers(
      nextNames.map((name, index) => ({
        id: index + 1,
        name,
      })),
    );
  }

  function startGame() {
    const normalizedPlayers = players.map((player, index) => ({
      id: index + 1,
      name: player.name.trim() || `プレイヤー${index + 1}`,
    }));

    const selectedBasePoints = Number(basePoints) || DEFAULT_BASE_POINTS;
    const initialScores = {};

    normalizedPlayers.forEach((player) => {
      initialScores[player.id] = selectedBasePoints;
    });

    const nextQuestion = getRandomCommonSenseEscapeQuestion([]);

    setPlayers(normalizedPlayers);
    setScores(initialScores);
    setCurrentQuestion(nextQuestion);
    setUsedQuestionIds([nextQuestion.id]);
    setCurrentRound(1);
    setAnswers({});
    setPendingResultAnswers(null);
    setCurrentPlayerIndex(0);
    setCurrentGuess(50);
    setRoundResult(null);
    setScreen('handoff');
  }

  function submitAnswer() {
    if (!currentPlayer || !currentQuestion) return;

    const fixedGuess = clampNumber(
      currentGuess,
      currentQuestion.min,
      currentQuestion.max,
    );

    const nextAnswers = {
      ...answers,
      [currentPlayer.id]: fixedGuess,
    };

    setAnswers(nextAnswers);

    if (isLastPlayer) {
      setPendingResultAnswers(nextAnswers);
      setScreen('roundReady');
      return;
    }

    setCurrentPlayerIndex((prev) => prev + 1);
    setCurrentGuess(50);
    setScreen('handoff');
  }

  function showRoundResult(nextAnswers = pendingResultAnswers || answers) {
    const calculated = getRoundResults(players, nextAnswers, currentQuestion);
    const nextScores = { ...scores };

    calculated.results.forEach((item) => {
      nextScores[item.playerId] =
        (nextScores[item.playerId] ?? basePoints) + item.pointChange;
    });

    setScores(nextScores);
    setRoundResult(calculated);
    setPendingResultAnswers(null);
    setScreen('result');
  }

  function goNextRound() {
    if (Object.values(scores).some((score) => score < 0)) {
      setScreen('final');
      return;
    }

    const nextQuestion = getRandomCommonSenseEscapeQuestion(usedQuestionIds);

    setCurrentRound((prev) => prev + 1);
    setCurrentQuestion(nextQuestion);
    setUsedQuestionIds((prev) => [...prev, nextQuestion.id]);
    setAnswers({});
    setPendingResultAnswers(null);
    setCurrentPlayerIndex(0);
    setCurrentGuess(50);
    setRoundResult(null);
    setScreen('handoff');
  }

  function resetGame() {
    setScreen('setup');
    setPlayers(initialPlayers);
    setBasePoints(DEFAULT_BASE_POINTS);
    setCurrentRound(1);
    setCurrentQuestion(null);
    setUsedQuestionIds([]);
    setScores({});
    setAnswers({});
    setPendingResultAnswers(null);
    setCurrentPlayerIndex(0);
    setCurrentGuess(50);
    setRoundResult(null);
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
        title="それは常識ないって"
        eyebrow="COMMON SENSE ESCAPE"
        description="実際のデータに近い割合を予想するゲームです。誰かの持ち点が0点未満になった時点で終了します。"
        playerNames={players.map((player) => player.name)}
        onPlayerNamesChange={updateSetupPlayerNames}
        minPlayers={MIN_PLAYERS}
        maxPlayers={MAX_PLAYERS}
        onStart={startGame}
        startLabel="ゲーム開始"
      >
        <label>
          <span>初期持ち点</span>

          <select
            value={basePoints}
            onChange={(event) => setBasePoints(Number(event.target.value))}
          >
            {POINT_OPTIONS.map((point) => (
              <option key={point} value={point}>
                {point}点
              </option>
            ))}
          </select>
        </label>
      </GameSetup>
    );
  }

  if (screen === 'handoff') {
    return (
      <div className="common-sense-game game-stack">
        <section className="screen-card cse-card cse-handoff-card">
          <p className="eyebrow">PASS THE PHONE</p>
          <h2>{currentPlayer?.name}さんの回答です</h2>

          <p>他の人に見られないようにしてから、回答画面へ進んでください。</p>

          <div className="cse-round-status">
            <div>
              <span>現在</span>
              <strong>第{currentRound}問</strong>
            </div>

            <div>
              <span>回答済み</span>
              <strong>{answeredCount} / {players.length}</strong>
            </div>
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={() => setScreen('answer')}
          >
            回答する
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'answer') {
    return (
      <div className="common-sense-game game-stack">
        <section className="screen-card cse-card">
          <div className="cse-question-header">
            <div>
              <p className="eyebrow">QUESTION {currentRound}</p>
              <h2>{currentPlayer?.name}</h2>
            </div>

            <div className="cse-current-value">
              {currentGuess}
              {currentQuestion?.unit}
            </div>
          </div>

          <div className="cse-question-box">
            <span>{currentQuestion?.genre}</span>
            <strong>{currentQuestion?.question}</strong>
          </div>

          <div className="cse-slider-labels">
            <span>
              {currentQuestion?.min}
              {currentQuestion?.unit}
            </span>
            <span>
              {currentQuestion?.max}
              {currentQuestion?.unit}
            </span>
          </div>

          <input
            className="cse-slider"
            type="range"
            min={currentQuestion?.min ?? 0}
            max={currentQuestion?.max ?? 100}
            value={currentGuess}
            onChange={(event) => setCurrentGuess(Number(event.target.value))}
          />

          <input
            className="cse-number-input"
            type="number"
            min={currentQuestion?.min ?? 0}
            max={currentQuestion?.max ?? 100}
            value={currentGuess}
            onChange={(event) =>
              setCurrentGuess(
                clampNumber(
                  event.target.value,
                  currentQuestion?.min ?? 0,
                  currentQuestion?.max ?? 100,
                ),
              )
            }
          />

          <div className="cse-step-buttons">
            {[-5, -1, 1, 5].map((step) => (
              <button
                key={step}
                type="button"
                className="secondary-btn"
                onClick={() =>
                  setCurrentGuess((prev) =>
                    clampNumber(
                      prev + step,
                      currentQuestion?.min ?? 0,
                      currentQuestion?.max ?? 100,
                    ),
                  )
                }
              >
                {step > 0 ? `+${step}` : step}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={submitAnswer}
          >
            この予想で決定
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'roundReady') {
    return (
      <div className="common-sense-game game-stack">
        <section className="screen-card cse-card cse-handoff-card">
          <p className="eyebrow">ALL ANSWERED</p>
          <h2>全員の回答が揃いました</h2>

          <p>
            ここから結果を公開します。
            端末を全員に見える位置に置いてから進んでください。
          </p>

          <div className="cse-round-status">
            <div>
              <span>現在</span>
              <strong>第{currentRound}問</strong>
            </div>

            <div>
              <span>回答済み</span>
              <strong>{players.length} / {players.length}</strong>
            </div>
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={() => showRoundResult()}
          >
            結果を見る
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'result') {
    const resultItems = roundResult?.results || [];
    const noCommonSenseNames = roundResult?.noCommonSensePlayers
      ?.map((player) => player.name)
      .join('、');

    return (
      <div className="common-sense-game game-stack">
        <section className="screen-card cse-card">
          <p className="eyebrow">ROUND RESULT</p>
          <h2>
            正解：{currentQuestion?.answer}
            {currentQuestion?.unit}
          </h2>

          <div className="cse-source-box">
            <span>出典</span>
            <strong>{currentQuestion?.sourceLabel}</strong>
            <p>{currentQuestion?.explanation}</p>
          </div>

          <div className="cse-no-common-sense-box">
            <span>今回一番常識なかったのは……</span>
            <strong>{noCommonSenseNames}！</strong>
            <p>
              実際の数値から{roundResult?.maxDiff}
              {currentQuestion?.unit}ズレ！
            </p>
            <em>それは常識ないって！</em>
          </div>

          <div className="cse-result-list">
            {resultItems.map((item) => (
              <div
                key={item.playerId}
                className={[
                  'cse-result-card',
                  item.diff === roundResult?.maxDiff ? 'worst' : '',
                  item.isPerfect ? 'perfect' : '',
                ].join(' ')}
              >
                <div>
                  <strong>{item.name}</strong>
                  <span>
                    予想：{item.guess}
                    {currentQuestion?.unit}
                  </span>
                </div>

                <div>
                  <span>差</span>
                  <strong>
                    {item.diff}
                    {currentQuestion?.unit}
                  </strong>
                </div>

                <div>
                  <span>変動</span>
                  <strong>
                    {item.pointChange > 0 ? '+' : ''}
                    {item.pointChange}点
                  </strong>
                </div>
              </div>
            ))}
          </div>

          <div className="cse-score-list">
            {getRanking(players, scores).map((player, index) => (
              <div key={player.id} className="cse-score-card">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={isGameOver ? () => setScreen('final') : goNextRound}
          >
            {isGameOver ? '最終結果へ' : '次の問題へ'}
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'final') {
    const ranking = getRanking(players, scores);
    const topScore = ranking[0]?.score ?? 0;
    const winners = ranking.filter((player) => player.score === topScore);

    return (
      <div className="common-sense-game game-stack">
        <section className="screen-card cse-card cse-final-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="cse-winner-box">
            <span>優勝</span>
            <strong>{winners.map((player) => player.name).join('、')}</strong>
            <p>{topScore}点</p>
          </div>

          <div className="cse-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="cse-score-card">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button type="button" className="primary-btn" onClick={startGame}>
              もう一度遊ぶ
            </button>

            <button type="button" className="secondary-btn" onClick={resetGame}>
              設定へ戻る
            </button>
          </div>
        </section>
      </div>
    );
  }

  return null;
}

export { CommonSenseEscapeGame };
export default CommonSenseEscapeGame;

import { useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import { getRandomCommonSenseEscapeQuestion } from './commonSenseEscapeQuestions';
import './CommonSenseEscapeGame.css';

const POINT_OPTIONS = [50, 100, 150, 200];
const DEFAULT_BASE_POINTS = 100;
const RULE_IMAGE_PATH = '/rules/common-sense-escape.png';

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

function getMyPlayer(room, playerId) {
  return (room?.players || []).find((player) => player.id === playerId) || null;
}

function hasGameEnded(scores) {
  return Object.values(scores).some((score) => Number(score) < 0);
}

export function OnlineCommonSenseEscapeGame({
  room,
  roomId,
  playerId,
}) {
  const players = room?.players || [];
  const gameData = room?.commonSenseEscape || {};

  const phase = gameData.phase || 'waiting';
  const basePoints = Number(gameData.basePoints ?? DEFAULT_BASE_POINTS);
  const currentRound = gameData.currentRound || 1;
  const currentQuestion = gameData.currentQuestion || null;
  const usedQuestionIds = gameData.usedQuestionIds || [];
  const scores = gameData.scores || {};
  const answers = gameData.answers || {};
  const roundResult = gameData.roundResult || null;

  const myPlayer = getMyPlayer(room, playerId);
  const isHost = room?.hostId === playerId;

  const [setupBasePoints, setSetupBasePoints] = useState(DEFAULT_BASE_POINTS);
  const [myGuess, setMyGuess] = useState(50);

  const hasAnswered = Boolean(myPlayer && answers[myPlayer.id] !== undefined);
  const answeredCount = Object.keys(answers).length;
  const allAnswered = players.length > 0 && answeredCount >= players.length;
  const isGameOver = hasGameEnded(scores);

  const ranking = useMemo(
    () => getRanking(players, scores),
    [players, scores],
  );

  async function startGame() {
    if (!isHost) return;

    const selectedBasePoints = Number(setupBasePoints) || DEFAULT_BASE_POINTS;
    const initialScores = {};

    players.forEach((player) => {
      initialScores[player.id] = selectedBasePoints;
    });

    const nextQuestion = getRandomCommonSenseEscapeQuestion([]);

    await updateRoomState(roomId, {
      status: 'playing',
      commonSenseEscape: {
        phase: 'answering',
        basePoints: selectedBasePoints,
        currentRound: 1,
        currentQuestion: nextQuestion,
        usedQuestionIds: [nextQuestion.id],
        scores: initialScores,
        answers: {},
        roundResult: null,
      },
      state: {
        ...(room?.state || {}),
        selectedGameTitle: 'それは常識ないって',
        text: `初期持ち点${selectedBasePoints}点でゲームを開始しました`,
        updatedAt: Date.now(),
      },
    });

    setMyGuess(50);
  }

  async function submitAnswer() {
    if (!myPlayer || !currentQuestion || hasAnswered || phase !== 'answering') {
      return;
    }

    const fixedGuess = clampNumber(
      myGuess,
      currentQuestion.min,
      currentQuestion.max,
    );

    await updateRoomState(roomId, {
      commonSenseEscape: {
        ...gameData,
        answers: {
          ...answers,
          [myPlayer.id]: fixedGuess,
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
    if (!isHost || !currentQuestion) return;

    const calculated = getRoundResults(players, answers, currentQuestion);
    const nextScores = { ...scores };

    calculated.results.forEach((item) => {
      nextScores[item.playerId] =
        (nextScores[item.playerId] ?? basePoints) + item.pointChange;
    });

    await updateRoomState(roomId, {
      commonSenseEscape: {
        ...gameData,
        phase: 'result',
        scores: nextScores,
        roundResult: calculated,
      },
      state: {
        ...(room?.state || {}),
        text: '結果を公開しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function goNextRound() {
    if (!isHost) return;

    if (hasGameEnded(scores)) {
      await updateRoomState(roomId, {
        commonSenseEscape: {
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

    const nextQuestion = getRandomCommonSenseEscapeQuestion(usedQuestionIds);

    await updateRoomState(roomId, {
      commonSenseEscape: {
        ...gameData,
        phase: 'answering',
        currentRound: currentRound + 1,
        currentQuestion: nextQuestion,
        usedQuestionIds: [...usedQuestionIds, nextQuestion.id],
        answers: {},
        roundResult: null,
      },
      state: {
        ...(room?.state || {}),
        text: '次の問題に進みました',
        updatedAt: Date.now(),
      },
    });

    setMyGuess(50);
  }

  async function restartGame() {
    if (!isHost) return;

    setSetupBasePoints(DEFAULT_BASE_POINTS);

    await updateRoomState(roomId, {
      commonSenseEscape: {
        phase: 'waiting',
        basePoints: DEFAULT_BASE_POINTS,
        currentRound: 1,
        currentQuestion: null,
        usedQuestionIds: [],
        scores: {},
        answers: {},
        roundResult: null,
      },
      state: {
        ...(room?.state || {}),
        text: '設定画面に戻りました',
        updatedAt: Date.now(),
      },
    });
  }

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'final',
    onEnd: () => updateRoomState(roomId, { commonSenseEscape: { ...gameData, phase: 'final' } }),
    onReplaySame: startGame,
    onReplaySettings: restartGame,
  });

  if (!myPlayer) {
    return null;
  }

  if (phase === 'waiting') {
    return (
      <div className="common-sense-game">
        <section className="screen-card cse-card">
          <p className="eyebrow">ONLINE COMMON SENSE</p>
          <h2>それは常識ないって</h2>

          <p className="cse-lead">
            実際のデータに近い数値を予想します。
            誰かの持ち点が0点未満になった時点で終了します。
          </p>

          <div className="cse-round-status">
            <div>
              <span>参加人数</span>
              <strong>{players.length}人</strong>
            </div>

            <div>
              <span>あなた</span>
              <strong>{myPlayer.name}</strong>
            </div>
          </div>

          <div className="ae-online-rule-box">
            <img
              src={RULE_IMAGE_PATH}
              alt="それは常識ないって ルール"
            />
          </div>

          {isHost ? (
            <>
              <div className="cse-setup-grid">
                <label>
                  <span>初期持ち点</span>
                  <select
                    value={setupBasePoints}
                    onChange={(event) => setSetupBasePoints(Number(event.target.value))}
                  >
                    {POINT_OPTIONS.map((point) => (
                      <option key={point} value={point}>
                        {point}点
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button
                type="button"
                className="primary-btn large-btn"
                onClick={startGame}
              >
                ゲーム開始
              </button>
            </>
          ) : (
            <p className="cse-message">
              ホストの開始を待っています。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'answering') {
    return (
      <div className="common-sense-game">
        <section className="screen-card cse-card">
          <div className="cse-question-header">
            <div>
              <p className="eyebrow">
                QUESTION {currentRound}
              </p>
              <h2>{hasAnswered ? '回答済み' : '予想を入力'}</h2>
            </div>

            <div className="cse-current-value">
              {myGuess}
              {currentQuestion?.unit}
            </div>
          </div>

          <div className="cse-question-box">
            <span>{currentQuestion?.genre}</span>
            <strong>{currentQuestion?.question}</strong>
          </div>

          <div className="cse-round-status">
            <div>
              <span>回答済み</span>
              <strong>
                {answeredCount} / {players.length}
              </strong>
            </div>

            <div>
              <span>あなた</span>
              <strong>{hasAnswered ? '送信済み' : '未回答'}</strong>
            </div>
          </div>

          {!hasAnswered ? (
            <>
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
                value={myGuess}
                onChange={(event) => setMyGuess(Number(event.target.value))}
              />

              <input
                className="cse-number-input"
                type="number"
                min={currentQuestion?.min ?? 0}
                max={currentQuestion?.max ?? 100}
                value={myGuess}
                onChange={(event) =>
                  setMyGuess(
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
                      setMyGuess((prev) =>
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
                この予想で送信
              </button>
            </>
          ) : (
            <p className="cse-message">
              回答を送信しました。他の人を待っています。
            </p>
          )}

          {isHost && allAnswered ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={revealResult}
            >
              結果を公開
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    const resultItems = roundResult?.results || [];
    const noCommonSenseNames = roundResult?.noCommonSensePlayers
      ?.map((player) => player.name)
      .join('、');

    return (
      <div className="common-sense-game">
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
            {ranking.map((player, index) => (
              <div key={player.id} className="cse-score-card">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={goNextRound}
            >
              {hasGameEnded(scores) ? '最終結果へ' : '次の問題へ'}
            </button>
          ) : (
            <p className="cse-message">
              ホストの操作を待っています。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'final') {
    const topScore = ranking[0]?.score ?? 0;
    const winners = ranking.filter((player) => player.score === topScore);

    return (
      <div className="common-sense-game">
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

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={restartGame}
            >
              もう一度遊ぶ
            </button>
          ) : (
            <p className="cse-message">
              ホストの操作を待っています。
            </p>
          )}
        </section>
      </div>
    );
  }

  return null;
}

export default OnlineCommonSenseEscapeGame;

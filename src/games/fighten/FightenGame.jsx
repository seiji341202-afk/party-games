import { useState } from 'react';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import { fightenQuestions } from './fightenQuestions';
import './FightenGame.css';

const ROUND_OPTIONS = [
  3,
  4,
  5,
  6,
  7,
  'random',
];

const SCORE_TABLE = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 6,
  7: 7,
  8: 8,
  9: 9,
  10: 15,
};

function shuffle(array) {
  const next = [...array];

  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(
      Math.random() * (i + 1),
    );

    [next[i], next[j]] = [
      next[j],
      next[i],
    ];
  }

  return next;
}

function getRandomRoundCount() {
  return Math.floor(
    Math.random() * 5,
  ) + 3;
}

function createInitialPlayerStats(
  playerNames,
) {
  return playerNames.map(
    (name, index) => ({
      id: `fighten-player-${index}`,
      name,
      totalScore: 0,
      tenthHits: 0,
      totalHits: 0,
    }),
  );
}

function createRoundScores(
  playerCount,
) {
  return Array.from(
    { length: playerCount },
    () => 0,
  );
}

function getFinalWinners(players) {
  if (!players.length) {
    return [];
  }

  const sorted = [...players].sort(
    (a, b) => {
      if (
        b.totalScore !==
        a.totalScore
      ) {
        return (
          b.totalScore -
          a.totalScore
        );
      }

      if (
        b.tenthHits !==
        a.tenthHits
      ) {
        return (
          b.tenthHits -
          a.tenthHits
        );
      }

      if (
        b.totalHits !==
        a.totalHits
      ) {
        return (
          b.totalHits -
          a.totalHits
        );
      }

      return 0;
    },
  );

  const best = sorted[0];

  return sorted.filter(
    (player) =>
      player.totalScore ===
        best.totalScore &&
      player.tenthHits ===
        best.tenthHits &&
      player.totalHits ===
        best.totalHits,
  );
}

export function FightenGame({
  players: appPlayers = [],
}) {
  const defaultNames =
    appPlayers.length > 0
      ? appPlayers.map(
          (player, index) =>
            player.name?.trim() ||
            `プレイヤー${index + 1}`,
        )
      : [
          'プレイヤー1',
          'プレイヤー2',
        ];

  const [
    setupPlayerNames,
    setSetupPlayerNames,
  ] = useState(defaultNames);

  const [
    screen,
    setScreen,
  ] = useState('setup');

  const [
    roundSetting,
    setRoundSetting,
  ] = useState(5);

  const [
    roundCount,
    setRoundCount,
  ] = useState(5);

  const [
    questions,
    setQuestions,
  ] = useState([]);

  const [
    currentRoundIndex,
    setCurrentRoundIndex,
  ] = useState(0);

  const [
    currentPlayerIndex,
    setCurrentPlayerIndex,
  ] = useState(0);

  const [
    playerStats,
    setPlayerStats,
  ] = useState([]);

  const [
    currentChoice,
    setCurrentChoice,
  ] = useState(null);

  const [
    usedChoices,
    setUsedChoices,
  ] = useState([]);

  const [
    revealedRanks,
    setRevealedRanks,
  ] = useState({});

  const [
    roundScores,
    setRoundScores,
  ] = useState([]);

  const [
    turnResult,
    setTurnResult,
  ] = useState(null);

  const currentQuestion =
    questions[currentRoundIndex];

  const currentPlayer =
    playerStats[currentPlayerIndex];

  const revealedCount =
    Object.keys(revealedRanks).length;

  function handleStart() {
    setScreen('roundSelect');
  }

  function beginGame() {
    const chosenRoundCount =
      roundSetting === 'random'
        ? getRandomRoundCount()
        : Number(roundSetting);

    const selectedQuestions =
      shuffle(
        fightenQuestions,
      ).slice(
        0,
        chosenRoundCount,
      );

    const stats =
      createInitialPlayerStats(
        setupPlayerNames,
      );

    setRoundCount(
      chosenRoundCount,
    );

    setQuestions(
      selectedQuestions,
    );

    setPlayerStats(stats);

    setCurrentRoundIndex(0);
    setCurrentPlayerIndex(0);

    setCurrentChoice(null);

    setUsedChoices([]);

    setRevealedRanks({});

    setRoundScores(
      createRoundScores(
        stats.length,
      ),
    );

    setTurnResult(null);

    setScreen('topic');
  }

  function startRound() {
    setCurrentPlayerIndex(0);

    setCurrentChoice(null);

    setUsedChoices([]);

    setRevealedRanks({});

    setRoundScores(
      createRoundScores(
        playerStats.length,
      ),
    );

    setTurnResult(null);

    setScreen('answer');
  }

  function selectChoice(choice) {
    if (
      usedChoices.includes(choice)
    ) {
      return;
    }

    setCurrentChoice(choice);
  }

  function submitChoice() {
    if (!currentChoice) {
      return;
    }

    if (
      usedChoices.includes(
        currentChoice,
      )
    ) {
      return;
    }

    const answerIndex =
      currentQuestion.answerTop10.indexOf(
        currentChoice,
      );

    const hit =
      answerIndex !== -1;

    const rank =
      hit
        ? answerIndex + 1
        : null;

    const earnedScore =
      hit
        ? SCORE_TABLE[rank]
        : 0;

    const nextUsedChoices = [
      ...usedChoices,
      currentChoice,
    ];

    setUsedChoices(
      nextUsedChoices,
    );

    let nextRevealedRanks = {
      ...revealedRanks,
    };

    if (hit) {
      nextRevealedRanks = {
        ...nextRevealedRanks,
        [rank]: currentChoice,
      };

      setRevealedRanks(
        nextRevealedRanks,
      );
    }

    const nextRoundScores =
      [...roundScores];

    nextRoundScores[
      currentPlayerIndex
    ] += earnedScore;

    setRoundScores(
      nextRoundScores,
    );

    const nextPlayerStats =
      playerStats.map(
        (player, index) => {
          if (
            index !==
            currentPlayerIndex
          ) {
            return player;
          }

          return {
            ...player,

            totalScore:
              player.totalScore +
              earnedScore,

            tenthHits:
              player.tenthHits +
              (
                rank === 10
                  ? 1
                  : 0
              ),

            totalHits:
              player.totalHits +
              (
                hit
                  ? 1
                  : 0
              ),
          };
        },
      );

    setPlayerStats(
      nextPlayerStats,
    );

    const allRanksOpened =
      Object.keys(
        nextRevealedRanks,
      ).length === 10;

    const nextPlayerIndex =
      (
        currentPlayerIndex + 1
      ) %
      playerStats.length;

    setTurnResult({
      playerName:
        currentPlayer.name,

      choice:
        currentChoice,

      hit,

      rank,

      earnedScore,

      allRanksOpened,

      nextPlayerIndex,

      nextPlayerName:
        nextPlayerStats[
          nextPlayerIndex
        ]?.name,
    });

    setCurrentChoice(null);

    setScreen('turnResult');
  }

  function continueAfterTurn() {
    if (
      turnResult?.allRanksOpened
    ) {
      setScreen('roundResult');
      return;
    }

    setCurrentPlayerIndex(
      turnResult.nextPlayerIndex,
    );

    setCurrentChoice(null);

    setScreen('handoff');
  }

  function startNextTurn() {
    setCurrentChoice(null);

    setScreen('answer');
  }

  function nextRound() {
    const isLastRound =
      currentRoundIndex >=
      roundCount - 1;

    if (isLastRound) {
      setScreen('final');
      return;
    }

    setCurrentRoundIndex(
      (previous) =>
        previous + 1,
    );

    setCurrentPlayerIndex(0);

    setCurrentChoice(null);

    setUsedChoices([]);

    setRevealedRanks({});

    setRoundScores(
      createRoundScores(
        playerStats.length,
      ),
    );

    setTurnResult(null);

    setScreen('topic');
  }

  function restartGame() {
    setScreen('setup');

    setCurrentRoundIndex(0);

    setCurrentPlayerIndex(0);

    setQuestions([]);

    setPlayerStats([]);

    setCurrentChoice(null);

    setUsedChoices([]);

    setRevealedRanks({});

    setRoundScores([]);

    setTurnResult(null);
  }

  useGameSession({
    isSetup: screen === 'setup' || screen === 'roundSelect',
    isResult: screen === 'final',
    onEnd: () => setScreen('final'),
    onReplaySame: beginGame,
    onReplaySettings: restartGame,
  });

  if (screen === 'setup') {
    return (
      <GameSetup
        title="Fighten!!"
        eyebrow="RANKING BATTLE"
        description="26個の選択肢から1つずつ選び、TOP10をすべて開けるランキング予想ゲームです。"
        playerNames={
          setupPlayerNames
        }
        onPlayerNamesChange={
          setSetupPlayerNames
        }
        minPlayers={1}
        maxPlayers={8}
        onStart={handleStart}
        startLabel="次へ"
      />
    );
  }

  if (
    screen ===
    'roundSelect'
  ) {
    return (
      <div className="game-stack fighten-game">
        <section className="screen-card fighten-card">

          <p className="eyebrow">
            ROUND SELECT
          </p>

          <h2>
            ラウンド数を選択
          </h2>

          <p className="fighten-message">
            3〜7ラウンド、
            またはランダムから
            選んでください。
          </p>

          <div className="fighten-round-grid">

            {ROUND_OPTIONS.map(
              (option) => (
                <button
                  key={option}
                  type="button"
                  className={
                    roundSetting ===
                    option
                      ? 'active'
                      : ''
                  }
                  onClick={() =>
                    setRoundSetting(
                      option,
                    )
                  }
                >
                  {option ===
                  'random'
                    ? 'ランダム'
                    : option}
                </button>
              ),
            )}

          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={beginGame}
          >
            ゲーム開始
          </button>

        </section>
      </div>
    );
  }

  if (
    !currentQuestion &&
    screen !== 'final'
  ) {
    return null;
  }

  if (screen === 'topic') {
    return (
      <div className="game-stack fighten-game">
        <section className="screen-card fighten-card">

          <p className="eyebrow">
            ROUND{' '}
            {currentRoundIndex + 1}
          </p>

          <div className="fighten-round-status">

            <span>
              第
              {currentRoundIndex + 1}
              ラウンド
            </span>

            <strong>
              全
              {roundCount}
              ラウンド
            </strong>

          </div>

          <div className="fighten-topic-box">

            <span>
              お題
            </span>

            <strong>
              {
                currentQuestion.title
              }
            </strong>

          </div>

          <div className="fighten-source-box">

            <span>
              出典
            </span>

            <p>
              {
                currentQuestion.source
              }
            </p>

          </div>

          <p className="fighten-message">
            順番に1つずつ選択！
            TOP10に入っていれば
            その順位の得点を獲得します。
          </p>

          <div className="fighten-tenth-warning">

            <span>
              最大得点
            </span>

            <strong>
              10位 15点
            </strong>

          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={
              startRound
            }
          >
            ラウンド開始
          </button>

        </section>
      </div>
    );
  }

  if (screen === 'answer') {
    return (
      <div className="game-stack fighten-game">
        <section className="screen-card fighten-card fighten-answer-card">

          <div className="fighten-answer-header">

            <div>

              <span>
                第
                {currentRoundIndex + 1}
                ラウンド
              </span>

              <strong>
                {
                  currentPlayer?.name
                }
                さんのターン
              </strong>

            </div>

            <div className="fighten-answer-progress">
              {revealedCount}
              /10
            </div>

          </div>

          <div className="fighten-topic-box small">

            <span>
              お題
            </span>

            <strong>
              {
                currentQuestion.title
              }
            </strong>

          </div>

          <div className="fighten-live-ranking">

            <div className="fighten-section-title">

              <strong>
                現在のランキング
              </strong>

              <span>
                {revealedCount}
                /10 公開
              </span>

            </div>

            <div className="fighten-live-ranking-list">

              {Array.from(
                { length: 10 },
                (_, index) => {
                  const rank =
                    index + 1;

                  const revealed =
                    revealedRanks[
                      rank
                    ];

                  return (
                    <div
                      key={
                        `ranking-${rank}`
                      }
                      className={[
                        'fighten-live-ranking-row',

                        revealed
                          ? 'opened'
                          : '',

                        rank === 10
                          ? 'tenth'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >

                      <span>
                        {rank}位
                      </span>

                      <strong>
                        {revealed ||
                          '？？？'}
                      </strong>

                      <em>
                        {rank === 10
                          ? '15点'
                          : `${rank}点`}
                      </em>

                    </div>
                  );
                },
              )}

            </div>

          </div>

          <div className="fighten-choice-section">

            <div className="fighten-section-title">

              <strong>
                選択肢
              </strong>

              <span>
                残り
                {
                  currentQuestion
                    .choices
                    .length -
                  usedChoices.length
                }
                個
              </span>

            </div>

            <div className="fighten-choice-grid">

              {currentQuestion.choices.map(
                (choice) => {
                  const used =
                    usedChoices.includes(
                      choice,
                    );

                  const selected =
                    currentChoice ===
                    choice;

                  return (
                    <button
                      key={choice}
                      type="button"
                      className={[
                        used
                          ? 'used'
                          : '',

                        selected
                          ? 'selected'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      disabled={used}
                      onClick={() =>
                        selectChoice(
                          choice,
                        )
                      }
                    >
                      {choice}
                    </button>
                  );
                },
              )}

            </div>

          </div>

          {currentChoice ? (
            <div className="fighten-selected-choice">

              <span>
                選択中
              </span>

              <strong>
                {currentChoice}
              </strong>

            </div>
          ) : null}

          <button
            type="button"
            className="primary-btn large-btn"
            disabled={
              !currentChoice
            }
            onClick={
              submitChoice
            }
          >
            これで勝負！
          </button>

        </section>
      </div>
    );
  }

  if (
    screen ===
    'turnResult'
  ) {
    return (
      <div className="game-stack fighten-game">
        <section
          className={[
            'screen-card',
            'fighten-card',
            'fighten-turn-result-card',

            turnResult?.hit
              ? 'hit'
              : 'miss',

            turnResult?.rank === 10
              ? 'tenth'
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >

          <p className="eyebrow">
            RESULT
          </p>

          <div className="fighten-result-player">
            {
              turnResult
                ?.playerName
            }
            さん
          </div>

          <div className="fighten-result-choice">
            {
              turnResult
                ?.choice
            }
          </div>

          {turnResult?.hit ? (
            <>
              <div className="fighten-result-rank">
                第
                {
                  turnResult
                    .rank
                }
                位！
              </div>

              <div className="fighten-result-score">
                +
                {
                  turnResult
                    .earnedScore
                }
                点
              </div>

              {turnResult.rank === 10 ? (
                <div className="fighten-fighten-effect">
                  Fighten!!
                </div>
              ) : null}
            </>
          ) : (
            <div className="fighten-result-miss">
              ランキング外！
            </div>
          )}

          <div className="fighten-live-ranking">

            <div className="fighten-section-title">

              <strong>
                現在のランキング
              </strong>

              <span>
                {
                  Object.keys(
                    revealedRanks,
                  ).length
                }
                /10 公開
              </span>

            </div>

            <div className="fighten-live-ranking-list">

              {Array.from(
                { length: 10 },
                (_, index) => {
                  const rank =
                    index + 1;

                  const revealed =
                    revealedRanks[
                      rank
                    ];

                  return (
                    <div
                      key={
                        `result-ranking-${rank}`
                      }
                      className={[
                        'fighten-live-ranking-row',

                        revealed
                          ? 'opened'
                          : '',

                        turnResult?.rank ===
                        rank
                          ? 'just-opened'
                          : '',

                        rank === 10
                          ? 'tenth'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >

                      <span>
                        {rank}位
                      </span>

                      <strong>
                        {revealed ||
                          '？？？'}
                      </strong>

                      <em>
                        {rank === 10
                          ? '15点'
                          : `${rank}点`}
                      </em>

                    </div>
                  );
                },
              )}

            </div>

          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={
              continueAfterTurn
            }
          >
            {turnResult
              ?.allRanksOpened
              ? 'ラウンド結果へ'
              : '次へ'}
          </button>

        </section>
      </div>
    );
  }

  if (screen === 'handoff') {
    return (
      <div className="game-stack fighten-game">
        <section className="screen-card fighten-card fighten-handoff-card">

          <p className="eyebrow">
            NEXT PLAYER
          </p>

          <h2>
            次のプレイヤー
          </h2>

          <p>
            <strong>
              {
                playerStats[
                  currentPlayerIndex
                ]?.name
              }
              さん
            </strong>
            に端末を渡してください。
          </p>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={
              startNextTurn
            }
          >
            準備できた
          </button>

        </section>
      </div>
    );
  }

  if (
    screen ===
    'roundResult'
  ) {
    return (
      <div className="game-stack fighten-game">
        <section className="screen-card fighten-card">

          <p className="eyebrow">
            ROUND RESULT
          </p>

          <h2>
            第
            {currentRoundIndex + 1}
            ラウンド結果
          </h2>

          <div className="fighten-topic-box small">

            <span>
              お題
            </span>

            <strong>
              {
                currentQuestion.title
              }
            </strong>

          </div>

          <div className="fighten-completed-ranking">

            {currentQuestion.answerTop10.map(
              (
                answer,
                index,
              ) => {
                const rank =
                  index + 1;

                return (
                  <div
                    key={
                      `${rank}-${answer}`
                    }
                    className={
                      rank === 10
                        ? 'tenth'
                        : ''
                    }
                  >

                    <span>
                      {rank}位
                    </span>

                    <strong>
                      {answer}
                    </strong>

                    <em>
                      {rank === 10
                        ? '15点'
                        : `${rank}点`}
                    </em>

                  </div>
                );
              },
            )}

          </div>

          <div className="fighten-round-result-list">

            {playerStats.map(
              (
                player,
                index,
              ) => (
                <div
                  key={
                    player.id
                  }
                  className="fighten-round-result-row"
                >

                  <span>
                    {
                      player.name
                    }
                  </span>

                  <div>
                    <small>
                      今回
                    </small>

                    <strong>
                      +
                      {
                        roundScores[
                          index
                        ]
                      }
                      点
                    </strong>
                  </div>

                  <div>
                    <small>
                      合計
                    </small>

                    <strong>
                      {
                        player.totalScore
                      }
                      点
                    </strong>
                  </div>

                </div>
              ),
            )}

          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={
              nextRound
            }
          >
            {currentRoundIndex >=
            roundCount - 1
              ? '最終結果へ'
              : '次のラウンドへ'}
          </button>

        </section>
      </div>
    );
  }

  if (screen === 'final') {
    const sortedPlayers =
      [...playerStats].sort(
        (a, b) => {
          if (
            b.totalScore !==
            a.totalScore
          ) {
            return (
              b.totalScore -
              a.totalScore
            );
          }

          if (
            b.tenthHits !==
            a.tenthHits
          ) {
            return (
              b.tenthHits -
              a.tenthHits
            );
          }

          if (
            b.totalHits !==
            a.totalHits
          ) {
            return (
              b.totalHits -
              a.totalHits
            );
          }

          return 0;
        },
      );

    const winners =
      getFinalWinners(
        playerStats,
      );

    return (
      <div className="game-stack fighten-game">
        <section className="screen-card fighten-card fighten-final-card game-result-screen">

          <p className="eyebrow">
            FINAL RESULT
          </p>

          <h2>
            最終結果
          </h2>

          <div className="fighten-winner-box">

            <span>
              {winners.length > 1
                ? '同時優勝'
                : '優勝'}
            </span>

            <strong>
              {winners
                .map(
                  (player) =>
                    player.name,
                )
                .join('・')}
            </strong>

          </div>

          <div className="fighten-final-ranking">

            {sortedPlayers.map(
              (
                player,
                index,
              ) => (
                <div
                  key={
                    player.id
                  }
                  className={[
                    'fighten-final-row',

                    winners.some(
                      (winner) =>
                        winner.id ===
                        player.id,
                    )
                      ? 'winner'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >

                  <em>
                    {index + 1}
                    位
                  </em>

                  <span>
                    {
                      player.name
                    }
                  </span>

                  <strong>
                    {
                      player.totalScore
                    }
                    点
                  </strong>

                  <small>
                    10位的中
                    {
                      player.tenthHits
                    }
                    回 /
                    TOP10的中
                    {
                      player.totalHits
                    }
                    回
                  </small>

                </div>
              ),
            )}

          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={
              restartGame
            }
          >
            もう一度遊ぶ
          </button>

        </section>
      </div>
    );
  }

  return null;
}

export default FightenGame;

import { useEffect, useMemo, useState } from 'react';
import './ColorDetoxGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import {
  buildDefaultNames,
  normalizeNames,
  parseWholeNumber,
} from '../../utils/normalize';

const allColors = [
  { id: 'red', name: 'あか', color: '#ef4444' },
  { id: 'blue', name: 'あお', color: '#3b82f6' },
  { id: 'yellow', name: 'きいろ', color: '#facc15' },
  { id: 'green', name: 'みどり', color: '#22c55e' },
  { id: 'white', name: 'しろ', color: '#f8fafc' },
  { id: 'cyan', name: 'シアン', color: '#06b6d4' },
  { id: 'purple', name: 'むらさき', color: '#a855f7' },
  { id: 'orange', name: 'オレンジ', color: '#f97316' },
  { id: 'pink', name: 'ピンク', color: '#ec4899' },
];

function buildIncomingNames(appPlayers = [], playerCount) {
  const parsedCount = Number(playerCount);
  const fallbackCount = appPlayers.length || 2;
  const count = Math.min(8, Math.max(2, Number.isInteger(parsedCount) ? parsedCount : fallbackCount));

  return Array.from({ length: count }, (_, index) => {
    const name = appPlayers[index]?.name?.trim();
    return name || `プレイヤー${index + 1}`;
  });
}

function shuffle(array) {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function pickRandom(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function createQuestion(colors) {
  const wordColor = pickRandom(colors);
  const textColor = pickRandom(colors);
  const instruction = Math.random() < 0.5 ? '文字' : '色';

  return {
    wordColor,
    textColor,
    instruction,
    answer: instruction === '文字' ? wordColor.name : textColor.name,
  };
}

function validateSettings(playerCountText, colorCountText) {
  const playerCount = parseWholeNumber(playerCountText);
  const colorCount = parseWholeNumber(colorCountText);

  if (playerCount === null) {
    return {
      ok: false,
      message: 'プレイヤー人数を入力してください。',
    };
  }

  if (playerCount < 2 || playerCount > 8) {
    return {
      ok: false,
      message: 'プレイヤー人数は2人以上8人以下で入力してください。',
    };
  }

  if (colorCount === null) {
    return {
      ok: false,
      message: '配色数を入力してください。',
    };
  }

  if (colorCount < 3 || colorCount > 9) {
    return {
      ok: false,
      message: '配色数は3色以上9色以下で入力してください。',
    };
  }

  return {
    ok: true,
    playerCount,
    colorCount,
    message: '',
  };
}

function buildPlayers(playerNames) {
  return playerNames.map((name, index) => ({
    id: index + 1,
    name,
    score: 0,
  }));
}

function getTopPlayers(players) {
  if (players.length === 0) return [];

  const topScore = Math.max(...players.map((player) => player.score));
  return players.filter((player) => player.score === topScore);
}

function freshGameState(playerNames, colorCount) {
  const colors = shuffle(allColors).slice(0, colorCount);

  return {
    phase: 'ready',
    players: buildPlayers(playerNames),
    colors,
    colorCount,
    question: null,
    round: 1,
    winner: null,
    winners: [],
  };
}

function StatCard({ label, value, note }) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {note ? <span className="stat-note">{note}</span> : null}
    </div>
  );
}

function getQuestionColorStyle(question) {
  if (!question) return {};

  return {
    color: question.textColor.color,
    textShadow:
      question.textColor.id === 'white'
        ? '0 0 1px #111827, 0 0 8px rgba(15, 23, 42, 0.85)'
        : 'none',
  };
}

export function ColorDetoxGame({ players: appPlayers = [], playerCount }) {
  const incomingNames = useMemo(
    () => buildIncomingNames(appPlayers, playerCount),
    [appPlayers, playerCount]
  );

  const [setupPlayerCount, setSetupPlayerCount] = useState(String(incomingNames.length));
  const [setupColorCount, setSetupColorCount] = useState('5');
  const [setupPlayerNames, setSetupPlayerNames] = useState(incomingNames);
  const [setupError, setSetupError] = useState('');
  const [isScoreOpen, setIsScoreOpen] = useState(true);
  const [isColorOpen, setIsColorOpen] = useState(false);

  const [game, setGame] = useState({
    phase: 'setup',
    players: [],
    colors: [],
    colorCount: 5,
    question: null,
    round: 1,
    winner: null,
    winners: [],
  });

  const maxScore = 7;

  const answerHint = useMemo(() => {
    if (!game.question) return '';
    return game.question.answer;
  }, [game.question]);

  useEffect(() => {
    if (game.phase !== 'setup') return;

    setSetupPlayerNames(incomingNames);
  }, [incomingNames, game.phase]);

  const updateColorCount = (value) => {
    setSetupColorCount(value);
    setSetupError('');
  };

  const startGame = () => {
    const validation = validateSettings(
      String(setupPlayerNames.length),
      setupColorCount
    );

    if (!validation.ok) {
      setSetupError(validation.message);
      return;
    }

    const playerNames = normalizeNames(
      setupPlayerNames,
      validation.playerCount
    );

    setSetupError('');
    setGame(freshGameState(playerNames, validation.colorCount));
  };

  const startQuestion = () => {
    setGame((prev) => {
      if (prev.phase !== 'ready') return prev;

      return {
        ...prev,
        phase: 'playing',
        question: createQuestion(prev.colors),
        round: 1,
      };
    });
  };

  const goToSetup = () => {
    setSetupError('');

    setGame((prev) => ({
      ...prev,
      phase: 'setup',
    }));
  };

  const nextQuestion = () => {
    setGame((prev) => {
      if (
        prev.phase !== 'playing' ||
        prev.winner ||
        prev.winners.length > 0
      ) {
        return prev;
      }

      return {
        ...prev,
        question: createQuestion(prev.colors),
        round: prev.round + 1,
      };
    });
  };

  const addScore = (playerId) => {
    setGame((prev) => {
      if (
        prev.phase !== 'playing' ||
        prev.winner ||
        prev.winners.length > 0
      ) {
        return prev;
      }

      const updatedPlayers = prev.players.map((player) => {
        if (player.id !== playerId) return player;

        return {
          ...player,
          score: player.score + 1,
        };
      });

      const winner =
        updatedPlayers.find(
          (player) => player.score >= maxScore
        ) ?? null;

      return {
        ...prev,
        players: updatedPlayers,
        winner,
        winners: winner ? [winner] : [],
        phase: winner ? 'result' : prev.phase,
      };
    });
  };

  const subtractScore = (playerId) => {
    setGame((prev) => {
      if (
        prev.phase !== 'playing' ||
        prev.winner ||
        prev.winners.length > 0
      ) {
        return prev;
      }

      return {
        ...prev,
        players: prev.players.map((player) => {
          if (player.id !== playerId) return player;

          return {
            ...player,
            score: Math.max(0, player.score - 1),
          };
        }),
      };
    });
  };

  const finishGame = () => {
    setGame((prev) => {
      if (prev.players.length === 0) return prev;

      const winners = getTopPlayers(prev.players);
      const winner =
        winners.length === 1 ? winners[0] : null;

      return {
        ...prev,
        winner,
        winners,
        phase: 'result',
      };
    });
  };

  const restartGame = () => {
    const validation = validateSettings(
      String(setupPlayerNames.length),
      setupColorCount
    );

    if (!validation.ok) {
      setSetupError(validation.message);

      setGame((prev) => ({
        ...prev,
        phase: 'setup',
      }));

      return;
    }

    const playerNames = normalizeNames(
      setupPlayerNames,
      validation.playerCount
    );

    setSetupError('');
    setGame(freshGameState(playerNames, validation.colorCount));
  };

  useGameSession({
    isSetup: game.phase === 'setup',
    isResult: game.phase === 'result',
    onEnd: finishGame,
    onReplaySame: restartGame,
    onReplaySettings: goToSetup,
  });

  if (game.phase === 'setup') {
    return (
      <GameSetup
        title="ゲーム設定"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={2}
        maxPlayers={8}
        errorMessage={setupError}
        onStart={startGame}
        startLabel="ゲーム開始"
      >
        <label>
          <span>配色数</span>

          <input
            type="text"
            inputMode="numeric"
            value={setupColorCount}
            onChange={(event) =>
              updateColorCount(event.target.value)
            }
            placeholder="3〜9"
          />
        </label>
      </GameSetup>
    );
  }

  return (
    <div className="game-stack color-detox-game">
      <div className="stats-grid color-detox-stats-grid">
        <StatCard label="ラウンド" value={game.round} />
        <StatCard label="配色数" value={`${game.colorCount}色`} />
        <StatCard label="勝利点" value={`${maxScore}点`} />
      </div>

      {game.phase === 'result' ? (
        <div className="screen-card result-card game-result-screen">
          <p className="eyebrow">RESULT</p>

          <h3>
            {game.winner
              ? `勝者：${game.winner.name}`
              : `同率トップ：${game.winners
                  .map((player) => player.name)
                  .join('・')}`}
          </h3>

          <p>
            {game.winner
              ? `${maxScore}点に到達しました。`
              : '途中集計の結果、複数人が同率トップです。'}
          </p>

          <div className="button-row">
            <button
              type="button"
              className="primary-btn"
              onClick={restartGame}
            >
              もう一度遊ぶ
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={goToSetup}
            >
              設定画面へ戻る
            </button>
          </div>
        </div>
      ) : (
        <div className="screen-card color-question-card">
          <p className="eyebrow">QUESTION</p>

          {game.phase === 'ready' ? (
            <div className="color-start-panel">
              <p>
                ゲームを開始してよい場合は
                タップしてください。
              </p>

              <button
                type="button"
                className="primary-btn large-btn color-start-btn"
                onClick={startQuestion}
              >
                ゲーム開始
              </button>
            </div>
          ) : (
            <>
              <div className="color-question-display">
                <strong
                  className="color-word"
                  style={getQuestionColorStyle(game.question)}
                >
                  {game.question?.wordColor.name}
                </strong>

                <span
                  className="color-instruction"
                  style={getQuestionColorStyle(game.question)}
                >
                  {game.question?.instruction}
                </span>
              </div>

              <p className="color-answer-note">
                一番早く答えた人に点数を入れてください。
              </p>

              <details className="answer-details">
                <summary>答えを確認する</summary>
                <p>正解：{answerHint}</p>
              </details>

              <button
                type="button"
                className="primary-btn large-btn"
                onClick={nextQuestion}
              >
                次のお題
              </button>
            </>
          )}
        </div>
      )}

      <div className="screen-card swasant-fold-card">
        <summary
          onClick={() => setIsScoreOpen((prev) => !prev)}
        >
          得点 {isScoreOpen ? '−' : '＋'}
        </summary>

        {isScoreOpen ? (
          <div className="score-card-grid">
            {game.players.map((player) => (
              <div
                key={player.id}
                className="score-player-card"
              >
                <strong>{player.name}</strong>

                <span>{player.score}点</span>

                <div className="score-buttons">
                  <button
                    type="button"
                    className="secondary-btn score-btn"
                    onClick={() =>
                      subtractScore(player.id)
                    }
                    disabled={game.phase !== 'playing'}
                  >
                    −
                  </button>

                  <button
                    type="button"
                    className="primary-btn score-btn"
                    onClick={() => addScore(player.id)}
                    disabled={game.phase !== 'playing'}
                  >
                    ＋
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="screen-card swasant-fold-card">
        <summary
          onClick={() => setIsColorOpen((prev) => !prev)}
        >
          使用中の色 {isColorOpen ? '−' : '＋'}
        </summary>

        {isColorOpen ? (
          <div className="color-palette-list">
            {game.colors.map((color) => (
              <div
                key={color.id}
                className="color-palette-item"
              >
                <span
                  className="color-swatch"
                  style={{
                    background: color.color,
                    borderColor:
                      color.id === 'white'
                        ? 'rgba(15, 23, 42, 0.35)'
                        : 'transparent',
                  }}
                />

                <span>{color.name}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="button-row">
        <button
          type="button"
          className="primary-btn"
          onClick={finishGame}
          disabled={game.phase === 'result'}
        >
          集計
        </button>
      </div>
    </div>
  );
}

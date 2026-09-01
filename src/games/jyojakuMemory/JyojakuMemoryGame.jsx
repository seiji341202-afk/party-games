import { useEffect, useMemo, useState } from 'react';
import './JyojakuMemoryGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import { normalizeNames, parseWholeNumber } from '../../utils/normalize';
import { jyojakuMemoryQuestions } from './jyojakuMemoryQuestions';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 6;
const PAIR_COUNT = 27;
const MAX_BONUS_CHALLENGES = 2;

const difficultyOptions = [
  { value: 'easy', label: '易' },
  { value: 'normal', label: '凡' },
  { value: 'hard', label: '難' },
];

const boardLayoutOptions = [
  { value: 'grid', label: '6×9' },
  { value: 'scatter', label: 'ランダム霧散' },
];

function buildIncomingNames(appPlayers = [], playerCount) {
  const parsedCount = Number(playerCount);
  const fallbackCount = appPlayers.length || 3;

  const count = Math.min(
    MAX_PLAYERS,
    Math.max(
      MIN_PLAYERS,
      Number.isInteger(parsedCount) ? parsedCount : fallbackCount,
    ),
  );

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

function validateSettings(playerCountText, difficulty) {
  const playerCount = parseWholeNumber(playerCountText);

  if (playerCount === null) {
    return {
      ok: false,
      message: 'プレイヤー人数を入力してください。',
    };
  }

  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    return {
      ok: false,
      message: `プレイヤー人数は${MIN_PLAYERS}人以上${MAX_PLAYERS}人以下で入力してください。`,
    };
  }

  const pool = jyojakuMemoryQuestions[difficulty] || [];

  if (pool.length < PAIR_COUNT) {
    return {
      ok: false,
      message: 'この難易度の問題数が足りません。27組以上必要です。',
    };
  }

  return {
    ok: true,
    playerCount,
    message: '',
  };
}

function buildPlayers(playerNames) {
  return playerNames.map((name, index) => ({
    id: index + 1,
    name,
    score: 0,
    acquiredPairs: 0,
  }));
}

function createScatterStyle(index) {
  const columns = 9;
  const col = index % columns;
  const row = Math.floor(index / columns);

  const rowOffset = row % 2 === 1 ? 4.2 : 0;

  const jitterX = Math.random() * 5.2 - 2.6;
  const jitterY = Math.random() * 5.4 - 2.7;

  const left = Math.min(88, Math.max(1, rowOffset + col * 9.5 + jitterX));
  const top = Math.min(86, Math.max(1, row * 14.2 + jitterY));

  const rotate = Math.random() * 24 - 12;

  return {
    left: `${left}%`,
    top: `${top}%`,
    rotate: `${rotate}deg`,
  };
}

function buildCards(difficulty) {
  const pool = jyojakuMemoryQuestions[difficulty] || [];
  const selectedPairs = shuffle(pool).slice(0, PAIR_COUNT);

  const cards = selectedPairs.flatMap((pair) =>
    pair.questions.slice(0, 2).map((question, questionIndex) => ({
      id: `${pair.id}-${questionIndex}-${Math.random().toString(36).slice(2, 8)}`,
      pairId: pair.id,
      genre: pair.genre,
      answer: pair.answer,
      question,
      isFaceUp: false,
      isRemoved: false,
    })),
  );

  return shuffle(cards).map((card, index) => ({
    ...card,
    scatterStyle: createScatterStyle(index),
  }));
}

function getNextPlayerIndex(players, currentIndex) {
  return (currentIndex + 1) % players.length;
}

function getRemainingCards(cards) {
  return cards.filter((card) => !card.isRemoved);
}

function getFinalWinners(players) {
  const maxScore = Math.max(...players.map((player) => player.score));
  return players.filter((player) => player.score === maxScore);
}

function getDifficultyLabel(value) {
  return difficultyOptions.find((item) => item.value === value)?.label || value;
}

function getBoardLayoutLabel(value) {
  return boardLayoutOptions.find((item) => item.value === value)?.label || value;
}

function getScatterStyle(card) {
  if (!card?.scatterStyle) return undefined;

  return {
    left: card.scatterStyle.left,
    top: card.scatterStyle.top,
    transform: `rotate(${card.scatterStyle.rotate})`,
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

function QuestionModal({
  card,
  onReveal,
  onCancel,
}) {
  if (!card) return null;

  return (
    <div className="jyojaku-result-modal">
      <div className="jyojaku-result-window">
        <p className="eyebrow">QUESTION</p>
        <h3>このカードをめくりますか？</h3>

        <div className="jyojaku-question-box">
          <strong>{card.question}</strong>
        </div>

        <div className="button-row">
          <button
            type="button"
            className="primary-btn"
            onClick={onReveal}
          >
            めくる
          </button>

          <button
            type="button"
            className="secondary-btn"
            onClick={onCancel}
          >
            やめる
          </button>
        </div>
      </div>
    </div>
  );
}

function AnswerCard({ card }) {
  if (!card) return null;

  return (
    <div className="jyojaku-answer-card">
      <strong>{card.answer}</strong>
      <small>{card.question}</small>
    </div>
  );
}

export function JyojakuMemoryGame({
  players: appPlayers = [],
  playerCount,
}) {
  const incomingNames = useMemo(
    () => buildIncomingNames(appPlayers, playerCount),
    [appPlayers, playerCount],
  );

  const [setupPlayerNames, setSetupPlayerNames] = useState(incomingNames);
  const [setupDifficulty, setSetupDifficulty] = useState('normal');
  const [setupBoardLayout, setSetupBoardLayout] = useState('grid');
  const [setupError, setSetupError] = useState('');

  const [game, setGame] = useState({
    phase: 'setup',
    difficulty: 'normal',
    boardLayout: 'grid',
    players: [],
    cards: [],
    currentPlayerIndex: 0,
    turn: 1,
    flippedIndexes: [],
    selectedCardIndex: null,
    resultMessage: '',
    resultDetails: [],
    bonusUsed: 0,
    finalWinners: [],
  });

  const currentPlayer = game.players[game.currentPlayerIndex] ?? null;
  const remainingCards = useMemo(() => getRemainingCards(game.cards), [game.cards]);

  const selectedCard =
    game.selectedCardIndex !== null
      ? game.cards[game.selectedCardIndex]
      : null;

  const isBoardLocked = game.phase !== 'selectCard';

  useEffect(() => {
    if (game.phase !== 'setup') return;
    setSetupPlayerNames(incomingNames);
  }, [incomingNames, game.phase]);

  function startGame() {
    const validation = validateSettings(
      String(setupPlayerNames.length),
      setupDifficulty,
    );

    if (!validation.ok) {
      setSetupError(validation.message);
      return;
    }

    const names = normalizeNames(setupPlayerNames, validation.playerCount);

    setSetupError('');
    setGame({
      phase: 'selectCard',
      difficulty: setupDifficulty,
      boardLayout: setupBoardLayout,
      players: buildPlayers(names),
      cards: buildCards(setupDifficulty),
      currentPlayerIndex: 0,
      turn: 1,
      flippedIndexes: [],
      selectedCardIndex: null,
      resultMessage: '',
      resultDetails: [],
      bonusUsed: 0,
      finalWinners: [],
    });
  }

  function restartGame() {
    startGame();
  }

  function goToSetup() {
    setSetupError('');
    setGame((prev) => ({
      ...prev,
      phase: 'setup',
      flippedIndexes: [],
      selectedCardIndex: null,
      resultMessage: '',
      resultDetails: [],
      finalWinners: [],
    }));
  }

  function endGameEarly() {
    setGame((prev) => ({
      ...prev,
      finalWinners: getFinalWinners(prev.players),
      phase: 'finalResult',
    }));
  }

  useGameSession({
    isSetup: game.phase === 'setup',
    isResult: game.phase === 'finalResult',
    onEnd: endGameEarly,
    onReplaySame: restartGame,
    onReplaySettings: goToSetup,
  });

  function selectCard(index) {
    if (isBoardLocked) return;

    const card = game.cards[index];

    if (!card || card.isRemoved || card.isFaceUp) return;

    setGame((prev) => ({
      ...prev,
      selectedCardIndex: index,
      phase: 'question',
    }));
  }

  function cancelCard() {
    setGame((prev) => ({
      ...prev,
      selectedCardIndex: null,
      phase: 'selectCard',
    }));
  }

  function revealSelectedCard() {
    setGame((prev) => {
      const targetIndex = prev.selectedCardIndex;

      if (targetIndex === null) return prev;

      const targetCard = prev.cards[targetIndex];

      if (!targetCard || targetCard.isRemoved || targetCard.isFaceUp) {
        return {
          ...prev,
          selectedCardIndex: null,
          phase: 'selectCard',
        };
      }

      const nextCards = prev.cards.map((card, index) =>
        index === targetIndex
          ? {
              ...card,
              isFaceUp: true,
            }
          : card,
      );

      const nextFlippedIndexes = [...prev.flippedIndexes, targetIndex];

      if (nextFlippedIndexes.length < 2) {
        return {
          ...prev,
          cards: nextCards,
          flippedIndexes: nextFlippedIndexes,
          selectedCardIndex: null,
          phase: 'selectCard',
        };
      }

      const [firstIndex, secondIndex] = nextFlippedIndexes;
      const firstCard = nextCards[firstIndex];
      const secondCard = nextCards[secondIndex];
      const isMatch = firstCard.answer === secondCard.answer;

      if (isMatch) {
        const removedCards = nextCards.map((card, index) =>
          index === firstIndex || index === secondIndex
            ? {
                ...card,
                isRemoved: true,
                isFaceUp: true,
              }
            : card,
        );

        const nextPlayers = prev.players.map((player, index) =>
          index === prev.currentPlayerIndex
            ? {
                ...player,
                score: player.score + 1,
                acquiredPairs: player.acquiredPairs + 1,
              }
            : player,
        );

        const hasNoCards = getRemainingCards(removedCards).length <= 0;

        if (hasNoCards) {
          return {
            ...prev,
            cards: removedCards,
            players: nextPlayers,
            flippedIndexes: nextFlippedIndexes,
            selectedCardIndex: null,
            resultMessage: `${prev.players[prev.currentPlayerIndex].name}さんがペアを獲得しました！`,
            resultDetails: [
              `答え：${firstCard.answer}`,
              '+1点',
              'すべてのカードが獲得されました。',
            ],
            finalWinners: getFinalWinners(nextPlayers),
            phase: 'finalResult',
          };
        }

        const canContinue = prev.bonusUsed < MAX_BONUS_CHALLENGES;

        return {
          ...prev,
          cards: removedCards,
          players: nextPlayers,
          flippedIndexes: nextFlippedIndexes,
          selectedCardIndex: null,
          resultMessage: `${prev.players[prev.currentPlayerIndex].name}さんがペアを獲得しました！`,
          resultDetails: [
            `答え：${firstCard.answer}`,
            '+1点',
            canContinue
              ? `追加チャレンジできます（残り${MAX_BONUS_CHALLENGES - prev.bonusUsed}回）`
              : '追加チャレンジ上限に達しました。',
          ],
          phase: 'result',
        };
      }

      return {
        ...prev,
        cards: nextCards,
        flippedIndexes: nextFlippedIndexes,
        selectedCardIndex: null,
        resultMessage: '答えが違いました。',
        resultDetails: [
          `1枚目：${firstCard.answer}`,
          `2枚目：${secondCard.answer}`,
          '確認したら次の人へ進んでください。',
        ],
        phase: 'result',
      };
    });
  }

  function nextAction() {
    setGame((prev) => {
      const flippedCards = prev.flippedIndexes.map((index) => prev.cards[index]);
      const isSuccess =
        flippedCards.length === 2 &&
        flippedCards[0]?.answer === flippedCards[1]?.answer;

      if (isSuccess && prev.bonusUsed < MAX_BONUS_CHALLENGES) {
        return {
          ...prev,
          flippedIndexes: [],
          selectedCardIndex: null,
          resultMessage: '',
          resultDetails: [],
          bonusUsed: prev.bonusUsed + 1,
          phase: 'selectCard',
        };
      }

      const nextCards = prev.cards.map((card, index) =>
        prev.flippedIndexes.includes(index) && !card.isRemoved
          ? {
              ...card,
              isFaceUp: false,
            }
          : card,
      );

      const nextPlayerIndex = getNextPlayerIndex(prev.players, prev.currentPlayerIndex);

      return {
        ...prev,
        cards: nextCards,
        currentPlayerIndex: nextPlayerIndex,
        turn: prev.turn + 1,
        flippedIndexes: [],
        selectedCardIndex: null,
        resultMessage: '',
        resultDetails: [],
        bonusUsed: 0,
        phase: 'selectCard',
      };
    });
  }

  function getInstructionText() {
    if (game.flippedIndexes.length === 0) {
      return '1枚目のカードを選んでください';
    }

    if (game.flippedIndexes.length === 1) {
      return '同じ答えだと思う2枚目を選んでください';
    }

    return '結果を確認してください';
  }

  if (game.phase === 'setup') {
    return (
      <GameSetup
        title="情弱衰弱"
        eyebrow="JYOJAKU MEMORY"
        description="問題文を読んでからめくる、クイズ神経衰弱ゲームです。"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={MIN_PLAYERS}
        maxPlayers={MAX_PLAYERS}
        errorMessage={setupError}
        onStart={startGame}
        startLabel="ゲーム開始"
      >
        <label>
          <span>難易度</span>
          <select
            className="jyojaku-select"
            value={setupDifficulty}
            onChange={(event) => {
              setSetupDifficulty(event.target.value);
              setSetupError('');
            }}
          >
            {difficultyOptions.map((difficulty) => (
              <option key={difficulty.value} value={difficulty.value}>
                {difficulty.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>盤面</span>
          <select
            className="jyojaku-select"
            value={setupBoardLayout}
            onChange={(event) => setSetupBoardLayout(event.target.value)}
          >
            {boardLayoutOptions.map((layout) => (
              <option key={layout.value} value={layout.value}>
                {layout.label}
              </option>
            ))}
          </select>
        </label>
      </GameSetup>
    );
  }

  if (game.phase === 'finalResult') {
    return (
      <div className="game-stack jyojaku-memory-game">
        <div className="screen-card result-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>

          <h3>
            {game.finalWinners.length === 1
              ? `勝者：${game.finalWinners[0].name}`
              : `同率勝利：${game.finalWinners.map((player) => player.name).join('・')}`}
          </h3>

          <div className="jyojaku-player-grid">
            {game.players.map((player) => (
              <div key={player.id} className="jyojaku-player-card">
                <strong>{player.name}</strong>
                <span>{player.score}点</span>
                <span>獲得 {player.acquiredPairs}組</span>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button type="button" className="primary-btn" onClick={restartGame}>
              もう一度遊ぶ
            </button>

            <button type="button" className="secondary-btn" onClick={goToSetup}>
              設定画面へ戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="game-stack jyojaku-memory-game compact-board-mode">
      <div className="screen-card jyojaku-compact-player-panel">
        <h3>プレイヤー状況</h3>

        <div className="jyojaku-player-grid">
          {game.players.map((player, index) => (
            <div
              key={player.id}
              className={`jyojaku-player-card ${index === game.currentPlayerIndex ? 'current' : ''}`}
            >
              <strong>{player.name}</strong>
              <span>{player.score}点 / {player.acquiredPairs}組</span>
            </div>
          ))}
        </div>
      </div>

      <div className="screen-card jyojaku-board-wrap">
        <p className="eyebrow">BOARD</p>
        <h3>{getInstructionText()}</h3>

        <div
          className={[
            'jyojaku-board',
            game.boardLayout === 'scatter' ? 'scatter' : 'quiz-grid',
          ].join(' ')}
        >
          {game.cards.map((card, index) => {
            if (card.isRemoved) {
              return (
                <div
                  key={card.id}
                  className="jyojaku-board-empty"
                  style={
                    game.boardLayout === 'scatter'
                      ? getScatterStyle(card)
                      : undefined
                  }
                />
              );
            }

            return (
              <button
                type="button"
                key={card.id}
                className={[
                  'jyojaku-board-card',
                  card.isFaceUp ? 'flipped' : '',
                ].join(' ')}
                style={
                  game.boardLayout === 'scatter'
                    ? getScatterStyle(card)
                    : undefined
                }
                onClick={() => selectCard(index)}
                disabled={isBoardLocked || card.isFaceUp}
                aria-label={`${index + 1}番のカード`}
              >
                {card.isFaceUp ? (
                  <span className="jyojaku-card-answer">
                    {card.answer}
                  </span>
                ) : (
                  '?'
                )}
              </button>
            );
          })}
        </div>

        {game.phase === 'question' ? (
          <QuestionModal
            card={selectedCard}
            onReveal={revealSelectedCard}
            onCancel={cancelCard}
          />
        ) : null}

        {game.phase === 'result' && game.resultMessage ? (
          <div className="jyojaku-result-modal">
            <div className="jyojaku-result-window">
              <p className="eyebrow">RESULT</p>
              <h3>{game.resultMessage}</h3>

              <div className="jyojaku-result-card-wrap">
                {game.flippedIndexes.map((index) => (
                  <AnswerCard
                    key={game.cards[index].id}
                    card={game.cards[index]}
                  />
                ))}
              </div>

              <div className="jyojaku-result-list">
                {game.resultDetails.map((detail, index) => (
                  <div key={`detail-${index}`} className="jyojaku-result-item">
                    {detail}
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="primary-btn large-btn"
                onClick={nextAction}
              >
                次へ
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default JyojakuMemoryGame;

import { useEffect, useMemo, useState } from 'react';
import './AlterLineGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

const suits = ['♥', '♦', '♠', '♣'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const boardSize = 9;
const winScore = 30;
const soloTimeLimit = 60;
const soloCenterCardCount = 4;
const soloHistoryKey = 'alter-line-solo-history';

const linePatterns = [
  { id: 'row-1', label: '横1列目', cells: [0, 1, 2] },
  { id: 'row-2', label: '横2列目', cells: [3, 4, 5] },
  { id: 'row-3', label: '横3列目', cells: [6, 7, 8] },
  { id: 'col-1', label: '縦1列目', cells: [0, 3, 6] },
  { id: 'col-2', label: '縦2列目', cells: [1, 4, 7] },
  { id: 'col-3', label: '縦3列目', cells: [2, 5, 8] },
  { id: 'diag-1', label: '斜め', cells: [0, 4, 8] },
  { id: 'diag-2', label: '斜め', cells: [2, 4, 6] },
];

function getIncomingNames(appPlayers = []) {
  return [
    appPlayers[0]?.name?.trim() || 'PLAYER 1',
    appPlayers[1]?.name?.trim() || 'PLAYER 2',
  ];
}

function readSoloHistory() {
  try {
    const raw = window.localStorage.getItem(soloHistoryKey);
    const parsed = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(parsed)) return [];

    const bestByName = new Map();

    parsed.forEach((item) => {
      if (!item || typeof item.name !== 'string' || !Number.isFinite(item.score)) return;

      const safeName = item.name.trim() || 'PLAYER 1';
      const existing = bestByName.get(safeName);

      if (!existing || item.score > existing.score) {
        bestByName.set(safeName, {
          name: safeName,
          score: item.score,
          createdAt: item.createdAt ?? Date.now(),
        });
      }
    });

    const cleanedHistory = [...bestByName.values()]
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    saveSoloHistory(cleanedHistory);

    return cleanedHistory;
  } catch {
    return [];
  }
}

function saveSoloHistory(history) {
  try {
    window.localStorage.setItem(soloHistoryKey, JSON.stringify(history.slice(0, 3)));
  } catch {
    // localStorage が使えない環境では何もしない
  }
}

function rankToValue(rank) {
  if (rank === 'A') return 1;
  if (rank === 'J') return 11;
  if (rank === 'Q') return 12;
  if (rank === 'K') return 13;
  return Number(rank);
}

function getCardColor(card) {
  return card.suit === '♥' || card.suit === '♦' ? 'red' : 'black';
}

function createDeck() {
  const deck = [];

  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({
        id: `${suit}-${rank}-${Math.random().toString(36).slice(2, 9)}`,
        suit,
        rank,
        value: rankToValue(rank),
      });
    }
  }

  return shuffle(deck);
}

function shuffle(array) {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function drawCards(deck, count) {
  return {
    drawn: deck.slice(0, count),
    rest: deck.slice(count),
  };
}

function createEmptyBoard() {
  return Array.from({ length: boardSize }, () => null);
}

function createEmptyScoredLines() {
  return {};
}

function isBoardFull(board) {
  return board.every(Boolean);
}

function isBoardEmpty(board) {
  return board.every((cell) => !cell);
}

function checkLineRoles(cards) {
  if (cards.some((card) => !card)) return [];

  const values = cards.map((card) => card.value).sort((a, b) => a - b);
  const suitsInLine = cards.map((card) => card.suit);
  const colors = cards.map((card) => getCardColor(card));

  const roles = [];

  const isStraight =
    values[1] === values[0] + 1 &&
    values[2] === values[1] + 1;

  if (isStraight) {
    roles.push({
      id: 'straight',
      name: '連番',
      point: 5,
    });
  }

  const isSameNumber = values[0] === values[1] && values[1] === values[2];

  if (isSameNumber) {
    roles.push({
      id: 'same-number',
      name: '同数字',
      point: 8,
    });
  }

  const isSameSuit =
    suitsInLine[0] === suitsInLine[1] &&
    suitsInLine[1] === suitsInLine[2];

  if (isSameSuit) {
    roles.push({
      id: 'same-suit',
      name: '同スート',
      point: 4,
    });
  }

  const isAlternateColor =
    colors[0] !== colors[1] &&
    colors[1] !== colors[2];

  if (isAlternateColor) {
    const isRedBlackRed =
      colors[0] === 'red' &&
      colors[1] === 'black' &&
      colors[2] === 'red';

    roles.push({
      id: isRedBlackRed ? 'red-black-red' : 'alternate-color',
      name: isRedBlackRed ? '赤黒赤' : '赤黒交互',
      point: isRedBlackRed ? 2 : 3,
    });
  }

  return roles;
}

function scoreBoard(board, scoredLines) {
  const logs = [];
  const nextScoredLines = { ...scoredLines };
  let addScore = 0;
  const highlightLineIds = [];

  for (const line of linePatterns) {
    const cards = line.cells.map((cellIndex) => board[cellIndex]);
    const roles = checkLineRoles(cards);

    for (const role of roles) {
      const scoreKey = `${line.id}-${role.id}`;

      if (nextScoredLines[scoreKey]) continue;

      nextScoredLines[scoreKey] = true;
      addScore += role.point;
      highlightLineIds.push(line.id);

      logs.push(`${line.label}：${role.name} +${role.point}`);
    }
  }

  return {
    addScore,
    logs,
    nextScoredLines,
    highlightLineIds,
  };
}

function getSoloGrade(score) {
  if (score >= 120) return 'オルタゴッド';
  if (score >= 100) return 'オルタエンペラー';
  if (score >= 70) return 'オルタレジェンド';
  if (score >= 50) return 'オルタマスター';
  if (score >= 35) return '収穫名人';
  if (score >= 20) return 'ライン職人';
  return '見習い栽培者';
}

function CardFace({ card, small = false }) {
  if (!card) return null;

  return (
    <div className={`alter-card ${getCardColor(card)} ${small ? 'small' : ''}`}>
      <span className="alter-card-corner top">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </span>

      <div className="alter-card-main">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </div>

      <span className="alter-card-corner bottom">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </span>
    </div>
  );
}

function BoardGrid({
  board,
  isTop = false,
  selectedCell,
  onCellClick,
  highlightLineIds = [],
  disabled = false,
}) {
  const highlightCells = new Set(
    linePatterns
      .filter((line) => highlightLineIds.includes(line.id))
      .flatMap((line) => line.cells)
  );

  return (
    <div className={`alter-board ${isTop ? 'top' : ''}`}>
      {board.map((card, index) => (
        <button
          key={`alter-cell-${index}`}
          type="button"
          className={[
            'alter-cell',
            selectedCell === index ? 'selected' : '',
            highlightCells.has(index) ? 'highlight' : '',
          ].join(' ')}
          onClick={() => onCellClick(index)}
          disabled={disabled}
        >
          {card ? <CardFace card={card} small /> : <span className="alter-empty">＋</span>}
        </button>
      ))}
    </div>
  );
}

function PlayerZone({
  playerName,
  score,
  board,
  isTop = false,
  isActive,
  selectedCell,
  onCellClick,
  highlightLineIds,
}) {
  return (
    <section className={`alter-player-zone ${isTop ? 'top' : ''} ${isActive ? 'active' : ''}`}>
      <div className="alter-player-header">
        <strong>{playerName}</strong>
        <span>{score}点</span>
      </div>

      <BoardGrid
        board={board}
        isTop={isTop}
        selectedCell={selectedCell}
        onCellClick={onCellClick}
        highlightLineIds={highlightLineIds}
      />
    </section>
  );
}

function CenterCards({
  cards,
  selectedCardIndex,
  onSelectCard,
  message,
  isTopChooser = false,
  canSelect = true,
}) {
  return (
    <section className="alter-center-zone">
      <div className={`alter-center-message ${isTopChooser ? 'top-turn' : ''}`}>
        {message}
      </div>

      {cards.length > 0 ? (
        <div className="alter-public-cards">
          {cards.map((card, index) => (
            <button
              key={card.id}
              type="button"
              className={`alter-public-card ${selectedCardIndex === index ? 'selected' : ''}`}
              onClick={() => onSelectCard(index)}
              disabled={!canSelect}
            >
              <CardFace card={card} />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function TurnBanner({ turnNumber, firstPicker, playerNames }) {
  return (
    <div className="alter-turn-banner-overlay">
      <div className="alter-turn-banner">
        <span>TURN {turnNumber}</span>
        <strong>先に選ぶ：{playerNames[firstPicker]}</strong>
      </div>
    </div>
  );
}

function SoloHistoryPanel({ history, isOpen, onToggle }) {
  return (
    <section className="alter-log-box">
      <button
        type="button"
        className="secondary-btn"
        onClick={onToggle}
      >
        過去ランキング {isOpen ? '閉じる' : '開く'}
      </button>

      {isOpen ? (
        <div className="alter-solo-history-list">
          {history.length > 0 ? (
            history.map((item, index) => (
              <p key={`${item.name}-${item.score}-${index}`}>
                {index + 1}位：{item.name} / {item.score}点
              </p>
            ))
          ) : (
            <p>まだ記録はありません。</p>
          )}
        </div>
      ) : null}
    </section>
  );
}

function BoardReview({
  title,
  completedBoards = [],
  currentBoard,
  currentLabel = '作りかけ盤面',
}) {
  const hasCurrentBoard = currentBoard && !isBoardEmpty(currentBoard);
  const hasCompletedBoards = completedBoards.length > 0;

  if (!hasCompletedBoards && !hasCurrentBoard) {
    return (
      <section className="alter-result-board-review">
        <h3>{title}</h3>
        <p>確認できる盤面はありません。</p>
      </section>
    );
  }

  return (
    <section className="alter-result-board-review">
      <h3>{title}</h3>

      {hasCompletedBoards ? (
        <div className="alter-result-board-list">
          {completedBoards.map((board, index) => (
            <div key={`${title}-completed-${index}`} className="alter-result-board-item">
              <p>完成盤面 {index + 1}</p>
              <BoardGrid
                board={board}
                selectedCell={null}
                onCellClick={() => {}}
                highlightLineIds={[]}
                disabled
              />
            </div>
          ))}
        </div>
      ) : (
        <p>完成盤面はありません。</p>
      )}

      {hasCurrentBoard ? (
        <div className="alter-result-board-item">
          <p>{currentLabel}</p>
          <BoardGrid
            board={currentBoard}
            selectedCell={null}
            onCellClick={() => {}}
            highlightLineIds={[]}
            disabled
          />
        </div>
      ) : (
        <p>{currentLabel}はありません。</p>
      )}
    </section>
  );
}

function buildTwoPlayerInitialState(firstPicker = 0) {
  let deck = createDeck();
  const draw = drawCards(deck, 2);

  deck = draw.rest;

  return {
    mode: 'versus',
    phase: 'initial-give',
    turnNumber: 1,
    turnBannerKey: 1,
    deck,
    centerCards: draw.drawn,
    firstPicker,
    currentPlacer: null,
    selectedCenterIndex: null,
    boards: [createEmptyBoard(), createEmptyBoard()],
    completedBoards: [[], []],
    scores: [0, 0],
    scoredLines: [createEmptyScoredLines(), createEmptyScoredLines()],
    resetNotices: ['', ''],
    logs: ['最初のターン：後攻が先攻に渡すカードを選びます。'],
    winner: null,
    highlightLineIds: [[], []],
  };
}

function buildSoloInitialState() {
  let deck = createDeck();
  const draw = drawCards(deck, soloCenterCardCount);

  deck = draw.rest;

  return {
    mode: 'solo',
    phase: 'solo',
    deck,
    centerCards: draw.drawn,
    board: createEmptyBoard(),
    completedBoards: [],
    score: 0,
    boardCount: 1,
    completedBoardCount: 0,
    scoredLines: createEmptyScoredLines(),
    logs: ['60秒スコアアタック開始。4枚から選んで配置します。'],
    selectedCenterIndex: null,
    timeLeft: soloTimeLimit,
    finished: false,
    scoreRecorded: false,
    highlightLineIds: [],
  };
}

export function AlterLineGame({ players: appPlayers = [] }) {
  const incomingNames = useMemo(
    () => getIncomingNames(appPlayers),
    [appPlayers]
  );

  const [playerNames, setPlayerNames] = useState(incomingNames);
  const [setupDone, setSetupDone] = useState(false);

  const soloPlayerName = playerNames[0];

  const [screen, setScreen] = useState('menu');
  const [versusFirstPicker, setVersusFirstPicker] = useState(0);
  const [game, setGame] = useState(null);
  const [showTurnBanner, setShowTurnBanner] = useState(false);
  const [soloHistory, setSoloHistory] = useState(() => readSoloHistory());
  const [isSoloHistoryOpen, setIsSoloHistoryOpen] = useState(false);

  const isVersus = game?.mode === 'versus';
  const isSolo = game?.mode === 'solo';

  function recordSoloScore(name, score) {
    const safeName = name?.trim() || 'PLAYER 1';

    setSoloHistory((prev) => {
      const bestByName = new Map();

      [...prev, { name: safeName, score, createdAt: Date.now() }].forEach((item) => {
        if (!item || typeof item.name !== 'string' || !Number.isFinite(item.score)) return;

        const itemName = item.name.trim() || 'PLAYER 1';
        const existing = bestByName.get(itemName);

        if (!existing || item.score > existing.score) {
          bestByName.set(itemName, {
            name: itemName,
            score: item.score,
            createdAt: item.createdAt ?? Date.now(),
          });
        }
      });

      const nextHistory = [...bestByName.values()]
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

      saveSoloHistory(nextHistory);

      return nextHistory;
    });
  }

  useEffect(() => {
    if (!isSolo || game.finished) return undefined;

    const timer = window.setInterval(() => {
      setGame((prev) => {
        if (!prev || prev.mode !== 'solo' || prev.finished) return prev;

        const nextTime = prev.timeLeft - 1;

        if (nextTime <= 0) {
          if (!prev.scoreRecorded) {
            recordSoloScore(soloPlayerName, prev.score);
          }

          return {
            ...prev,
            timeLeft: 0,
            finished: true,
            scoreRecorded: true,
            selectedCenterIndex: null,
            logs: ['タイムアップ！スコア確定。', ...prev.logs],
          };
        }

        return {
          ...prev,
          timeLeft: nextTime,
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isSolo, game?.finished, soloPlayerName]);

  useEffect(() => {
    if (!isVersus || !game?.turnBannerKey || game.winner !== null) return undefined;

    setShowTurnBanner(true);

    const timer = window.setTimeout(() => {
      setShowTurnBanner(false);
    }, 1100);

    return () => window.clearTimeout(timer);
  }, [isVersus, game?.turnBannerKey, game?.winner]);

  const versusMessage = useMemo(() => {
    if (!isVersus) return '';

    const secondPlayer = game.firstPicker === 0 ? 1 : 0;

    if (game.phase === 'initial-give') {
      return `${playerNames[secondPlayer]}が、${playerNames[game.firstPicker]}に渡すカードを選びます`;
    }

    if (game.phase === 'pick') {
      const selectedText =
        game.selectedCenterIndex === null
          ? 'カードを選んで盤面に配置'
          : 'カード変更OK／盤面に置くと確定';

      return `${playerNames[game.firstPicker]}：${selectedText}`;
    }

    if (game.phase === 'second-place') {
      const secondPlayerName = playerNames[game.currentPlacer];
      return `${secondPlayerName}が残ったカードを配置します`;
    }

    return '';
  }, [game, isVersus, playerNames]);

  function completeSetup() {
    const normalized = playerNames.map((name, index) =>
      name.trim() || `PLAYER ${index + 1}`
    );

    setPlayerNames(normalized);
    setSetupDone(true);
  }

  function startVersus(firstPickerMode) {
    let firstPicker = 0;

    if (firstPickerMode === 'player2') {
      firstPicker = 1;
    }

    if (firstPickerMode === 'random') {
      firstPicker = Math.random() < 0.5 ? 0 : 1;
    }

    setVersusFirstPicker(firstPicker);
    setGame(buildTwoPlayerInitialState(firstPicker));
    setScreen('play');
  }

  function startSolo() {
    setSoloHistory(readSoloHistory());
    setGame(buildSoloInitialState());
    setScreen('play');
  }

  function resetToMenu() {
    setSoloHistory(readSoloHistory());
    setScreen('menu');
    setGame(null);
    setShowTurnBanner(false);
    setSetupDone(false);
  }

  function endGameEarly() {
    setGame((prev) => {
      if (!prev) return prev;
      if (prev.mode === 'solo') return { ...prev, finished: true };
      return { ...prev, winner: prev.scores[1] > prev.scores[0] ? 1 : 0 };
    });
  }

  useGameSession({
    isSetup: screen === 'menu',
    isResult: Boolean(game && (game.finished || game.winner !== null)),
    onEnd: endGameEarly,
    onReplaySame: () => (isSolo ? startSolo() : startVersus(versusFirstPicker)),
    onReplaySettings: resetToMenu,
  });

  function dealNextCenterCards(prev) {
    let nextDeck = [...prev.deck];

    if (nextDeck.length < 2) {
      nextDeck = createDeck();
    }

    const draw = drawCards(nextDeck, 2);

    return {
      centerCards: draw.drawn,
      deck: draw.rest,
    };
  }

  function refillCenterCards(prev, currentCards, needCount = 2) {
    let nextDeck = [...prev.deck];

    if (nextDeck.length < needCount) {
      nextDeck = createDeck();
    }

    const drawCount = Math.max(0, needCount - currentCards.length);
    const draw = drawCards(nextDeck, drawCount);

    return {
      centerCards: [...currentCards, ...draw.drawn],
      deck: draw.rest,
    };
  }

  function resolveBoardAfterPlace(prev, playerIndex, nextBoard) {
    const scoreResult = scoreBoard(nextBoard, prev.scoredLines[playerIndex]);
    let finalBoard = nextBoard;
    let finalScoredLines = scoreResult.nextScoredLines;
    let resetNotice = '';

    const nextCompletedBoards = prev.completedBoards.map((boards) => [...boards]);

    if (isBoardFull(nextBoard)) {
      nextCompletedBoards[playerIndex] = [
        ...nextCompletedBoards[playerIndex],
        nextBoard,
      ];
      finalBoard = createEmptyBoard();
      finalScoredLines = createEmptyScoredLines();
      resetNotice = '収穫完了！盤面リセット';
    }

    const nextScores = [...prev.scores];
    nextScores[playerIndex] += scoreResult.addScore;

    const nextBoards = [...prev.boards];
    nextBoards[playerIndex] = finalBoard;

    const nextScoredLines = [...prev.scoredLines];
    nextScoredLines[playerIndex] = finalScoredLines;

    const nextResetNotices = [...prev.resetNotices];
    nextResetNotices[playerIndex] = resetNotice;

    const newLogs =
      scoreResult.logs.length > 0
        ? scoreResult.logs.map((log) => `${playerNames[playerIndex]}：${log}`)
        : [`${playerNames[playerIndex]}：得点なし`];

    const winner = nextScores[playerIndex] >= winScore ? playerIndex : null;

    return {
      nextScores,
      nextBoards,
      nextCompletedBoards,
      nextScoredLines,
      nextResetNotices,
      newLogs,
      winner,
      highlightLineIds: scoreResult.highlightLineIds,
    };
  }

  function selectVersusCenterCard(cardIndex) {
    if (!isVersus || game.winner !== null) return;
    if (game.phase !== 'initial-give' && game.phase !== 'pick') return;

    setGame((prev) => {
      if (!prev || prev.mode !== 'versus') return prev;
      if (prev.phase !== 'initial-give' && prev.phase !== 'pick') return prev;
      if (!prev.centerCards[cardIndex]) return prev;

      return {
        ...prev,
        selectedCenterIndex: cardIndex,
      };
    });
  }

  function placeVersusCard(boardOwnerIndex, cellIndex) {
    if (!isVersus || game.winner !== null) return;
    if (game.phase !== 'initial-give' && game.phase !== 'pick' && game.phase !== 'second-place') return;

    const expectedPlayerIndex =
      game.phase === 'second-place'
        ? game.currentPlacer
        : game.firstPicker;

    if (boardOwnerIndex !== expectedPlayerIndex) return;
    if (game.boards[boardOwnerIndex][cellIndex]) return;

    setGame((prev) => {
      if (!prev || prev.mode !== 'versus') return prev;
      if (prev.phase !== 'initial-give' && prev.phase !== 'pick' && prev.phase !== 'second-place') return prev;

      const isFirstPlacement = prev.phase === 'initial-give' || prev.phase === 'pick';
      const playerIndex = isFirstPlacement ? prev.firstPicker : prev.currentPlacer;

      if (playerIndex === null || playerIndex === undefined) return prev;
      if (boardOwnerIndex !== playerIndex) return prev;

      const selectedIndex = isFirstPlacement ? prev.selectedCenterIndex : 0;
      if (selectedIndex === null || selectedIndex === undefined) return prev;

      const selectedCard = prev.centerCards[selectedIndex];
      if (!selectedCard) return prev;

      const nextBoard = [...prev.boards[playerIndex]];
      if (nextBoard[cellIndex]) return prev;

      nextBoard[cellIndex] = selectedCard;

      const resolved = resolveBoardAfterPlace(prev, playerIndex, nextBoard);
      const remainingCenterCards = prev.centerCards.filter((_, index) => index !== selectedIndex);

      if (resolved.winner !== null) {
        return {
          ...prev,
          scores: resolved.nextScores,
          boards: resolved.nextBoards,
          completedBoards: resolved.nextCompletedBoards,
          scoredLines: resolved.nextScoredLines,
          resetNotices: resolved.nextResetNotices,
          centerCards: remainingCenterCards,
          selectedCenterIndex: null,
          currentPlacer: null,
          winner: resolved.winner,
          highlightLineIds: prev.highlightLineIds.map((lines, index) =>
            index === playerIndex ? resolved.highlightLineIds : lines
          ),
          logs: [...resolved.newLogs, ...prev.logs],
        };
      }

      if (isFirstPlacement && remainingCenterCards.length > 0) {
        const otherPlayer = playerIndex === 0 ? 1 : 0;

        return {
          ...prev,
          scores: resolved.nextScores,
          boards: resolved.nextBoards,
          completedBoards: resolved.nextCompletedBoards,
          scoredLines: resolved.nextScoredLines,
          resetNotices: resolved.nextResetNotices,
          centerCards: remainingCenterCards,
          selectedCenterIndex: null,
          currentPlacer: otherPlayer,
          phase: 'second-place',
          highlightLineIds: prev.highlightLineIds.map((lines, index) =>
            index === playerIndex ? resolved.highlightLineIds : lines
          ),
          logs: [...resolved.newLogs, ...prev.logs],
        };
      }

      const nextCards = dealNextCenterCards(prev);
      const nextFirstPicker = prev.firstPicker === 0 ? 1 : 0;
      const nextTurnNumber = prev.turnNumber + 1;

      return {
        ...prev,
        scores: resolved.nextScores,
        boards: resolved.nextBoards,
        completedBoards: resolved.nextCompletedBoards,
        scoredLines: resolved.nextScoredLines,
        resetNotices: resolved.nextResetNotices,
        deck: nextCards.deck,
        centerCards: nextCards.centerCards,
        firstPicker: nextFirstPicker,
        turnNumber: nextTurnNumber,
        turnBannerKey: prev.turnBannerKey + 1,
        selectedCenterIndex: null,
        currentPlacer: null,
        phase: 'pick',
        highlightLineIds: prev.highlightLineIds.map((lines, index) =>
          index === playerIndex ? resolved.highlightLineIds : lines
        ),
        logs: [...resolved.newLogs, `次は${playerNames[nextFirstPicker]}が先に選びます。`, ...prev.logs],
      };
    });
  }

  function selectSoloCenterCard(cardIndex) {
    if (!isSolo || game.finished) return;

    setGame((prev) => ({
      ...prev,
      selectedCenterIndex: cardIndex,
    }));
  }

  function placeSoloCard(cellIndex) {
    if (!isSolo || game.finished) return;
    if (game.selectedCenterIndex === null) return;
    if (game.board[cellIndex]) return;

    setGame((prev) => {
      if (!prev || prev.mode !== 'solo') return prev;
      if (prev.finished || prev.selectedCenterIndex === null) return prev;

      const selectedCard = prev.centerCards[prev.selectedCenterIndex];
      if (!selectedCard) return prev;

      const nextBoard = [...prev.board];
      if (nextBoard[cellIndex]) return prev;

      nextBoard[cellIndex] = selectedCard;

      const scoreResult = scoreBoard(nextBoard, prev.scoredLines);
      const nextScore = prev.score + scoreResult.addScore;
      const newLogs =
        scoreResult.logs.length > 0
          ? scoreResult.logs
          : ['得点なし'];

      const remainingCenterCards = prev.centerCards.filter(
        (_, index) => index !== prev.selectedCenterIndex
      );

      if (isBoardFull(nextBoard)) {
        const nextCards = refillCenterCards(prev, remainingCenterCards, soloCenterCardCount);

        return {
          ...prev,
          board: createEmptyBoard(),
          completedBoards: [...prev.completedBoards, nextBoard],
          completedBoardCount: prev.completedBoardCount + 1,
          boardCount: prev.boardCount + 1,
          score: nextScore,
          scoredLines: createEmptyScoredLines(),
          deck: nextCards.deck,
          centerCards: nextCards.centerCards,
          selectedCenterIndex: null,
          logs: [
            `盤面${prev.boardCount}完成！次の盤面へ進みます。`,
            ...newLogs,
            ...prev.logs,
          ],
          highlightLineIds: [],
        };
      }

      const nextCards = refillCenterCards(prev, remainingCenterCards, soloCenterCardCount);

      return {
        ...prev,
        board: nextBoard,
        score: nextScore,
        scoredLines: scoreResult.nextScoredLines,
        deck: nextCards.deck,
        centerCards: nextCards.centerCards,
        selectedCenterIndex: null,
        logs: [...newLogs, ...prev.logs],
        highlightLineIds: scoreResult.highlightLineIds,
      };
    });
  }

  if (screen === 'menu' && !setupDone) {
    return (
      <GameSetup
        title="オルタライン"
        eyebrow="ALTER LINE"
        description="ライン役を作って得点を稼ぐカードゲームです。"
        playerNames={playerNames}
        onPlayerNamesChange={setPlayerNames}
        minPlayers={1}
        maxPlayers={2}
        onStart={completeSetup}
        startLabel="モード選択へ"
      />
    );
  }

  if (screen === 'menu' && setupDone) {
    return (
      <div className="game-stack alter-line-game">
        <section className="screen-card alter-menu-card">
          <p className="eyebrow">ALTER LINE</p>

          <h2>オルタライン</h2>

          <p>
            3×3盤面にカードを配置して、
            ライン役で得点を収穫するゲームです。
          </p>

          <SoloHistoryPanel
            history={soloHistory}
            isOpen={isSoloHistoryOpen}
            onToggle={() => setIsSoloHistoryOpen((prev) => !prev)}
          />

          <div className="alter-mode-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => startVersus('player1')}
              disabled={playerNames.length < 2}
            >
              2人用：{playerNames[0]}先攻
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => startVersus('player2')}
              disabled={playerNames.length < 2}
            >
              2人用：{playerNames[1]}先攻
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => startVersus('random')}
              disabled={playerNames.length < 2}
            >
              2人用：ランダム
            </button>

            <button
              type="button"
              className="secondary-btn solo"
              onClick={startSolo}
            >
              1人用：60秒スコアアタック
            </button>
          </div>

          <button
            type="button"
            className="secondary-btn large-btn"
            onClick={() => setSetupDone(false)}
          >
            名前設定へ戻る
          </button>
        </section>
      </div>
    );
  }

  if (isVersus) {
    const canSelectCenter =
      game.phase === 'initial-give' || game.phase === 'pick';

    return (
      <div className="game-stack alter-line-game">
        <div className="alter-table">
          {showTurnBanner ? (
            <TurnBanner
              turnNumber={game.turnNumber}
              firstPicker={game.firstPicker}
              playerNames={playerNames}
            />
          ) : null}

          <PlayerZone
            playerName={playerNames[1]}
            score={game.scores[1]}
            board={game.boards[1]}
            isTop
            isActive={
              game.currentPlacer === 1 ||
              (game.currentPlacer === null && game.firstPicker === 1)
            }
            selectedCell={null}
            onCellClick={(cellIndex) => placeVersusCard(1, cellIndex)}
            highlightLineIds={game.highlightLineIds[1]}
          />

          <CenterCards
            cards={game.centerCards}
            selectedCardIndex={game.selectedCenterIndex}
            onSelectCard={selectVersusCenterCard}
            message={versusMessage}
            isTopChooser={game.firstPicker === 1}
            canSelect={canSelectCenter}
          />

          <PlayerZone
            playerName={playerNames[0]}
            score={game.scores[0]}
            board={game.boards[0]}
            isActive={
              game.currentPlacer === 0 ||
              (game.currentPlacer === null && game.firstPicker === 0)
            }
            selectedCell={null}
            onCellClick={(cellIndex) => placeVersusCard(0, cellIndex)}
            highlightLineIds={game.highlightLineIds[0]}
          />

          <section className="alter-log-box">
            {game.resetNotices.filter(Boolean).map((notice, index) => (
              <p key={`reset-${index}`} className="alter-reset-notice">
                {notice}
              </p>
            ))}

            {game.logs.slice(0, 5).map((log, index) => (
              <p key={`alter-log-${index}`}>{log}</p>
            ))}
          </section>

          {game.winner !== null ? (
            <section className="alter-result-overlay">
              <div className="alter-result-card">
                <p className="eyebrow">GAME SET</p>
                <h2>{playerNames[game.winner]} WIN</h2>
                <p>{game.scores[game.winner]}点に到達しました。</p>

                <BoardReview
                  title={`${playerNames[0]} の盤面`}
                  completedBoards={game.completedBoards[0]}
                  currentBoard={game.boards[0]}
                />

                <BoardReview
                  title={`${playerNames[1]} の盤面`}
                  completedBoards={game.completedBoards[1]}
                  currentBoard={game.boards[1]}
                />

                <button type="button" className="primary-btn large-btn" onClick={resetToMenu}>
                  メニューへ戻る
                </button>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="game-stack alter-line-game">
      <div className="alter-solo-table">
        <section className="alter-solo-status">
          <div>
            <span>TIME</span>
            <strong>{game.timeLeft}</strong>
          </div>
          <div>
            <span>SCORE</span>
            <strong>{game.score}</strong>
          </div>
          <div>
            <span>BOARD</span>
            <strong>{game.boardCount}</strong>
          </div>
        </section>

        <CenterCards
          cards={game.centerCards}
          selectedCardIndex={game.selectedCenterIndex}
          onSelectCard={selectSoloCenterCard}
          message={game.finished ? 'スコア確定' : '4枚から1枚選んで配置'}
          canSelect={!game.finished}
        />

        <BoardGrid
          board={game.board}
          selectedCell={null}
          onCellClick={placeSoloCard}
          highlightLineIds={game.highlightLineIds}
        />

        <section className="alter-log-box">
          {game.logs.slice(0, 6).map((log, index) => (
            <p key={`solo-log-${index}`}>{log}</p>
          ))}
        </section>

        {game.finished ? (
          <section className="alter-result-overlay">
            <div className="alter-result-card">
              <p className="eyebrow">SCORE ATTACK</p>
              <h2>{game.score}点</h2>
              <p>{getSoloGrade(game.score)}</p>
              <p>記録名：{soloPlayerName}</p>
              <p>完成盤面：{game.completedBoardCount}枚</p>

              <SoloHistoryPanel
                history={soloHistory}
                isOpen={isSoloHistoryOpen}
                onToggle={() => setIsSoloHistoryOpen((prev) => !prev)}
              />

              <BoardReview
                title="ソロプレイの盤面"
                completedBoards={game.completedBoards}
                currentBoard={game.board}
              />

              <button type="button" className="primary-btn large-btn" onClick={resetToMenu}>
                メニューへ戻る
              </button>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}

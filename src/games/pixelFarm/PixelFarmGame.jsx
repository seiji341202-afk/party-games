import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import './PixelFarmGame.css';

const BOARD_SIZE = 7;
const BOARD_CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

const GAME_TIME_SECONDS = 180;
const GROWTH_INTERVAL_MS = 15000;
const COMBO_LIMIT_MS = 5000;
const CANDIDATE_COUNT = 3;

const SCORE_TABLE = {
  2: 10,
  3: 30,
  4: 60,
  5: 100,
  6: 120,
  7: 150,
};

const CROPS = [
  {
    id: 'carrot',
    name: 'にんじん',
    icon: '🥕',
    growthSteps: 0,
    growthLabel: '即収穫',
    description: '植えた瞬間から収穫できます。',
  },
  {
    id: 'tomato',
    name: 'トマト',
    icon: '🍅',
    growthSteps: 0,
    growthLabel: '即収穫',
    description: '植えた時、上下左右の作物を1段階成長させます。',
    plantEffect: 'orthogonal',
  },
  {
    id: 'corn',
    name: 'とうもろこし',
    icon: '🌽',
    growthSteps: 1,
    growthLabel: '1段階成長',
    description: '植えた時、同じ列の作物を1段階成長させます。',
    plantEffect: 'column',
  },
  {
    id: 'pumpkin',
    name: 'かぼちゃ',
    icon: '🎃',
    growthSteps: 2,
    growthLabel: '2段階成長',
    description: '植えた時、上下の空きマスにもかぼちゃを植えます。',
    plantEffect: 'pumpkinSpread',
  },
  {
    id: 'strawberry',
    name: 'いちご',
    icon: '🍓',
    growthSteps: 1,
    growthLabel: '1段階成長',
    description: '収穫時、1個につき追加で10点獲得します。',
    harvestBonus: 10,
  },
  {
    id: 'potato',
    name: 'じゃがいも',
    icon: '🥔',
    growthSteps: 2,
    growthLabel: '2段階成長',
    description: '成熟時、上下左右の作物を1段階成長させます。',
    matureEffect: 'orthogonal',
  },
  {
    id: 'eggplant',
    name: 'なす',
    icon: '🍆',
    growthSteps: 1,
    growthLabel: '1段階成長',
    description: '植えた時、斜め方向の作物を1段階成長させます。',
    plantEffect: 'diagonal',
  },
  {
    id: 'daikon',
    name: 'だいこん',
    icon: '🫜',
    growthSteps: 0,
    growthLabel: '即収穫',
    description: '植えた時、真下の作物を2段階成長させます。',
    plantEffect: 'below',
  },
  {
    id: 'grape',
    name: 'ぶどう',
    icon: '🍇',
    growthSteps: 2,
    growthLabel: '2段階成長',
    description: '成熟時、隣接するぶどうを1段階成長させます。',
    matureEffect: 'grapeLink',
  },
  {
    id: 'sunflower',
    name: 'ひまわり',
    icon: '🌻',
    growthSteps: 2,
    growthLabel: '2段階成長',
    description: '成熟時、周囲8マスの作物を1段階成長させます。',
    matureEffect: 'surrounding',
  },
];

function createEmptyBoard() {
  return Array.from({ length: BOARD_CELL_COUNT }, () => null);
}

function randomCrop() {
  return CROPS[Math.floor(Math.random() * CROPS.length)];
}

function createCandidates() {
  return Array.from(
    { length: CANDIDATE_COUNT },
    () => randomCrop(),
  );
}

function getRow(index) {
  return Math.floor(index / BOARD_SIZE);
}

function getColumn(index) {
  return index % BOARD_SIZE;
}

function getIndex(row, column) {
  if (
    row < 0 ||
    row >= BOARD_SIZE ||
    column < 0 ||
    column >= BOARD_SIZE
  ) {
    return null;
  }

  return row * BOARD_SIZE + column;
}

function getOrthogonalIndexes(index) {
  const row = getRow(index);
  const column = getColumn(index);

  return [
    getIndex(row - 1, column),
    getIndex(row + 1, column),
    getIndex(row, column - 1),
    getIndex(row, column + 1),
  ].filter((value) => value !== null);
}

function getDiagonalIndexes(index) {
  const row = getRow(index);
  const column = getColumn(index);

  return [
    getIndex(row - 1, column - 1),
    getIndex(row - 1, column + 1),
    getIndex(row + 1, column - 1),
    getIndex(row + 1, column + 1),
  ].filter((value) => value !== null);
}

function getSurroundingIndexes(index) {
  return [
    ...getOrthogonalIndexes(index),
    ...getDiagonalIndexes(index),
  ];
}

function getColumnIndexes(index) {
  const column = getColumn(index);

  return Array.from(
    { length: BOARD_SIZE },
    (_, row) => getIndex(row, column),
  ).filter((cellIndex) => cellIndex !== index);
}

function getPumpkinSpreadIndexes(index) {
  const row = getRow(index);
  const column = getColumn(index);

  return [
    getIndex(row - 1, column),
    getIndex(row + 1, column),
  ].filter((value) => value !== null);
}

function isMature(cell) {
  if (!cell) return false;

  return cell.stage >= cell.crop.growthSteps;
}

function createCropCell(crop, now = Date.now()) {
  const immediatelyMature = crop.growthSteps === 0;

  return {
    crop,
    stage: immediatelyMature ? crop.growthSteps : 0,
    nextGrowthAt: immediatelyMature
      ? null
      : now + GROWTH_INTERVAL_MS,
    maturityEffectTriggered: immediatelyMature,
  };
}

function getComboMultiplier(comboCount) {
  if (comboCount >= 4) return 2;
  if (comboCount === 3) return 1.5;
  if (comboCount === 2) return 1.2;

  return 1;
}

function getHarvestBaseScore(count) {
  return SCORE_TABLE[count] || 0;
}

function hasEmptyCell(board) {
  return board.some((cell) => !cell);
}

function getDirection(fromIndex, toIndex) {
  const rowDifference = getRow(toIndex) - getRow(fromIndex);
  const columnDifference =
    getColumn(toIndex) - getColumn(fromIndex);

  if (
    Math.abs(rowDifference) > 1 ||
    Math.abs(columnDifference) > 1
  ) {
    return null;
  }

  if (
    rowDifference === 0 &&
    columnDifference === 0
  ) {
    return null;
  }

  const isStraight =
    rowDifference === 0 ||
    columnDifference === 0 ||
    Math.abs(rowDifference) ===
      Math.abs(columnDifference);

  if (!isStraight) {
    return null;
  }

  return {
    row: Math.sign(rowDifference),
    column: Math.sign(columnDifference),
  };
}

function isNextStraightCell(path, nextIndex) {
  if (path.length === 0) {
    return true;
  }

  const lastIndex = path[path.length - 1];

  if (path.length === 1) {
    return Boolean(getDirection(lastIndex, nextIndex));
  }

  const firstDirection = getDirection(
    path[0],
    path[1],
  );

  const nextDirection = getDirection(
    lastIndex,
    nextIndex,
  );

  if (!firstDirection || !nextDirection) {
    return false;
  }

  return (
    firstDirection.row === nextDirection.row &&
    firstDirection.column === nextDirection.column
  );
}

function hasHarvestableLine(board) {
  for (let startIndex = 0; startIndex < board.length; startIndex += 1) {
    const startCell = board[startIndex];

    if (!startCell || !isMature(startCell)) {
      continue;
    }

    const directions = [
      { row: 0, column: 1 },
      { row: 1, column: 0 },
      { row: 1, column: 1 },
      { row: 1, column: -1 },
    ];

    for (const direction of directions) {
      const nextRow =
        getRow(startIndex) + direction.row;

      const nextColumn =
        getColumn(startIndex) + direction.column;

      const nextIndex = getIndex(nextRow, nextColumn);

      if (nextIndex === null) {
        continue;
      }

      const nextCell = board[nextIndex];

      if (
        nextCell &&
        isMature(nextCell) &&
        nextCell.crop.id === startCell.crop.id
      ) {
        return true;
      }
    }
  }

  return false;
}

function processGrowthBoosts(
  originalBoard,
  initialBoosts,
) {
  const board = originalBoard.map((cell) =>
    cell ? { ...cell } : null,
  );

  const boostQueue = [...initialBoosts];
  const maturedIndexes = [];
  const queuedMaturityEffects = [];

  while (boostQueue.length > 0) {
    const boost = boostQueue.shift();
    const cell = board[boost.index];

    if (!cell || isMature(cell)) {
      continue;
    }

    const previousStage = cell.stage;

    cell.stage = Math.min(
      cell.crop.growthSteps,
      cell.stage + boost.amount,
    );

    if (isMature(cell)) {
      cell.nextGrowthAt = null;

      if (
        previousStage < cell.crop.growthSteps &&
        !cell.maturityEffectTriggered
      ) {
        cell.maturityEffectTriggered = true;
        maturedIndexes.push(boost.index);
        queuedMaturityEffects.push(boost.index);
      }
    }

    board[boost.index] = cell;

    while (queuedMaturityEffects.length > 0) {
      const maturedIndex =
        queuedMaturityEffects.shift();

      const maturedCell = board[maturedIndex];

      if (!maturedCell) {
        continue;
      }

      const effect = maturedCell.crop.matureEffect;

      if (effect === 'orthogonal') {
        getOrthogonalIndexes(maturedIndex).forEach(
          (index) => {
            boostQueue.push({
              index,
              amount: 1,
            });
          },
        );
      }

      if (effect === 'surrounding') {
        getSurroundingIndexes(maturedIndex).forEach(
          (index) => {
            boostQueue.push({
              index,
              amount: 1,
            });
          },
        );
      }

      if (effect === 'grapeLink') {
        getSurroundingIndexes(maturedIndex).forEach(
          (index) => {
            if (
              board[index]?.crop.id === 'grape'
            ) {
              boostQueue.push({
                index,
                amount: 1,
              });
            }
          },
        );
      }
    }
  }

  return {
    board,
    maturedIndexes: [...new Set(maturedIndexes)],
  };
}

function processTimedGrowth(originalBoard, now) {
  let board = originalBoard.map((cell) =>
    cell ? { ...cell } : null,
  );

  const maturedIndexes = [];

  for (let index = 0; index < board.length; index += 1) {
    let cell = board[index];

    if (
      !cell ||
      isMature(cell) ||
      !cell.nextGrowthAt
    ) {
      continue;
    }

    let growthAmount = 0;

    while (
      cell.nextGrowthAt &&
      now >= cell.nextGrowthAt &&
      cell.stage + growthAmount < cell.crop.growthSteps
    ) {
      growthAmount += 1;
      cell.nextGrowthAt += GROWTH_INTERVAL_MS;
    }

    if (growthAmount <= 0) {
      continue;
    }

    const result = processGrowthBoosts(board, [
      {
        index,
        amount: growthAmount,
      },
    ]);

    board = result.board;
    maturedIndexes.push(...result.maturedIndexes);

    cell = board[index];

    if (cell && isMature(cell)) {
      cell.nextGrowthAt = null;
      board[index] = cell;
    }
  }

  return {
    board,
    maturedIndexes: [...new Set(maturedIndexes)],
  };
}

function applyPlantEffect(board, plantedIndex, crop, now) {
  let nextBoard = board.map((cell) =>
    cell ? { ...cell } : null,
  );

  const maturedIndexes = [];

  if (crop.plantEffect === 'pumpkinSpread') {
    const spreadIndexes =
      getPumpkinSpreadIndexes(plantedIndex);

    spreadIndexes.forEach((index) => {
      if (!nextBoard[index]) {
        nextBoard[index] = createCropCell(crop, now);
      }
    });
  }

  let boosts = [];

  if (crop.plantEffect === 'orthogonal') {
    boosts = getOrthogonalIndexes(plantedIndex).map(
      (index) => ({
        index,
        amount: 1,
      }),
    );
  }

  if (crop.plantEffect === 'column') {
    boosts = getColumnIndexes(plantedIndex).map(
      (index) => ({
        index,
        amount: 1,
      }),
    );
  }

  if (crop.plantEffect === 'diagonal') {
    boosts = getDiagonalIndexes(plantedIndex).map(
      (index) => ({
        index,
        amount: 1,
      }),
    );
  }

  if (crop.plantEffect === 'below') {
    const belowIndex = getIndex(
      getRow(plantedIndex) + 1,
      getColumn(plantedIndex),
    );

    if (belowIndex !== null) {
      boosts = [
        {
          index: belowIndex,
          amount: 2,
        },
      ];
    }
  }

  if (boosts.length > 0) {
    const result = processGrowthBoosts(
      nextBoard,
      boosts,
    );

    nextBoard = result.board;
    maturedIndexes.push(...result.maturedIndexes);
  }

  return {
    board: nextBoard,
    maturedIndexes: [...new Set(maturedIndexes)],
  };
}

function canPlantCrop(board, index, crop) {
  if (board[index]) {
    return {
      allowed: false,
      message: '空いているマスを選んでください。',
    };
  }

  if (crop.id === 'pumpkin') {
    const spreadIndexes =
      getPumpkinSpreadIndexes(index);

    const blocked = spreadIndexes.some(
      (spreadIndex) => board[spreadIndex],
    );

    if (blocked) {
      return {
        allowed: false,
        message:
          'かぼちゃの上下に空きマスが必要です。',
      };
    }
  }

  return {
    allowed: true,
    message: '',
  };
}

function getCropStageClass(cell) {
  if (!cell) return '';

  if (isMature(cell)) {
    return 'mature';
  }

  if (
    cell.crop.growthSteps === 2 &&
    cell.stage === 1
  ) {
    return 'middle';
  }

  return 'young';
}

function CropIcon({ cell }) {
  if (!cell) return null;

  return (
    <span
      className={[
        'pixel-farm-crop',
        getCropStageClass(cell),
      ].join(' ')}
    >
      {cell.crop.icon}
    </span>
  );
}

export function PixelFarmGame({
  players: appPlayers = [],
}) {
  const defaultPlayerName =
    appPlayers[0]?.name?.trim() || 'プレイヤー1';

  const [screen, setScreen] = useState('setup');
  const [setupPlayerNames, setSetupPlayerNames] =
    useState([defaultPlayerName]);

  const [board, setBoard] = useState(
    createEmptyBoard(),
  );

  const [candidates, setCandidates] = useState(
    createCandidates(),
  );

  const [
    selectedCandidateIndex,
    setSelectedCandidateIndex,
  ] = useState(null);

  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(
    GAME_TIME_SECONDS,
  );

  const [message, setMessage] = useState(
    '作物を選んで植えてください。',
  );

  const [comboCount, setComboCount] = useState(0);
  const [comboUntil, setComboUntil] = useState(0);
  const [comboEffectKey, setComboEffectKey] =
    useState(0);

  const [dragPath, setDragPath] = useState([]);
  const [isDragging, setIsDragging] =
    useState(false);

  const [harvestEffectIndexes, setHarvestEffectIndexes] =
    useState([]);

  const [maturityEffects, setMaturityEffects] =
    useState({});

  const [shovelUsed, setShovelUsed] =
    useState(false);

  const [shovelMode, setShovelMode] =
    useState(false);

  const [gameFinished, setGameFinished] =
    useState(false);

  const [newRecord, setNewRecord] =
    useState(false);

  const gameEndsAtRef = useRef(0);
  const lastHarvestAtRef = useRef(0);
  const boardRef = useRef(board);
  const dragPathRef = useRef([]);
  const effectTimersRef = useRef([]);

  const selectedCrop =
    selectedCandidateIndex === null
      ? null
      : candidates[selectedCandidateIndex];

  const boardIsFull = !hasEmptyCell(board);

  const highScore = useMemo(() => {
    const storedValue = Number(
      window.localStorage.getItem(
        'pixel-farm-high-score',
      ) || 0,
    );

    return Number.isFinite(storedValue)
      ? storedValue
      : 0;
  }, [screen]);

  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  useEffect(() => {
    dragPathRef.current = dragPath;
  }, [dragPath]);

  const clearEffectTimers = useCallback(() => {
    effectTimersRef.current.forEach((timerId) => {
      window.clearTimeout(timerId);
    });

    effectTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearEffectTimers();
    };
  }, [clearEffectTimers]);

  const showMaturityEffect = useCallback(
    (indexes) => {
      const uniqueIndexes = [...new Set(indexes)];

      if (uniqueIndexes.length === 0) {
        return;
      }

      setMaturityEffects((previous) => {
        const next = { ...previous };

        uniqueIndexes.forEach((index) => {
          next[index] = 'sprout';
        });

        return next;
      });

      const sparkleTimer = window.setTimeout(() => {
        setMaturityEffects((previous) => {
          const next = { ...previous };

          uniqueIndexes.forEach((index) => {
            next[index] = 'sparkle';
          });

          return next;
        });
      }, 250);

      const finishTimer = window.setTimeout(() => {
        setMaturityEffects((previous) => {
          const next = { ...previous };

          uniqueIndexes.forEach((index) => {
            delete next[index];
          });

          return next;
        });
      }, 800);

      effectTimersRef.current.push(
        sparkleTimer,
        finishTimer,
      );
    },
    [],
  );

  const finishGame = useCallback(
    (reason = 'タイムアップ！') => {
      setGameFinished(true);
      setIsDragging(false);
      setDragPath([]);
      setMessage(reason);
      setScreen('result');

      const previousHighScore = Number(
        window.localStorage.getItem(
          'pixel-farm-high-score',
        ) || 0,
      );

      if (score > previousHighScore) {
        window.localStorage.setItem(
          'pixel-farm-high-score',
          String(score),
        );

        setNewRecord(true);
      } else {
        setNewRecord(false);
      }
    },
    [score],
  );

  useEffect(() => {
    if (screen !== 'play' || gameFinished) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      const now = Date.now();

      const nextTimeLeft = Math.max(
        0,
        Math.ceil(
          (gameEndsAtRef.current - now) / 1000,
        ),
      );

      setTimeLeft(nextTimeLeft);

      if (
        comboUntil > 0 &&
        now > comboUntil
      ) {
        setComboCount(0);
        setComboUntil(0);
      }

      setBoard((currentBoard) => {
        const result = processTimedGrowth(
          currentBoard,
          now,
        );

        if (result.maturedIndexes.length > 0) {
          showMaturityEffect(
            result.maturedIndexes,
          );
        }

        return result.board;
      });

      if (nextTimeLeft <= 0) {
        window.clearInterval(timer);
        finishGame('タイムアップ！');
      }
    }, 250);

    return () => {
      window.clearInterval(timer);
    };
  }, [
    comboUntil,
    finishGame,
    gameFinished,
    screen,
    showMaturityEffect,
  ]);

  useEffect(() => {
    if (
      screen !== 'play' ||
      gameFinished ||
      !shovelUsed ||
      !boardIsFull
    ) {
      return;
    }

    if (!hasHarvestableLine(board)) {
      finishGame(
        '畑がいっぱいになりました！',
      );
    }
  }, [
    board,
    boardIsFull,
    finishGame,
    gameFinished,
    screen,
    shovelUsed,
  ]);

  function startGame() {
    clearEffectTimers();

    const now = Date.now();

    gameEndsAtRef.current =
      now + GAME_TIME_SECONDS * 1000;

    lastHarvestAtRef.current = 0;

    setBoard(createEmptyBoard());
    setCandidates(createCandidates());
    setSelectedCandidateIndex(null);

    setScore(0);
    setTimeLeft(GAME_TIME_SECONDS);

    setMessage(
      '3つの作物から1つ選び、空いているマスに植えてください。',
    );

    setComboCount(0);
    setComboUntil(0);
    setComboEffectKey(0);

    setDragPath([]);
    setIsDragging(false);

    setHarvestEffectIndexes([]);
    setMaturityEffects({});

    setShovelUsed(false);
    setShovelMode(false);

    setGameFinished(false);
    setNewRecord(false);

    setScreen('play');
  }

  useGameSession({
    isSetup: screen === 'setup',
    isResult: screen === 'result',
    onEnd: () => setScreen('result'),
    onReplaySame: startGame,
    onReplaySettings: () => setScreen('setup'),
  });

  function selectCrop(index) {
    if (gameFinished || boardIsFull) {
      return;
    }

    setShovelMode(false);
    setSelectedCandidateIndex(index);

    setMessage(
      `${candidates[index].name}を植えるマスを選んでください。`,
    );
  }

  function replaceUsedCandidate() {
    setCandidates((previous) =>
      previous.map((crop, index) =>
        index === selectedCandidateIndex
          ? randomCrop()
          : crop,
      ),
    );

    setSelectedCandidateIndex(null);
  }

  function plantCrop(index) {
    if (
      gameFinished ||
      selectedCandidateIndex === null ||
      !selectedCrop
    ) {
      return;
    }

    const validation = canPlantCrop(
      boardRef.current,
      index,
      selectedCrop,
    );

    if (!validation.allowed) {
      setMessage(validation.message);
      return;
    }

    const now = Date.now();

    const nextBoard = boardRef.current.map(
      (cell) => (cell ? { ...cell } : null),
    );

    nextBoard[index] = createCropCell(
      selectedCrop,
      now,
    );

    const result = applyPlantEffect(
      nextBoard,
      index,
      selectedCrop,
      now,
    );

    setBoard(result.board);
    boardRef.current = result.board;

    if (result.maturedIndexes.length > 0) {
      showMaturityEffect(
        result.maturedIndexes,
      );
    }

    replaceUsedCandidate();

    const emptyCellsRemain = hasEmptyCell(
      result.board,
    );

    if (!emptyCellsRemain) {
      if (!shovelUsed) {
        setMessage(
          '畑がいっぱいです。収穫するか、シャベルを使ってください。',
        );
      } else if (
        !hasHarvestableLine(result.board)
      ) {
        finishGame(
          '畑がいっぱいになりました！',
        );
      } else {
        setMessage(
          '畑がいっぱいです。成熟した作物を収穫してください。',
        );
      }

      return;
    }

    setMessage(
      `${selectedCrop.name}を植えました。`,
    );
  }

  function useShovel(index) {
    if (
      gameFinished ||
      shovelUsed ||
      !shovelMode
    ) {
      return;
    }

    if (!boardRef.current[index]) {
      setMessage(
        '作物が植えられているマスを選んでください。',
      );
      return;
    }

    const nextBoard = [...boardRef.current];
    nextBoard[index] = null;

    setBoard(nextBoard);
    boardRef.current = nextBoard;

    setShovelUsed(true);
    setShovelMode(false);
    setSelectedCandidateIndex(null);

    setMessage(
      'シャベルで1マス耕しました。',
    );
  }

  function handleCellTap(index) {
    if (shovelMode) {
      useShovel(index);
      return;
    }

    if (!boardRef.current[index]) {
      plantCrop(index);
    }
  }

  function beginHarvest(index, event) {
    if (gameFinished || shovelMode) {
      return;
    }

    const cell = boardRef.current[index];

    if (!cell || !isMature(cell)) {
      return;
    }

    event.preventDefault();

    setSelectedCandidateIndex(null);
    setIsDragging(true);
    setDragPath([index]);
    dragPathRef.current = [index];

    setMessage(
      `${cell.crop.name}を直線になぞってください。`,
    );
  }

  function extendHarvest(index) {
    if (!isDragging) {
      return;
    }

    const currentPath = dragPathRef.current;

    if (currentPath.length === 0) {
      return;
    }

    const previousIndex =
      currentPath[currentPath.length - 2];

    if (
      currentPath.length >= 2 &&
      index === previousIndex
    ) {
      const nextPath = currentPath.slice(0, -1);

      setDragPath(nextPath);
      dragPathRef.current = nextPath;
      return;
    }

    if (currentPath.includes(index)) {
      return;
    }

    if (currentPath.length >= BOARD_SIZE) {
      return;
    }

    const startCell =
      boardRef.current[currentPath[0]];

    const nextCell = boardRef.current[index];

    if (
      !startCell ||
      !nextCell ||
      !isMature(nextCell) ||
      nextCell.crop.id !== startCell.crop.id
    ) {
      return;
    }

    if (!isNextStraightCell(currentPath, index)) {
      return;
    }

    const nextPath = [...currentPath, index];

    setDragPath(nextPath);
    dragPathRef.current = nextPath;
  }

  function handleBoardPointerMove(event) {
    if (!isDragging) {
      return;
    }

    event.preventDefault();

    const hoveredElement =
      document.elementFromPoint(
        event.clientX,
        event.clientY,
      );

    const cellElement =
      hoveredElement?.closest(
        '[data-pixel-farm-index]',
      );

    if (!cellElement) {
      return;
    }

    const index = Number(
      cellElement.dataset.pixelFarmIndex,
    );

    if (Number.isInteger(index)) {
      extendHarvest(index);
    }
  }

  const finishHarvest = useCallback(() => {
    if (!isDragging) {
      return;
    }

    const path = [...dragPathRef.current];

    setIsDragging(false);
    setDragPath([]);
    dragPathRef.current = [];

    if (path.length < 2) {
      setMessage(
        '同じ成熟作物を2個以上つないでください。',
      );
      return;
    }

    const firstCell = boardRef.current[path[0]];

    if (!firstCell) {
      return;
    }

    const now = Date.now();

    const nextComboCount =
      lastHarvestAtRef.current > 0 &&
      now - lastHarvestAtRef.current <=
        COMBO_LIMIT_MS
        ? comboCount + 1
        : 1;

    lastHarvestAtRef.current = now;

    const multiplier =
      getComboMultiplier(nextComboCount);

    const baseScore = getHarvestBaseScore(
      path.length,
    );

    const strawberryBonus =
      firstCell.crop.id === 'strawberry'
        ? path.length *
          (firstCell.crop.harvestBonus || 10)
        : 0;

    const earnedScore = Math.round(
      (baseScore + strawberryBonus) *
        multiplier,
    );

    const nextBoard = [...boardRef.current];

    path.forEach((index) => {
      nextBoard[index] = null;
    });

    setHarvestEffectIndexes(path);

    const effectTimer = window.setTimeout(() => {
      setHarvestEffectIndexes([]);
    }, 700);

    effectTimersRef.current.push(effectTimer);

    setBoard(nextBoard);
    boardRef.current = nextBoard;

    setScore((previous) =>
      previous + earnedScore,
    );

    setComboCount(nextComboCount);
    setComboUntil(now + COMBO_LIMIT_MS);
    setComboEffectKey((previous) => previous + 1);

    setMessage(
      `${firstCell.crop.name}を${path.length}個収穫！ +${earnedScore}点`,
    );
  }, [comboCount, isDragging]);

  useEffect(() => {
    if (!isDragging) {
      return undefined;
    }

    const handlePointerUp = () => {
      finishHarvest();
    };

    window.addEventListener(
      'pointerup',
      handlePointerUp,
    );

    window.addEventListener(
      'pointercancel',
      handlePointerUp,
    );

    return () => {
      window.removeEventListener(
        'pointerup',
        handlePointerUp,
      );

      window.removeEventListener(
        'pointercancel',
        handlePointerUp,
      );
    };
  }, [finishHarvest, isDragging]);

  if (screen === 'setup') {
    return (
      <GameSetup
        title="ピクセル農園"
        eyebrow="PIXEL FARM"
        description="7×7の畑に作物を植え、成熟した同じ作物を直線になぞって収穫する、180秒のスコアアタックゲームです。"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={
          setSetupPlayerNames
        }
        minPlayers={1}
        maxPlayers={1}
        onStart={startGame}
        startLabel="ゲーム開始"
      />
    );
  }

  if (screen === 'result') {
    const resultHighScore = Math.max(
      highScore,
      score,
    );

    return (
      <div className="game-stack pixel-farm-game">
        <section className="screen-card pixel-farm-result-card">
          <p className="eyebrow">
            HARVEST RESULT
          </p>

          <h2>収穫終了！</h2>

          <div className="pixel-farm-final-score">
            <span>最終スコア</span>
            <strong>
              {score.toLocaleString('ja-JP')}点
            </strong>

            {newRecord ? (
              <em>NEW RECORD!</em>
            ) : null}
          </div>

          <div className="pixel-farm-result-stats">
            <div>
              <span>自己ベスト</span>
              <strong>
                {resultHighScore.toLocaleString(
                  'ja-JP',
                )}
                点
              </strong>
            </div>

            <div>
              <span>残り時間</span>
              <strong>{timeLeft}秒</strong>
            </div>
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={startGame}
          >
            もう一度遊ぶ
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="game-stack pixel-farm-game">
      <section className="screen-card pixel-farm-play-card">
        <div className="pixel-farm-top">
          <div>
            <span>残り時間</span>
            <strong>{timeLeft}秒</strong>
          </div>

          <div>
            <span>スコア</span>
            <strong>
              {score.toLocaleString('ja-JP')}
            </strong>
          </div>
        </div>

        <div className="pixel-farm-combo-status">
          <span>COMBO</span>
          <strong>
            ×
            {getComboMultiplier(comboCount)}
          </strong>
        </div>

        <p className="pixel-farm-message">
          {message}
        </p>

        <section className="pixel-farm-next-section">
          <span className="pixel-farm-section-label">
            次に植える作物
          </span>

          <div className="pixel-farm-candidates">
            {candidates.map((crop, index) => (
              <button
                key={`${crop.id}-${index}`}
                type="button"
                className={[
                  'pixel-farm-candidate',
                  selectedCandidateIndex === index
                    ? 'selected'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => selectCrop(index)}
                disabled={
                  gameFinished || boardIsFull
                }
              >
                <span className="pixel-farm-candidate-icon">
                  {crop.icon}
                </span>

                <strong>{crop.name}</strong>

                <small>
                  {crop.growthLabel}
                </small>
              </button>
            ))}
          </div>
        </section>

        <div
          className={[
            'pixel-farm-board',
            isDragging ? 'dragging' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onPointerMove={handleBoardPointerMove}
        >
          {board.map((cell, index) => {
            const isSelected =
              dragPath.includes(index);

            const harvestEffect =
              harvestEffectIndexes.includes(index);

            const maturityEffect =
              maturityEffects[index];

            return (
              <button
                key={`pixel-farm-cell-${index}`}
                type="button"
                data-pixel-farm-index={index}
                className={[
                  'pixel-farm-cell',
                  cell ? 'occupied' : 'empty',
                  isSelected
                    ? 'harvest-selected'
                    : '',
                  shovelMode
                    ? 'shovel-target'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() =>
                  handleCellTap(index)
                }
                onPointerDown={(event) =>
                  beginHarvest(index, event)
                }
              >
                <CropIcon cell={cell} />

                {cell && !isMature(cell) ? (
                  <span className="pixel-farm-growth-mark">
                    {cell.stage}/
                    {cell.crop.growthSteps}
                  </span>
                ) : null}

                {isSelected ? (
                  <span className="pixel-farm-drag-line">
                    ✨
                  </span>
                ) : null}

                {harvestEffect ? (
                  <span className="pixel-farm-harvest-effect">
                    ✨✨
                  </span>
                ) : null}

                {maturityEffect === 'sprout' ? (
                  <span className="pixel-farm-maturity-effect sprout">
                    🌱
                  </span>
                ) : null}

                {maturityEffect ===
                'sparkle' ? (
                  <span className="pixel-farm-maturity-effect sparkle">
                    ✨
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {boardIsFull && !shovelUsed ? (
          <div className="pixel-farm-shovel-box">
            <p>
              畑がいっぱいです。収穫するか、
              シャベルで1マス耕せます。
            </p>

            <button
              type="button"
              className={[
                'secondary-btn',
                'pixel-farm-shovel-btn',
                shovelMode ? 'active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => {
                setSelectedCandidateIndex(null);
                setShovelMode(
                  (previous) => !previous,
                );
              }}
            >
              🥄 シャベルを使う
            </button>
          </div>
        ) : null}

        {shovelUsed ? (
          <p className="pixel-farm-shovel-used">
            シャベル使用済み
          </p>
        ) : null}

        {comboCount >= 2 ? (
          <div
            key={comboEffectKey}
            className="pixel-farm-combo-effect"
          >
            <span>COMBO!!</span>
            <strong>×{comboCount}</strong>
          </div>
        ) : null}

        <details className="pixel-farm-crop-guide">
          <summary>作物の効果を見る</summary>

          <div className="pixel-farm-info">
            {CROPS.map((crop) => (
              <article
                key={crop.id}
                className="pixel-farm-info-card"
              >
                <div className="pixel-farm-info-head">
                  <span>{crop.icon}</span>

                  <div>
                    <strong>{crop.name}</strong>
                    <small>
                      {crop.growthLabel}
                    </small>
                  </div>
                </div>

                <p>{crop.description}</p>
              </article>
            ))}
          </div>
        </details>
      </section>
    </div>
  );
}

export default PixelFarmGame;

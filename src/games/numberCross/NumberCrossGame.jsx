import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useGameSession } from '../../components/GameSessionContext';
import './NumberCrossGame.css';

const BOARD_SIZE = 5;
const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

const RED = 0;
const BLUE = 1;

const COLORS = ['red', 'blue'];

const MODES = {
  CPU: 'cpu',
  TWO_PLAYERS: 'twoPlayers',
};

const ACTIONS = {
  PLACE: 'place',
  MOVE: 'move',
};

const SPECIAL = {
  NORMAL: 'normal',
  FIXED: 'fixed',
  AMPLIFY: 'amplify',
  CROSS: 'cross',
};

const SPECIAL_CELLS = {
  6: SPECIAL.CROSS,
  7: SPECIAL.AMPLIFY,
  8: SPECIAL.CROSS,

  11: SPECIAL.AMPLIFY,
  12: SPECIAL.FIXED,
  13: SPECIAL.AMPLIFY,

  16: SPECIAL.CROSS,
  17: SPECIAL.AMPLIFY,
  18: SPECIAL.CROSS,
};

const LINES = [
  {
    id: 'row-0',
    label: '横1',
    type: 'row',
    indexes: [0, 1, 2, 3, 4],
  },
  {
    id: 'row-1',
    label: '横2',
    type: 'row',
    indexes: [5, 6, 7, 8, 9],
  },
  {
    id: 'row-2',
    label: '横3',
    type: 'row',
    indexes: [10, 11, 12, 13, 14],
  },
  {
    id: 'row-3',
    label: '横4',
    type: 'row',
    indexes: [15, 16, 17, 18, 19],
  },
  {
    id: 'row-4',
    label: '横5',
    type: 'row',
    indexes: [20, 21, 22, 23, 24],
  },

  {
    id: 'col-0',
    label: '縦1',
    type: 'column',
    indexes: [0, 5, 10, 15, 20],
  },
  {
    id: 'col-1',
    label: '縦2',
    type: 'column',
    indexes: [1, 6, 11, 16, 21],
  },
  {
    id: 'col-2',
    label: '縦3',
    type: 'column',
    indexes: [2, 7, 12, 17, 22],
  },
  {
    id: 'col-3',
    label: '縦4',
    type: 'column',
    indexes: [3, 8, 13, 18, 23],
  },
  {
    id: 'col-4',
    label: '縦5',
    type: 'column',
    indexes: [4, 9, 14, 19, 24],
  },

  {
    id: 'diag-1',
    label: '斜め↘',
    type: 'diagonal',
    indexes: [0, 6, 12, 18, 24],
  },
  {
    id: 'diag-2',
    label: '斜め↙',
    type: 'diagonal',
    indexes: [4, 8, 12, 16, 20],
  },
];

function randomInt(min, max) {
  return Math.floor(
    Math.random() * (max - min + 1),
  ) + min;
}

function createTargets() {
  return Object.fromEntries(
    LINES.map((line) => [
      line.id,
      randomInt(18, 32),
    ]),
  );
}

function createEmptyBoard() {
  return Array.from(
    { length: CELL_COUNT },
    () => [],
  );
}

function createHand() {
  return Object.fromEntries(
    Array.from({ length: 9 }, (_, index) => [
      index + 1,
      2,
    ]),
  );
}

function createHands() {
  return [
    createHand(),
    createHand(),
  ];
}

function cloneBoard(board) {
  return board.map((stack) =>
    stack.map((chip) => ({
      ...chip,
    })),
  );
}

function getTopChip(stack) {
  if (!stack || stack.length === 0) {
    return null;
  }

  return stack[stack.length - 1];
}

function getRow(index) {
  return Math.floor(index / BOARD_SIZE);
}

function getColumn(index) {
  return index % BOARD_SIZE;
}

function getSpecialType(index) {
  return SPECIAL_CELLS[index] ?? SPECIAL.NORMAL;
}

function getSpecialLabel(type) {
  if (type === SPECIAL.FIXED) return '固';
  if (type === SPECIAL.AMPLIFY) return '増';
  if (type === SPECIAL.CROSS) return '±';

  return '';
}

function loopNumber(value) {
  return ((value - 1 + 9) % 9) + 1;
}

function canPlaceOnStack(stack, value) {
  const topChip = getTopChip(stack);

  if (!topChip) {
    return true;
  }

  return topChip.value < value;
}

function applySpecialEffect(
  originalBoard,
  placedIndex,
) {
  const specialType = getSpecialType(
    placedIndex,
  );

  if (
    specialType !== SPECIAL.CROSS &&
    specialType !== SPECIAL.AMPLIFY
  ) {
    return {
      board: originalBoard,
      changedIndexes: [],
      effectText: '',
    };
  }

  const board = cloneBoard(originalBoard);

  const amount =
    specialType === SPECIAL.AMPLIFY
      ? 2
      : 1;

  const placedRow = getRow(placedIndex);
  const placedColumn = getColumn(
    placedIndex,
  );

  const changedIndexes = [];

  board.forEach((stack, index) => {
    if (
      index === placedIndex ||
      stack.length === 0
    ) {
      return;
    }

    if (
      getSpecialType(index) ===
      SPECIAL.FIXED
    ) {
      return;
    }

    const chip = getTopChip(stack);

    if (!chip) {
      return;
    }

    let difference = 0;

    if (getRow(index) === placedRow) {
      difference += amount;
    }

    if (
      getColumn(index) === placedColumn
    ) {
      difference -= amount;
    }

    if (difference === 0) {
      return;
    }

    chip.value = loopNumber(
      chip.value + difference,
    );

    changedIndexes.push(index);
  });

  return {
    board,
    changedIndexes,
    effectText:
      specialType === SPECIAL.AMPLIFY
        ? '横＋2 / 縦－2'
        : '横＋1 / 縦－1',
  };
}

function getLineState(
  board,
  line,
  target,
) {
  const chips = line.indexes.map(
    (index) =>
      getTopChip(board[index]),
  );

  const isFilled = chips.every(Boolean);

  if (!isFilled) {
    return {
      filled: false,
      total: null,
      powered: false,
      redLine: false,
      blueLine: false,
    };
  }

  const total = chips.reduce(
    (sum, chip) => sum + chip.value,
    0,
  );

  return {
    filled: true,
    total,
    powered: total === target,
    redLine: chips.every(
      (chip) => chip.owner === RED,
    ),
    blueLine: chips.every(
      (chip) => chip.owner === BLUE,
    ),
  };
}

function checkWinner(
  board,
  targets,
  actingPlayer,
) {
  for (const line of LINES) {
    const state = getLineState(
      board,
      line,
      targets[line.id],
    );

    if (state.powered) {
      return {
        player: actingPlayer,
        type: 'number',
        lineId: line.id,
        lineLabel: line.label,
        indexes: line.indexes,
        total: state.total,
        target: targets[line.id],
      };
    }

    const colorWin =
      actingPlayer === RED
        ? state.redLine
        : state.blueLine;

    if (colorWin) {
      return {
        player: actingPlayer,
        type: 'color',
        lineId: line.id,
        lineLabel: line.label,
        indexes: line.indexes,
        total: state.total,
        target: targets[line.id],
      };
    }
  }

  return null;
}

function simulateAction(
  board,
  hands,
  player,
  action,
) {
  const nextBoard = cloneBoard(board);

  const nextHands = hands.map(
    (hand) => ({
      ...hand,
    }),
  );

  let chip = null;

  if (action.type === ACTIONS.PLACE) {
    if (
      nextHands[player][action.value] <=
      0
    ) {
      return null;
    }

    nextHands[player][action.value] -= 1;

    chip = {
      owner: player,
      value: action.value,
      id: `${player}-${Date.now()}-${Math.random()}`,
    };
  } else {
    const sourceStack = [
      ...nextBoard[action.sourceIndex],
    ];

    chip = sourceStack.pop();

    if (!chip) {
      return null;
    }

    nextBoard[action.sourceIndex] =
      sourceStack;
  }

  nextBoard[action.destinationIndex] = [
    ...nextBoard[action.destinationIndex],
    chip,
  ];

  const effectResult =
    applySpecialEffect(
      nextBoard,
      action.destinationIndex,
    );

  return {
    board: effectResult.board,
    hands: nextHands,
    changedIndexes:
      effectResult.changedIndexes,
    effectText:
      effectResult.effectText,
  };
}

function getLegalPlaceActions(
  board,
  hand,
) {
  const actions = [];

  Object.entries(hand).forEach(
    ([rawValue, count]) => {
      const value = Number(rawValue);

      if (count <= 0) return;

      board.forEach((stack, index) => {
        if (
          canPlaceOnStack(
            stack,
            value,
          )
        ) {
          actions.push({
            type: ACTIONS.PLACE,
            value,
            destinationIndex: index,
          });
        }
      });
    },
  );

  return actions;
}

function getLegalMoveActions(
  board,
  player,
) {
  const actions = [];

  board.forEach(
    (stack, sourceIndex) => {
      const chip = getTopChip(stack);

      if (
        !chip ||
        chip.owner !== player
      ) {
        return;
      }

      board.forEach(
        (
          destinationStack,
          destinationIndex,
        ) => {
          if (
            sourceIndex ===
            destinationIndex
          ) {
            return;
          }

          if (
            canPlaceOnStack(
              destinationStack,
              chip.value,
            )
          ) {
            actions.push({
              type: ACTIONS.MOVE,
              sourceIndex,
              destinationIndex,
              value: chip.value,
            });
          }
        },
      );
    },
  );

  return actions;
}

function evaluateBoard(
  board,
  targets,
  player,
) {
  const opponent =
    player === RED ? BLUE : RED;

  let score = 0;

  LINES.forEach((line) => {
    const chips =
      line.indexes.map(
        (index) =>
          getTopChip(board[index]),
      );

    const myCount =
      chips.filter(
        (chip) =>
          chip?.owner === player,
      ).length;

    const opponentCount =
      chips.filter(
        (chip) =>
          chip?.owner === opponent,
      ).length;

    const emptyCount =
      chips.filter(
        (chip) => !chip,
      ).length;

    score += myCount * myCount * 4;

    score -=
      opponentCount *
      opponentCount *
      2;

    if (
      myCount === 4 &&
      emptyCount === 1
    ) {
      score += 80;
    }

    if (
      opponentCount === 4 &&
      emptyCount === 1
    ) {
      score -= 120;
    }

    if (chips.every(Boolean)) {
      const total = chips.reduce(
        (sum, chip) =>
          sum + chip.value,
        0,
      );

      const difference = Math.abs(
        total - targets[line.id],
      );

      score += Math.max(
        0,
        30 - difference * 5,
      );
    }
  });

  return score;
}

function chooseCpuAction(
  board,
  hands,
  targets,
) {
  const actions = [
    ...getLegalPlaceActions(
      board,
      hands[BLUE],
    ),
    ...getLegalMoveActions(
      board,
      BLUE,
    ),
  ];

  if (actions.length === 0) {
    return null;
  }

  const scoredActions =
    actions.map((action) => {
      const simulation =
        simulateAction(
          board,
          hands,
          BLUE,
          action,
        );

      if (!simulation) {
        return {
          action,
          score: -Infinity,
        };
      }

      const winner = checkWinner(
        simulation.board,
        targets,
        BLUE,
      );

      if (winner) {
        return {
          action,
          score: 100000,
        };
      }

      let score = evaluateBoard(
        simulation.board,
        targets,
        BLUE,
      );

      const special =
        getSpecialType(
          action.destinationIndex,
        );

      if (
        special === SPECIAL.AMPLIFY
      ) {
        score += 10;
      }

      if (
        special === SPECIAL.CROSS
      ) {
        score += 6;
      }

      if (
        special === SPECIAL.FIXED
      ) {
        score += 7;
      }

      if (
        action.destinationIndex === 12
      ) {
        score += 8;
      }

      score += Math.random() * 6;

      return {
        action,
        score,
      };
    });

  scoredActions.sort(
    (a, b) =>
      b.score - a.score,
  );

  return (
    scoredActions[0]?.action ?? null
  );
}

function Chip({ chip, compact = false }) {
  if (!chip) return null;

  return (
    <span
      className={[
        'number-cross-chip',
        COLORS[chip.owner],
        compact ? 'compact' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {chip.value}
    </span>
  );
}

export function NumberCrossGame({
  players: appPlayers = [],
}) {
  const [screen, setScreen] =
    useState('mode');

  const [mode, setMode] =
    useState(MODES.TWO_PLAYERS);

  const [playerNames, setPlayerNames] =
    useState([
      appPlayers[0]?.name?.trim() ||
        'プレイヤー1',
      appPlayers[1]?.name?.trim() ||
        'プレイヤー2',
    ]);

  const [board, setBoard] =
    useState(createEmptyBoard());

  const [hands, setHands] =
    useState(createHands());

  const [targets, setTargets] =
    useState(createTargets());

  const [currentPlayer, setCurrentPlayer] =
    useState(RED);

  const [turn, setTurn] =
    useState(1);

  const [
    selectedHandValue,
    setSelectedHandValue,
  ] = useState(null);

  const [
    selectedSourceIndex,
    setSelectedSourceIndex,
  ] = useState(null);

  const [actionType, setActionType] =
    useState(ACTIONS.PLACE);

  const [winner, setWinner] =
    useState(null);

  const [
    winningIndexes,
    setWinningIndexes,
  ] = useState([]);

  const [
    changedIndexes,
    setChangedIndexes,
  ] = useState([]);

  const [
    effectText,
    setEffectText,
  ] = useState('');

  const [message, setMessage] =
    useState(
      'モードを選択してください。',
    );

  const boardRef = useRef(board);
  const handsRef = useRef(hands);

  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  useEffect(() => {
    handsRef.current = hands;
  }, [hands]);

  const isCpuTurn =
    mode === MODES.CPU &&
    currentPlayer === BLUE &&
    !winner;

  const currentPlayerName =
    playerNames[currentPlayer] ||
    `プレイヤー${currentPlayer + 1}`;

  const lineStates = useMemo(() => {
    return Object.fromEntries(
      LINES.map((line) => [
        line.id,
        getLineState(
          board,
          line,
          targets[line.id],
        ),
      ]),
    );
  }, [board, targets]);

  const finishTurn = useCallback(
    (
      nextBoard,
      nextHands,
      actingPlayer,
      simulation,
    ) => {
      setBoard(nextBoard);
      setHands(nextHands);

      boardRef.current = nextBoard;
      handsRef.current = nextHands;

      setChangedIndexes(
        simulation.changedIndexes || [],
      );

      setEffectText(
        simulation.effectText || '',
      );

      if (
        simulation.changedIndexes?.length
      ) {
        window.setTimeout(() => {
          setChangedIndexes([]);
        }, 700);
      }

      if (simulation.effectText) {
        window.setTimeout(() => {
          setEffectText('');
        }, 900);
      }

      const result =
        checkWinner(
          nextBoard,
          targets,
          actingPlayer,
        );

      if (result) {
        setWinner(result);
        setWinningIndexes(
          result.indexes,
        );

        setSelectedHandValue(null);
        setSelectedSourceIndex(null);

        setMessage(
          result.type === 'number'
            ? `NUMBER CROSS！ ${result.lineLabel}の合計が${result.target}になりました！`
            : `COLOR LINE！ ${result.lineLabel}を自分の色でそろえました！`,
        );

        return;
      }

      const nextPlayer =
        actingPlayer === RED
          ? BLUE
          : RED;

      setCurrentPlayer(nextPlayer);
      setTurn(
        (previous) => previous + 1,
      );

      setSelectedHandValue(null);
      setSelectedSourceIndex(null);
      setActionType(ACTIONS.PLACE);

      setMessage(
        `${
          playerNames[nextPlayer] ||
          `プレイヤー${nextPlayer + 1}`
        }のターンです。`,
      );
    },
    [playerNames, targets],
  );

  const executeAction = useCallback(
    (player, action) => {
      if (winner) return;

      const simulation =
        simulateAction(
          boardRef.current,
          handsRef.current,
          player,
          action,
        );

      if (!simulation) return;

      finishTurn(
        simulation.board,
        simulation.hands,
        player,
        simulation,
      );
    },
    [
      finishTurn,
      winner,
    ],
  );

  useEffect(() => {
    if (!isCpuTurn) {
      return undefined;
    }

    setMessage(
      'CPUが考えています……',
    );

    const timer =
      window.setTimeout(() => {
        const action =
          chooseCpuAction(
            boardRef.current,
            handsRef.current,
            targets,
          );

        if (!action) {
          setMessage(
            'CPUが行動できません。',
          );
          return;
        }

        executeAction(
          BLUE,
          action,
        );
      }, 700);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    executeAction,
    isCpuTurn,
    targets,
  ]);

  function startGame(nextMode) {
    const names =
      nextMode === MODES.CPU
        ? [
            playerNames[0] ||
              'プレイヤー1',
            'CPU',
          ]
        : [
            playerNames[0] ||
              'プレイヤー1',
            playerNames[1] ||
              'プレイヤー2',
          ];

    setMode(nextMode);
    setPlayerNames(names);

    setBoard(createEmptyBoard());
    setHands(createHands());
    setTargets(createTargets());

    setCurrentPlayer(RED);
    setTurn(1);

    setSelectedHandValue(null);
    setSelectedSourceIndex(null);
    setActionType(ACTIONS.PLACE);

    setWinner(null);
    setWinningIndexes([]);
    setChangedIndexes([]);
    setEffectText('');

    setMessage(
      `${names[0]}のターンです。`,
    );

    setScreen('play');
  }

  function endGameEarly() {
    const counts = board.reduce((totals, stack) => {
      const chip = getTopChip(stack);
      if (chip?.owner === RED || chip?.owner === BLUE) totals[chip.owner] += 1;
      return totals;
    }, [0, 0]);
    const winningPlayer = counts[BLUE] > counts[RED] ? BLUE : RED;
    setWinner({ player: winningPlayer, type: 'color' });
    setMessage(`ゲームを途中終了しました。配置数 ${counts[RED]} 対 ${counts[BLUE]} の結果です。`);
  }

  useGameSession({
    isSetup: screen === 'mode',
    isResult: Boolean(winner),
    onEnd: endGameEarly,
    onReplaySame: () => startGame(mode),
    onReplaySettings: () => setScreen('mode'),
  });

  function selectHandChip(value) {
    if (
      winner ||
      isCpuTurn ||
      hands[currentPlayer][value] <= 0
    ) {
      return;
    }

    setSelectedHandValue(value);
    setSelectedSourceIndex(null);
    setActionType(ACTIONS.PLACE);

    setMessage(
      `${value}を置くマスを選んでください。`,
    );
  }

  function handleCellClick(index) {
    if (
      winner ||
      isCpuTurn
    ) {
      return;
    }

    const stack = board[index];
    const topChip =
      getTopChip(stack);

    if (
      actionType === ACTIONS.PLACE &&
      selectedHandValue !== null
    ) {
      if (
        !canPlaceOnStack(
          stack,
          selectedHandValue,
        )
      ) {
        setMessage(
          `${selectedHandValue}は${topChip?.value}の上には置けません。`,
        );
        return;
      }

      executeAction(
        currentPlayer,
        {
          type: ACTIONS.PLACE,
          value: selectedHandValue,
          destinationIndex: index,
        },
      );

      return;
    }

    if (
      selectedSourceIndex === null
    ) {
      if (
        !topChip ||
        topChip.owner !== currentPlayer
      ) {
        setMessage(
          '一番上に見えている自分のチップを選んでください。',
        );
        return;
      }

      setSelectedHandValue(null);
      setSelectedSourceIndex(index);
      setActionType(ACTIONS.MOVE);

      setMessage(
        `${topChip.value}を移動するマスを選んでください。`,
      );

      return;
    }

    if (
      selectedSourceIndex === index
    ) {
      setSelectedSourceIndex(null);
      setActionType(ACTIONS.PLACE);

      setMessage(
        '移動をキャンセルしました。',
      );

      return;
    }

    const sourceChip =
      getTopChip(
        board[selectedSourceIndex],
      );

    if (!sourceChip) {
      setSelectedSourceIndex(null);
      setActionType(ACTIONS.PLACE);
      return;
    }

    if (
      !canPlaceOnStack(
        stack,
        sourceChip.value,
      )
    ) {
      setMessage(
        `${sourceChip.value}は${topChip?.value}の上には移動できません。`,
      );
      return;
    }

    executeAction(
      currentPlayer,
      {
        type: ACTIONS.MOVE,
        sourceIndex:
          selectedSourceIndex,
        destinationIndex: index,
        value: sourceChip.value,
      },
    );
  }

  if (screen === 'mode') {
    return (
      <div className="game-stack number-cross-game">
        <section className="screen-card number-cross-mode-card">
          <p className="eyebrow">
            NUMBER CROSS
          </p>

          <h2>ナンバークロス</h2>

          <p>
            数字の合計とチップの色、
            2つの勝ち筋を狙う5×5対戦ゲームです。
          </p>

          <div className="number-cross-name-grid">
            <label>
              <span>
                プレイヤー1
              </span>

              <input
                type="text"
                value={playerNames[0]}
                onChange={(event) =>
                  setPlayerNames(
                    (previous) => [
                      event.target.value,
                      previous[1],
                    ],
                  )
                }
              />
            </label>

            <label>
              <span>
                プレイヤー2
              </span>

              <input
                type="text"
                value={playerNames[1]}
                onChange={(event) =>
                  setPlayerNames(
                    (previous) => [
                      previous[0],
                      event.target.value,
                    ],
                  )
                }
              />
            </label>
          </div>

          <div className="number-cross-mode-buttons">
            <button
              type="button"
              className="primary-btn"
              onClick={() =>
                startGame(
                  MODES.TWO_PLAYERS,
                )
              }
            >
              2人で対戦
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() =>
                startGame(
                  MODES.CPU,
                )
              }
            >
              CPUと対戦
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="game-stack number-cross-game">
      <section className="screen-card number-cross-play-card">

        <div className="number-cross-top">
          <div>
            <span>TURN</span>
            <strong>{turn}</strong>
          </div>

          <div>
            <span>現在</span>

            <strong
              className={
                COLORS[currentPlayer]
              }
            >
              {currentPlayerName}
            </strong>
          </div>
        </div>

        <p className="number-cross-message">
          {message}
        </p>

        {effectText ? (
          <div className="number-cross-effect-text">
            ⚡ {effectText} ⚡
          </div>
        ) : null}

        {winner ? (
          <div
            className={[
              'number-cross-winner-box',
              COLORS[winner.player],
            ].join(' ')}
          >
            <span>
              {winner.type === 'number'
                ? 'NUMBER CROSS!'
                : 'COLOR LINE!'}
            </span>

            <strong>
              {playerNames[winner.player]}
              の勝利！
            </strong>

            {winner.type === 'number' ? (
              <p>
                {winner.lineLabel}
                ：合計
                {winner.total}
                / 目標
                {winner.target}
              </p>
            ) : null}
          </div>
        ) : null}

        <section className="number-cross-target-board">

          <div className="number-cross-column-targets">
            {LINES.filter(
              (line) =>
                line.type === 'column',
            ).map((line) => (
              <div key={line.id}>
                <span>
                  {targets[line.id]}
                </span>
              </div>
            ))}
          </div>

          <div className="number-cross-board-row">

            <div className="number-cross-board">

              {board.map(
                (stack, index) => {
                  const topChip =
                    getTopChip(stack);

                  const specialType =
                    getSpecialType(index);

                  const isSelected =
                    selectedSourceIndex ===
                    index;

                  const isChanged =
                    changedIndexes.includes(
                      index,
                    );

                  const isWinning =
                    winningIndexes.includes(
                      index,
                    );

                  return (
                    <button
                      key={`cell-${index}`}
                      type="button"
                      className={[
                        'number-cross-cell',
                        `special-${specialType}`,
                        isSelected
                          ? 'selected-source'
                          : '',
                        isChanged
                          ? 'number-changed'
                          : '',
                        isWinning
                          ? 'winning-cell'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() =>
                        handleCellClick(
                          index,
                        )
                      }
                    >
                      {specialType !==
                      SPECIAL.NORMAL ? (
                        <span className="number-cross-special-label">
                          {getSpecialLabel(
                            specialType,
                          )}
                        </span>
                      ) : null}

                      <Chip
                        chip={topChip}
                      />

                      {stack.length >= 2 ? (
                        <span className="number-cross-stack-count">
                          ×
                          {stack.length}
                        </span>
                      ) : null}
                    </button>
                  );
                },
              )}

            </div>

            <div className="number-cross-row-targets">
              {LINES.filter(
                (line) =>
                  line.type === 'row',
              ).map((line) => (
                <div key={line.id}>
                  <span>
                    {targets[line.id]}
                  </span>
                </div>
              ))}
            </div>

          </div>

        </section>

        <div className="number-cross-diagonal-targets">
          {LINES.filter(
            (line) =>
              line.type === 'diagonal',
          ).map((line) => (
            <div key={line.id}>
              <span>
                {line.label}
              </span>

              <strong>
                {targets[line.id]}
              </strong>
            </div>
          ))}
        </div>

        <div className="number-cross-line-status">
          {LINES.map((line) => {
            const state =
              lineStates[line.id];

            return (
              <div
                key={line.id}
                className={
                  state.powered
                    ? 'powered'
                    : ''
                }
              >
                <span>
                  {line.label}
                </span>

                <strong>
                  {state.total ?? '－'}
                  /
                  {targets[line.id]}
                </strong>
              </div>
            );
          })}
        </div>

        {!winner ? (
          <section
            className={[
              'number-cross-hand',
              COLORS[currentPlayer],
            ].join(' ')}
          >
            <div className="number-cross-hand-header">
              <strong>
                {currentPlayerName}
                の手札
              </strong>

              <span>
                チップを選ぶか、
                盤面上の自分のチップを選択
              </span>
            </div>

            <div className="number-cross-hand-grid">
              {Array.from(
                { length: 9 },
                (_, index) =>
                  index + 1,
              ).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={[
                    'number-cross-hand-chip',
                    selectedHandValue ===
                    value
                      ? 'selected'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() =>
                    selectHandChip(
                      value,
                    )
                  }
                  disabled={
                    isCpuTurn ||
                    hands[currentPlayer][
                      value
                    ] <= 0
                  }
                >
                  <Chip
                    chip={{
                      owner:
                        currentPlayer,
                      value,
                    }}
                    compact
                  />

                  <small>
                    ×
                    {
                      hands[
                        currentPlayer
                      ][value]
                    }
                  </small>
                </button>
              ))}
            </div>

          </section>
        ) : (
          <button
            type="button"
            className="primary-btn large-btn"
            onClick={() =>
              setScreen('mode')
            }
          >
            もう一度遊ぶ
          </button>
        )}

      </section>
    </div>
  );
}

export default NumberCrossGame;

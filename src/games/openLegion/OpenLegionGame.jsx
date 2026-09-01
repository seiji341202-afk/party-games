import { useMemo, useState } from 'react';
import './OpenLegionGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

const suits = ['♥', '♦', '♠', '♣'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const boardSize = 5;
const handSize = 6;
const winOccupyCount = 2;
const maxMoveCountPerCard = 2;

function rankToValue(rank) {
  if (rank === 'A') return 1;
  if (rank === 'J') return 11;
  if (rank === 'Q') return 12;
  if (rank === 'K') return 13;
  return Number(rank);
}

function getCardColor(suit) {
  return suit === '♥' || suit === '♦' ? 'red' : 'black';
}

function getPlayerNames(appPlayers = []) {
  return [
    appPlayers[0]?.name?.trim() || 'PLAYER 1',
    appPlayers[1]?.name?.trim() || 'PLAYER 2',
  ];
}

function shuffle(array) {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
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

function drawCards(deck, count) {
  return {
    drawn: deck.slice(0, count),
    rest: deck.slice(count),
  };
}

function createPlayer(id, name) {
  return {
    id,
    name,
    hand: [],
  };
}

function createEmptyBoard() {
  return Array.from({ length: boardSize * boardSize }, () => null);
}

function buildInitialState(firstPlayer = 0, playerNames = ['PLAYER 1', 'PLAYER 2']) {
  let deck = createDeck();

  const player1 = createPlayer(0, playerNames[0] || 'PLAYER 1');
  const player2 = createPlayer(1, playerNames[1] || 'PLAYER 2');

  const p1Draw = drawCards(deck, handSize);
  player1.hand = p1Draw.drawn;
  deck = p1Draw.rest;

  const p2Draw = drawCards(deck, handSize);
  player2.hand = p2Draw.drawn;
  deck = p2Draw.rest;

  return {
    players: [player1, player2],
    deck,
    board: createEmptyBoard(),
    currentPlayer: firstPlayer,
    firstPlayer,
    selectedCardId: null,
    selectedBoardIndex: null,
    actionsLeft: 2,
    actionsMax: 2,
    turn: 1,
    phase: 'main',
    winner: null,
    movedCardCounts: {},
    summonLockedIds: [],
  };
}

function checkSuitAdvantage(attackerSuit, defenderSuit) {
  return (
    (attackerSuit === '♥' && defenderSuit === '♦') ||
    (attackerSuit === '♦' && defenderSuit === '♠') ||
    (attackerSuit === '♠' && defenderSuit === '♣') ||
    (attackerSuit === '♣' && defenderSuit === '♥')
  );
}

function resolveBattle(attacker, defender) {
  if (checkSuitAdvantage(attacker.suit, defender.suit)) return 'attacker';
  if (checkSuitAdvantage(defender.suit, attacker.suit)) return 'defender';
  if (attacker.value > defender.value) return 'attacker';
  if (defender.value > attacker.value) return 'defender';
  return 'draw';
}

function getEnemySummonZone(playerId) {
  return playerId === 0
    ? [0, 1, 2, 3, 4]
    : [20, 21, 22, 23, 24];
}

function getSummonZone(playerId) {
  return playerId === 0
    ? [20, 21, 22, 23, 24]
    : [0, 1, 2, 3, 4];
}

function getRow(index) {
  return Math.floor(index / boardSize);
}

function getCol(index) {
  return index % boardSize;
}

function getIndex(row, col) {
  if (row < 0 || row >= boardSize) return null;
  if (col < 0 || col >= boardSize) return null;
  return row * boardSize + col;
}

function canMoveDiagonal(card) {
  return card && card.value >= 1 && card.value <= 3;
}

function getMoveTargetIndexes(index, playerId, card) {
  const row = getRow(index);
  const col = getCol(index);
  const direction = playerId === 0 ? -1 : 1;

  const targets = [];

  const forward = getIndex(row + direction, col);
  if (forward !== null) targets.push(forward);

  if (canMoveDiagonal(card)) {
    const diagonalLeft = getIndex(row + direction, col - 1);
    const diagonalRight = getIndex(row + direction, col + 1);

    if (diagonalLeft !== null) targets.push(diagonalLeft);
    if (diagonalRight !== null) targets.push(diagonalRight);
  }

  return targets;
}

function canMoveForward(index, playerId, board) {
  const card = board[index];
  if (!card) return false;
  return getMoveTargetIndexes(index, playerId, card).length > 0;
}

function countOccupiedEnemyZone(board, playerId) {
  return getEnemySummonZone(playerId).filter(
    (index) => board[index] && board[index].owner === playerId
  ).length;
}

function checkWinner(state, playerId = state.currentPlayer) {
  return countOccupiedEnemyZone(state.board, playerId) >= winOccupyCount
    ? playerId
    : null;
}

function SuitAffinity({
  flipped = false,
  onPass,
  disabled = false,
  actionsLeft = 0,
  actionsMax = 3,
  isCurrent = false,
}) {
  const actionsUsed = Math.max(0, actionsMax - actionsLeft);

  return (
    <div className={`open-legion-affinity ${flipped ? 'flipped' : ''}`}>
      <span className="open-legion-affinity-text">
        ♥ → ♦ → ♠ → ♣ → ♥
      </span>

      <span className={`open-legion-action-count ${isCurrent ? 'active' : ''}`}>
        行動 {actionsUsed}/{actionsMax}
      </span>

      <button
        type="button"
        className="open-legion-pass-btn"
        onClick={onPass}
        disabled={disabled}
      >
        PASS
      </button>
    </div>
  );
}

function CardFace({ card, rotateForOwner = false }) {
  if (!card) return null;

  return (
    <div
      className={[
        'open-legion-card',
        getCardColor(card.suit),
        rotateForOwner ? 'player-2-card' : '',
      ].join(' ')}
    >
      <span className="open-legion-corner top">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </span>

      <div className="open-legion-card-main">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </div>

      <span className="open-legion-corner bottom">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </span>
    </div>
  );
}

function fillHandToSix(players, playerId, deck) {
  const nextPlayers = [...players];
  let nextDeck = [...deck];

  const needCount = Math.max(0, handSize - nextPlayers[playerId].hand.length);

  if (needCount > 0 && nextDeck.length > 0) {
    const draw = drawCards(nextDeck, needCount);

    nextPlayers[playerId] = {
      ...nextPlayers[playerId],
      hand: [...nextPlayers[playerId].hand, ...draw.drawn],
    };

    nextDeck = draw.rest;
  }

  return {
    players: nextPlayers,
    deck: nextDeck,
  };
}

function advanceTurn(prev) {
  const winner = checkWinner(prev, prev.currentPlayer);

  if (winner !== null) {
    return {
      ...prev,
      winner,
      selectedCardId: null,
      selectedBoardIndex: null,
    };
  }

  const nextPlayer = prev.currentPlayer === 0 ? 1 : 0;
  const nextTurn = nextPlayer === prev.firstPlayer ? prev.turn + 1 : prev.turn;

  const filled = fillHandToSix(prev.players, nextPlayer, prev.deck);

  return {
    ...prev,
    players: filled.players,
    deck: filled.deck,
    currentPlayer: nextPlayer,
    turn: nextTurn,
    actionsLeft: 3,
    actionsMax: 3,
    selectedCardId: null,
    selectedBoardIndex: null,
    movedCardCounts: {},
    summonLockedIds: [],
  };
}

function PlayerArea({
  player,
  playerId,
  isTop = false,
  isCurrent,
  selectedCardId,
  onSelectCard,
}) {
  return (
    <div className={`open-legion-player ${isTop ? 'top' : ''} ${isCurrent ? 'current' : ''}`}>
      <div className="open-legion-player-header">
        <strong>{player.name}</strong>
        <span>{isCurrent ? '操作中' : '待機中'}</span>
      </div>

      <div className="open-legion-hand-row">
        {player.hand.map((card) => (
          <button
            key={card.id}
            type="button"
            className={`open-legion-hand-button ${selectedCardId === card.id ? 'selected' : ''}`}
            onClick={() => onSelectCard(playerId, card.id)}
            disabled={!isCurrent}
          >
            <CardFace
              card={card}
              rotateForOwner={false}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function OpenLegionGame({ players: appPlayers = [] }) {
  const incomingNames = useMemo(
    () => getPlayerNames(appPlayers),
    [appPlayers]
  );

  const [playerNames, setPlayerNames] = useState(incomingNames);
  const [setupDone, setSetupDone] = useState(false);

  const [randomResult, setRandomResult] = useState('');
  const [lastFirstPlayerMode, setLastFirstPlayerMode] = useState('random');
  const [game, setGame] = useState(() => ({
    phase: 'setup',
    players: [
      createPlayer(0, incomingNames[0]),
      createPlayer(1, incomingNames[1]),
    ],
  }));

  const isSetup = game.phase === 'setup';

  const currentPlayerData = !isSetup ? game.players[game.currentPlayer] : null;

  const currentSelectedCard =
    !isSetup && currentPlayerData
      ? currentPlayerData.hand.find((card) => card.id === game.selectedCardId)
      : null;

  const selectedBoardCard =
    !isSetup && game.selectedBoardIndex !== null
      ? game.board[game.selectedBoardIndex]
      : null;

  const currentMoveTargetIndexes =
    !isSetup && selectedBoardCard
      ? getMoveTargetIndexes(game.selectedBoardIndex, game.currentPlayer, selectedBoardCard)
      : [];

  const winnerPlayer = useMemo(() => {
    if (isSetup || game.winner === null || game.winner === undefined) return null;
    return game.players[game.winner];
  }, [game, isSetup]);

  function completeSetup() {
    const normalizedNames = playerNames.map((name, index) =>
      name.trim() || `PLAYER ${index + 1}`
    );

    setPlayerNames(normalizedNames);
    setSetupDone(true);
  }

  function resetToSetup() {
    setSetupDone(false);
    setRandomResult('');
    setGame({
      phase: 'setup',
      players: [
        createPlayer(0, playerNames[0]),
        createPlayer(1, playerNames[1]),
      ],
    });
  }

  function startGame(firstPlayerMode) {
    setLastFirstPlayerMode(firstPlayerMode);
    let firstPlayer = 0;

    if (firstPlayerMode === 'player2') {
      firstPlayer = 1;
      setRandomResult('');
      setGame(buildInitialState(firstPlayer, playerNames));
      return;
    }

    if (firstPlayerMode === 'player1') {
      firstPlayer = 0;
      setRandomResult('');
      setGame(buildInitialState(firstPlayer, playerNames));
      return;
    }

    firstPlayer = Math.random() < 0.5 ? 0 : 1;

    setRandomResult(
      `${playerNames[firstPlayer]}から始めます`
    );

    window.setTimeout(() => {
      setGame(buildInitialState(firstPlayer, playerNames));
      setRandomResult('');
    }, 900);
  }

  function endGameEarly() {
    setGame((prev) => {
      const occupied = prev.players.map((player) => player.board?.filter(Boolean).length ?? 0);
      return { ...prev, winner: occupied[1] > occupied[0] ? 1 : 0 };
    });
  }

  useGameSession({
    isSetup,
    isResult: !isSetup && winnerPlayer !== null,
    onEnd: endGameEarly,
    onReplaySame: () => startGame(lastFirstPlayerMode),
    onReplaySettings: resetToSetup,
  });

  function handlePass(playerId) {
    if (isSetup) return;

    setGame((prev) => {
      if (prev.winner !== null) return prev;
      if (prev.currentPlayer !== playerId) return prev;
      if (prev.actionsLeft <= 0) return prev;

      const nextState = {
        ...prev,
        selectedCardId: null,
        selectedBoardIndex: null,
        actionsLeft: 0,
      };

      return advanceTurn(nextState);
    });
  }

  function selectCard(playerId, cardId) {
    if (isSetup) return;
    if (playerId !== game.currentPlayer) return;
    if (game.actionsLeft <= 0) return;

    setGame((prev) => ({
      ...prev,
      selectedCardId: prev.selectedCardId === cardId ? null : cardId,
      selectedBoardIndex: null,
    }));
  }

  function selectBoard(index) {
    if (isSetup) return;
    if (game.phase !== 'main') return;
    if (game.actionsLeft <= 0) return;

    setGame((prev) => ({
      ...prev,
      selectedCardId: null,
      selectedBoardIndex: prev.selectedBoardIndex === index ? null : index,
    }));
  }

  function summonCard(index) {
    if (!currentSelectedCard) return;

    const summonZone = getSummonZone(game.currentPlayer);

    if (!summonZone.includes(index)) return;
    if (game.board[index]) return;

    setGame((prev) => {
      const nextBoard = [...prev.board];

      nextBoard[index] = {
        ...currentSelectedCard,
        owner: prev.currentPlayer,
      };

      const nextPlayers = [...prev.players];

      nextPlayers[prev.currentPlayer] = {
        ...nextPlayers[prev.currentPlayer],
        hand: nextPlayers[prev.currentPlayer].hand.filter(
          (card) => card.id !== currentSelectedCard.id
        ),
      };

      const nextState = {
        ...prev,
        board: nextBoard,
        players: nextPlayers,
        selectedCardId: null,
        selectedBoardIndex: null,
        actionsLeft: prev.actionsLeft - 1,
        summonLockedIds: [...prev.summonLockedIds, currentSelectedCard.id],
      };

      const winner = checkWinner(nextState, prev.currentPlayer);

      if (winner !== null) {
        return {
          ...nextState,
          winner,
        };
      }

      if (nextState.actionsLeft <= 0) {
        return advanceTurn(nextState);
      }

      return nextState;
    });
  }

  function moveCard(from, to) {
    const source = game.board[from];
    const target = game.board[to];

    if (!source) return;
    if (source.owner !== game.currentPlayer) return;
    if (game.summonLockedIds.includes(source.id)) return;

    const movedCount = game.movedCardCounts[source.id] ?? 0;
    if (movedCount >= maxMoveCountPerCard) return;

    const moveTargetIndexes = getMoveTargetIndexes(from, game.currentPlayer, source);
    if (!moveTargetIndexes.includes(to)) return;

    setGame((prev) => {
      const nextBoard = [...prev.board];

      if (!target) {
        nextBoard[to] = source;
        nextBoard[from] = null;
      } else if (target.owner !== prev.currentPlayer) {
        const result = resolveBattle(source, target);

        if (result === 'attacker') {
          nextBoard[to] = source;
          nextBoard[from] = null;
        } else if (result === 'defender') {
          nextBoard[from] = null;
        } else {
          nextBoard[from] = null;
          nextBoard[to] = null;
        }
      } else {
        return prev;
      }

      const nextMovedCardCounts = {
        ...prev.movedCardCounts,
        [source.id]: (prev.movedCardCounts[source.id] ?? 0) + 1,
      };

      const nextState = {
        ...prev,
        board: nextBoard,
        selectedBoardIndex: null,
        actionsLeft: prev.actionsLeft - 1,
        movedCardCounts: nextMovedCardCounts,
      };

      const winner = checkWinner(nextState, prev.currentPlayer);

      if (winner !== null) {
        return {
          ...nextState,
          winner,
        };
      }

      if (nextState.actionsLeft <= 0) {
        return advanceTurn(nextState);
      }

      return nextState;
    });
  }

  function handleBoardClick(index) {
    if (isSetup) return;

    const cell = game.board[index];

    if (game.actionsLeft <= 0) return;

    if (currentSelectedCard) {
      summonCard(index);
      return;
    }

    if (
      game.selectedBoardIndex !== null &&
      game.selectedBoardIndex !== index
    ) {
      moveCard(game.selectedBoardIndex, index);
      return;
    }

    if (
      cell &&
      cell.owner === game.currentPlayer &&
      !game.summonLockedIds.includes(cell.id) &&
      (game.movedCardCounts[cell.id] ?? 0) < maxMoveCountPerCard &&
      canMoveForward(index, game.currentPlayer, game.board)
    ) {
      selectBoard(index);
    }
  }

  if (isSetup && !setupDone) {
    return (
      <GameSetup
        title="オープンレギオン"
        eyebrow="OPEN LEGION"
        description="2人専用の陣取りカードバトルです。プレイヤー名を設定してください。"
        playerNames={playerNames}
        onPlayerNamesChange={setPlayerNames}
        minPlayers={2}
        maxPlayers={2}
        onStart={completeSetup}
        startLabel="先攻選択へ"
      />
    );
  }

  if (isSetup && setupDone) {
    return (
      <div className="game-stack open-legion-game">
        <div className="open-legion-start-panel">
          <p className="eyebrow">OPEN LEGION</p>

          <h2>先攻を選択</h2>

          <p>
            どちらのプレイヤーから始めるか選んでください。
          </p>

          {randomResult ? (
            <div className="open-legion-start-result">
              {randomResult}
            </div>
          ) : null}

          <div className="open-legion-start-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => startGame('player1')}
            >
              {playerNames[0]}から
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => startGame('player2')}
            >
              {playerNames[1]}から
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => startGame('random')}
            >
              ランダムに
            </button>
          </div>

          <button
            type="button"
            className="secondary-btn large-btn"
            onClick={() => setSetupDone(false)}
          >
            名前設定へ戻る
          </button>
        </div>
      </div>
    );
  }

  if (winnerPlayer) {
    return (
      <div className="game-stack open-legion-game">
        <div className="screen-card result-card">
          <p className="eyebrow">GAME OVER</p>

          <h2>{winnerPlayer.name} WIN</h2>

          <p>
            相手陣地を{winOccupyCount}マス以上占領しました。
          </p>

          <div className="open-legion-result-board">
            {game.board.map((cell, index) => {
              const isOccupied =
                cell &&
                getEnemySummonZone(cell.owner).includes(index);

              return (
                <div
                  key={index}
                  className={[
                    "open-legion-cell",
                    isOccupied ? "occupied" : "",
                  ].join(" ")}
                >
                  {cell ? (
                    <>
                      <CardFace
                        card={cell}
                        rotateForOwner={cell.owner === 1}
                      />

                      {isOccupied && (
                        <span className="open-legion-flag">
                          🚩
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="open-legion-empty">
                      +
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={resetToSetup}
          >
            もう一度遊ぶ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="game-stack open-legion-game">
      <div className="open-legion-table">
        <PlayerArea
          player={game.players[1]}
          playerId={1}
          isTop
          isCurrent={game.currentPlayer === 1}
          selectedCardId={game.selectedCardId}
          onSelectCard={selectCard}
        />

        <div className="open-legion-center">
          <SuitAffinity
            flipped
            onPass={() => handlePass(1)}
            disabled={game.currentPlayer !== 1}
            actionsLeft={game.currentPlayer === 1 ? game.actionsLeft : 0}
            actionsMax={game.currentPlayer === 1 ? game.actionsMax : 3}
            isCurrent={game.currentPlayer === 1}
          />

          <div className="open-legion-board">
            {game.board.map((cell, index) => {
              const isSummonTarget =
                currentSelectedCard &&
                getSummonZone(game.currentPlayer).includes(index) &&
                !cell;

              const isMoveTarget =
                game.selectedBoardIndex !== null &&
                currentMoveTargetIndexes.includes(index);

              const isOccupied =
                cell &&
                getEnemySummonZone(cell.owner).includes(index);

              return (
                <button
                  key={index}
                  type="button"
                  className={[
                    'open-legion-cell',
                    game.selectedBoardIndex === index ? 'selected' : '',
                    isSummonTarget ? 'summon-target' : '',
                    isMoveTarget ? 'move-target' : '',
                    isOccupied ? 'occupied' : '',
                  ].join(' ')}
                  onClick={() => handleBoardClick(index)}
                >
                  {cell ? (
                    <>
                      <CardFace
                        card={cell}
                        rotateForOwner={cell.owner === 1}
                      />

                      {isOccupied ? (
                        <span className="open-legion-flag">
                          🚩
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span className="open-legion-empty">
                      +
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <SuitAffinity
            onPass={() => handlePass(0)}
            disabled={game.currentPlayer !== 0}
            actionsLeft={game.currentPlayer === 0 ? game.actionsLeft : 0}
            actionsMax={game.currentPlayer === 0 ? game.actionsMax : 3}
            isCurrent={game.currentPlayer === 0}
          />
        </div>

        <PlayerArea
          player={game.players[0]}
          playerId={0}
          isCurrent={game.currentPlayer === 0}
          selectedCardId={game.selectedCardId}
          onSelectCard={selectCard}
        />
      </div>
    </div>
  );
}

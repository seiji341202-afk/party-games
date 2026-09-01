import { useMemo, useState } from 'react';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import { normalizeNames } from '../../utils/normalize';
import './StoneBridgeGame.css';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;
const BRIDGE_LENGTH = 50;
const GOAL_BONUS = 10;

function shuffle(array) {
  const copied = [...array];

  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }

  return copied;
}

function buildIncomingNames(appPlayers = [], playerCount) {
  const count = Math.min(
    MAX_PLAYERS,
    Math.max(MIN_PLAYERS, Number(playerCount) || appPlayers.length || 4),
  );

  return Array.from({ length: count }, (_, index) => {
    const name = appPlayers[index]?.name?.trim();
    return name || `プレイヤー${index + 1}`;
  });
}

function buildPlayers(names) {
  return names.map((name, index) => ({
    id: index + 1,
    name,
    score: 0,
  }));
}

function createBrokenBlocks() {
  const brokenCount = Math.floor(Math.random() * 11) + 2;
  const candidates = Array.from(
    { length: BRIDGE_LENGTH - 1 },
    (_, index) => index + 1,
  );

  return shuffle(candidates)
    .slice(0, brokenCount)
    .sort((a, b) => a - b);
}

function getRanking(players) {
  return [...players].sort((a, b) => b.score - a.score);
}

function getVisibleBridgeCells(currentPosition, revealedBrokenBlocks) {
  const displayPosition = Math.max(1, currentPosition);
  const center = Math.max(5, Math.min(BRIDGE_LENGTH - 4, displayPosition));
  const rangeStart = center - 4;
  const rangeEnd = center + 4;

  const cells = Array.from({ length: 9 }, (_, index) => {
    const cellNumber = rangeStart + index;

    return {
      number: cellNumber,
      isCurrent: cellNumber === displayPosition,
      isPassed: cellNumber < currentPosition,
      isBroken: revealedBrokenBlocks.includes(cellNumber),
    };
  });

  return {
    cells,
    rangeStart,
    rangeEnd,
  };
}

export function StoneBridgeGame({
  players: appPlayers = [],
  playerCount,
}) {
  const incomingNames = useMemo(
    () => buildIncomingNames(appPlayers, playerCount),
    [appPlayers, playerCount],
  );

  const [screen, setScreen] = useState('setup');
  const [setupPlayerNames, setSetupPlayerNames] = useState(incomingNames);

  const [players, setPlayers] = useState([]);
  const [brokenBlocks, setBrokenBlocks] = useState([]);
  const [revealedBrokenBlocks, setRevealedBrokenBlocks] = useState([]);

  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);

  const [bridgePosition, setBridgePosition] = useState(0);
  const [turnStartPosition, setTurnStartPosition] = useState(0);
  const [currentPosition, setCurrentPosition] = useState(0);
  const [temporaryScore, setTemporaryScore] = useState(0);

  const [message, setMessage] = useState('');
  const [lastEvent, setLastEvent] = useState(null);
  const [winnerNames, setWinnerNames] = useState([]);

  const currentPlayer = players[currentPlayerIndex];

  const visibleBridge = getVisibleBridgeCells(
    currentPosition,
    revealedBrokenBlocks,
  );

  function startGame() {
    const names = normalizeNames(setupPlayerNames, setupPlayerNames.length);
    const nextPlayers = buildPlayers(names);

    setPlayers(nextPlayers);
    setBrokenBlocks(createBrokenBlocks());
    setRevealedBrokenBlocks([]);

    setCurrentPlayerIndex(0);

    setBridgePosition(0);
    setTurnStartPosition(0);
    setCurrentPosition(0);
    setTemporaryScore(0);

    setMessage(`${nextPlayers[0].name}さんの番です。1マス目から進みます。`);
    setLastEvent(null);
    setWinnerNames([]);

    setScreen('play');
  }

  function restartGame() {
    startGame();
  }

  function goToSetup() {
    setScreen('setup');
    setSetupPlayerNames(incomingNames);
    setPlayers([]);
    setBrokenBlocks([]);
    setRevealedBrokenBlocks([]);
    setCurrentPlayerIndex(0);
    setBridgePosition(0);
    setTurnStartPosition(0);
    setCurrentPosition(0);
    setTemporaryScore(0);
    setMessage('');
    setLastEvent(null);
    setWinnerNames([]);
  }

  function startNextPlayer(nextPlayers, nextBridgePosition) {
    const nextIndex = (currentPlayerIndex + 1) % nextPlayers.length;
    const nextPlayer = nextPlayers[nextIndex];

    setPlayers(nextPlayers);
    setCurrentPlayerIndex(nextIndex);

    setBridgePosition(nextBridgePosition);
    setTurnStartPosition(nextBridgePosition);
    setCurrentPosition(nextBridgePosition);
    setTemporaryScore(0);

    const nextStartCell =
      nextBridgePosition >= BRIDGE_LENGTH ? BRIDGE_LENGTH : nextBridgePosition + 1;

    setMessage(
      `${nextPlayer.name}さんの番です。${nextStartCell}マス目から進みます。`,
    );
  }

  function finishGame(nextPlayers, goalPlayerName) {
    const ranking = getRanking(nextPlayers);
    const topScore = ranking[0]?.score ?? 0;
    const winners = ranking.filter((player) => player.score === topScore);

    setPlayers(nextPlayers);
    setWinnerNames(winners.map((player) => player.name));
    setMessage(`${goalPlayerName}さんがゴールしました！`);
    setScreen('final');
  }

  function moveForward() {
    if (!currentPlayer) return;

    const nextPosition = currentPosition + 1;

    if (nextPosition >= BRIDGE_LENGTH) {
      const nextPlayers = players.map((player, index) =>
        index === currentPlayerIndex
          ? {
              ...player,
              score: player.score + temporaryScore + GOAL_BONUS,
            }
          : player,
      );

      setBridgePosition(BRIDGE_LENGTH);
      setCurrentPosition(BRIDGE_LENGTH);

      setLastEvent({
        type: 'goal',
        title: 'ゴール！',
        text: `${currentPlayer.name}さんが50マス目に到達！仮得点${temporaryScore}点とゴールボーナス+${GOAL_BONUS}点を獲得しました。`,
      });

      finishGame(nextPlayers, currentPlayer.name);
      return;
    }

    if (brokenBlocks.includes(nextPosition)) {
      const nextBridgePosition = Math.min(nextPosition + 1, BRIDGE_LENGTH);
      const nextPlayers = [...players];

      setRevealedBrokenBlocks((prev) => [...new Set([...prev, nextPosition])]);

      setLastEvent({
        type: 'break',
        title: 'バキッ！',
        text: `${nextPosition}マス目が崩れました。このターンの獲得点は0点です。共通コマは${nextBridgePosition}マス目へ進みます。`,
      });

      startNextPlayer(nextPlayers, nextBridgePosition);
      return;
    }

    setBridgePosition(nextPosition);
    setCurrentPosition(nextPosition);
    setTemporaryScore((prev) => prev + 1);
    setLastEvent({
      type: 'safe',
      title: 'セーフ！',
      text: `${nextPosition}マス目に進みました。仮得点+1点！`,
    });
  }

  function stopTurn() {
    if (!currentPlayer) return;

    const nextPlayers = players.map((player, index) =>
      index === currentPlayerIndex
        ? {
            ...player,
            score: player.score + temporaryScore,
          }
        : player,
    );

    setLastEvent({
      type: 'stop',
      title: '慎重に撤退！',
      text: `${currentPlayer.name}さんは${temporaryScore}点を確定しました。共通コマは${currentPosition}マス目で止まります。`,
    });

    startNextPlayer(nextPlayers, currentPosition);
  }

  function endGameEarly() {
    const ranking = getRanking(players);
    const topScore = ranking[0]?.score ?? 0;
    setWinnerNames(ranking.filter((player) => player.score === topScore).map((player) => player.name));
    setMessage('ゲームを途中終了しました。');
    setScreen('final');
  }

  useGameSession({
    isSetup: screen === 'setup',
    isResult: screen === 'final',
    onEnd: endGameEarly,
    onReplaySame: restartGame,
    onReplaySettings: goToSetup,
  });

  if (screen === 'setup') {
    return (
      <GameSetup
        title="石橋は叩いてなんぼ"
        eyebrow="STONE BRIDGE"
        description="共通の50マスの橋を、全員で1つのコマを進めて渡るチキンレースゲームです。"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={MIN_PLAYERS}
        maxPlayers={MAX_PLAYERS}
        onStart={startGame}
        startLabel="ゲーム開始"
      />
    );
  }

  if (screen === 'final') {
    const ranking = getRanking(players);

    return (
      <div className="stone-bridge-game game-stack">
        <section className="screen-card stone-bridge-card stone-bridge-final-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="stone-bridge-winner-box">
            <span>勝者</span>
            <strong>{winnerNames.join('、')}</strong>
          </div>

          <div className="stone-bridge-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="stone-bridge-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button type="button" className="primary-btn" onClick={restartGame}>
              もう一度遊ぶ
            </button>

            <button type="button" className="secondary-btn" onClick={goToSetup}>
              設定へ戻る
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="stone-bridge-game game-stack">
      <section className="screen-card stone-bridge-card">
        <p className="eyebrow">STONE BRIDGE</p>
        <h2>{currentPlayer?.name}さんの番</h2>

        <p className="stone-bridge-lead">{message}</p>

        <div className="stone-bridge-status-grid">
          <div>
            <span>共通コマ位置</span>
            <strong>{currentPosition} / {BRIDGE_LENGTH}</strong>
          </div>

          <div>
            <span>このターン</span>
            <strong>{temporaryScore}点</strong>
          </div>

          <div>
            <span>あなたの合計</span>
            <strong>{currentPlayer?.score ?? 0}点</strong>
          </div>

          <div>
            <span>ターン開始位置</span>
            <strong>{turnStartPosition}マス目</strong>
          </div>
        </div>

        <div className="stone-bridge-map">
          <div className="stone-bridge-map-sky">
            <div className="stone-bridge-sign start">START</div>
            <div className="stone-bridge-sign goal">GOAL</div>

            <div className="stone-bridge-bridge">
              {visibleBridge.cells.map((cell) => (
                <div
                  key={cell.number}
                  className={[
                    'stone-bridge-tile',
                    cell.isCurrent ? 'current' : '',
                    cell.isPassed ? 'passed' : '',
                    cell.isBroken ? 'broken' : '',
                  ].join(' ')}
                >
                  {cell.isCurrent ? (
                    <span className="stone-bridge-walker">🚶</span>
                  ) : null}

                  <span className="stone-bridge-tile-number">
                    {cell.isBroken ? '×' : cell.number}
                  </span>
                </div>
              ))}
            </div>

            <div className="stone-bridge-range">
              {visibleBridge.rangeStart}〜{visibleBridge.rangeEnd}
              マス目を表示中
            </div>
          </div>
        </div>

        {lastEvent ? (
          <div className={`stone-bridge-event ${lastEvent.type}`}>
            <strong>{lastEvent.title}</strong>
            <p>{lastEvent.text}</p>
          </div>
        ) : null}

        <div className="stone-bridge-score-list">
          {players.map((player, index) => (
            <div
              key={player.id}
              className={[
                'stone-bridge-score-row',
                index === currentPlayerIndex ? 'current' : '',
              ].join(' ')}
            >
              <span>{index + 1}番手</span>
              <strong>{player.name}</strong>
              <em>{player.score}点</em>
            </div>
          ))}
        </div>

        <div className="stone-bridge-actions">
          <button
            type="button"
            className="primary-btn large-btn"
            onClick={moveForward}
          >
            進む
          </button>

          <button
            type="button"
            className="secondary-btn large-btn"
            onClick={stopTurn}
            disabled={temporaryScore <= 0}
          >
            やめる
          </button>
        </div>
      </section>
    </div>
  );
}

export default StoneBridgeGame;

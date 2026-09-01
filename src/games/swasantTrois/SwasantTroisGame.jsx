import { useEffect, useMemo, useState } from 'react';
import './SwasantTroisGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import {
  normalizeNames,
  parseWholeNumber,
} from '../../utils/normalize';

const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function rankToValue(rank) {
  if (rank === 'A') return 1;
  if (['J', 'Q', 'K'].includes(rank)) return 10;
  return Number(rank);
}

function shuffle(array) {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function buildDeck() {
  const deck = [];

  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({
        id: `${suit}-${rank}-${Math.random().toString(36).slice(2, 8)}`,
        suit,
        rank,
        value: rankToValue(rank),
      });
    }
  }

  return shuffle(deck);
}

function buildIncomingNames(appPlayers = [], playerCount) {
  const parsedCount = Number(playerCount);
  const fallbackCount = appPlayers.length || 2;
  const count = Math.min(
    8,
    Math.max(2, Number.isInteger(parsedCount) ? parsedCount : fallbackCount),
  );

  return Array.from({ length: count }, (_, index) => {
    const name = appPlayers[index]?.name?.trim();
    return name || `プレイヤー${index + 1}`;
  });
}

function buildPlayers(playerCount, playerNames = []) {
  return Array.from({ length: playerCount }, (_, index) => ({
    id: index + 1,
    name: playerNames[index] || `プレイヤー${index + 1}`,
    isPassed: false,
    isOut: false,
    isPredicting: false,
    predictionFailed: false,
    cards: [],
  }));
}

function nextAlivePlayerIndex(players, currentIndex) {
  let steps = 0;
  let index = currentIndex;

  while (steps < players.length) {
    index = (index + 1) % players.length;

    if (!players[index].isPassed && !players[index].isOut) {
      return index;
    }

    steps += 1;
  }

  return currentIndex;
}

function countAlive(players) {
  return players.filter((player) => !player.isPassed && !player.isOut).length;
}

function buildRankingAfterBurst(players, loserIndex) {
  const loser = players[loserIndex];
  const activeRankedPlayers = [];
  const retiredPlayers = [];

  for (let step = 1; step < players.length; step += 1) {
    const index = (loserIndex + step) % players.length;
    const player = players[index];

    if (player.isPassed) {
      retiredPlayers.push(player);
    } else if (!player.isOut) {
      activeRankedPlayers.push(player);
    }
  }

  const ranking = activeRankedPlayers.map((player, index) => ({
    rank: index + 1,
    names: [player.name],
    type: 'normal',
    label: `${index + 1}位`,
  }));

  if (retiredPlayers.length > 0) {
    const retiredRank = activeRankedPlayers.length + 1;

    ranking.push({
      rank: retiredRank,
      names: retiredPlayers.map((player) => player.name),
      type: 'passed',
      label: `${retiredRank}位 同率`,
    });
  }

  const loserRank = activeRankedPlayers.length + (retiredPlayers.length > 0 ? 2 : 1);

  ranking.push({
    rank: loserRank,
    names: [loser.name],
    type: 'loser',
    label: `${loserRank}位`,
  });

  return ranking;
}

function buildRankingAfterPredictionSuccess(players, predictorIndex, loserIndex) {
  const predictor = players[predictorIndex];
  const loser = players[loserIndex];
  const ranking = [];

  ranking.push({
    rank: 1,
    names: [predictor.name],
    type: 'normal',
    label: '1位',
  });

  let rank = 2;

  for (let step = 1; step < players.length; step += 1) {
    const index = (predictorIndex + step) % players.length;
    const player = players[index];

    if (index === loserIndex || index === predictorIndex) continue;
    if (player.isOut) continue;
    if (player.isPassed) continue;

    ranking.push({
      rank,
      names: [player.name],
      type: 'normal',
      label: `${rank}位`,
    });

    rank += 1;
  }

  const retiredPlayers = players.filter(
    (player, index) =>
      index !== predictorIndex &&
      index !== loserIndex &&
      player.isPassed &&
      !player.isOut,
  );

  if (retiredPlayers.length > 0) {
    ranking.push({
      rank,
      names: retiredPlayers.map((player) => player.name),
      type: 'passed',
      label: `${rank}位 同率`,
    });

    rank += 1;
  }

  ranking.push({
    rank,
    names: [loser.name],
    type: 'loser',
    label: `${rank}位`,
  });

  return ranking;
}

function buildRankingAfterPredictionFailure(players) {
  const activePlayers = players.filter((player) => !player.isPassed && !player.isOut);
  const retiredPlayers = players.filter((player) => player.isPassed && !player.isOut);
  const outPlayers = players.filter((player) => player.isOut);

  const ranking = [];

  if (activePlayers.length > 0) {
    ranking.push({
      rank: 1,
      names: activePlayers.map((player) => player.name),
      type: 'normal',
      label: activePlayers.length > 1 ? '1位 同率' : '1位',
    });
  }

  if (retiredPlayers.length > 0) {
    const retiredRank = ranking.length > 0 ? 2 : 1;

    ranking.push({
      rank: retiredRank,
      names: retiredPlayers.map((player) => player.name),
      type: 'passed',
      label: `${retiredRank}位 同率`,
    });
  }

  if (outPlayers.length > 0) {
    const outRank = ranking.length + 1;

    ranking.push({
      rank: outRank,
      names: outPlayers.map((player) => player.name),
      type: 'loser',
      label: `${outRank}位 同率`,
    });
  }

  return ranking;
}

function freshGameState(playerCount, limitNumber, playerNames = [], phase = 'turnStart') {
  return {
    phase,
    playerCount,
    limitN: limitNumber,
    players: buildPlayers(playerCount, playerNames),
    deck: buildDeck(),
    discard: [],
    declaredTotal: 0,
    realTotal: 0,
    turnLog: [],
    currentPlayerIndex: 0,
    currentCard: null,
    declaredInput: '',
    winner: null,
    loser: null,
    ranking: [],
    pendingPrediction: null,
    resultMessage: '',
  };
}

function validateSettings(playerCountText, limitText) {
  const playerCount = parseWholeNumber(playerCountText);
  const limitNumber = parseWholeNumber(limitText);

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

  if (limitNumber === null) {
    return {
      ok: false,
      message: '上限数を入力してください。',
    };
  }

  if (limitNumber < 5 || limitNumber > 400) {
    return {
      ok: false,
      message: '上限数は5以上400以下で入力してください。',
    };
  }

  return {
    ok: true,
    playerCount,
    limitNumber,
    message: '',
  };
}

function getPipPattern(value) {
  if (value === 1) return 'pip-a';
  if (value === 2) return 'pip-2';
  if (value === 3) return 'pip-3';
  if (value === 4) return 'pip-4';
  if (value === 5) return 'pip-5';
  if (value === 6) return 'pip-6';
  if (value === 7) return 'pip-7';
  if (value === 8) return 'pip-8';
  if (value === 9) return 'pip-9';
  return 'pip-face';
}

function getPlayerStatusLabel(player) {
  if (player.isOut) return '敗北';
  if (player.predictionFailed) return '予想失敗';
  if (player.isPredicting) return '超過予想中';
  if (player.isPassed) return 'リタイア';
  return '参加中';
}

function StatCard({ label, value, note, highlight = false }) {
  return (
    <div className={`stat-card ${highlight ? 'swasant-declared-stat' : ''}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {note ? <span className="stat-note">{note}</span> : null}
    </div>
  );
}

export function SwasantTroisGame({ players: appPlayers = [], playerCount }) {
  const incomingNames = useMemo(
    () => buildIncomingNames(appPlayers, playerCount),
    [appPlayers, playerCount],
  );

  const [setupLimitN, setSetupLimitN] = useState('63');
  const [setupPlayerNames, setSetupPlayerNames] = useState(incomingNames);
  const [setupError, setSetupError] = useState('');
  const [isDrawing, setIsDrawing] = useState(false);
  const [game, setGame] = useState(() =>
    freshGameState(incomingNames.length, 400, incomingNames, 'setup'),
  );

  const currentPlayer = game.players[game.currentPlayerIndex];

  useEffect(() => {
    if (game.phase !== 'setup') return;

    setSetupPlayerNames(incomingNames);
    setGame((prev) => ({
      ...prev,
      playerCount: incomingNames.length,
      players: buildPlayers(incomingNames.length, incomingNames),
      currentPlayerIndex: 0,
      currentCard: null,
      declaredInput: '',
      pendingPrediction: null,
    }));
  }, [incomingNames, game.phase]);

  const updateLimitNumber = (value) => {
    setSetupLimitN(value);
    setSetupError('');
  };

  const goToSetup = () => {
    setSetupError('');
    setGame((prev) => ({
      ...prev,
      phase: 'setup',
      currentCard: null,
      declaredInput: '',
      pendingPrediction: null,
    }));
  };

  const startWithSettings = () => {
    const validation = validateSettings(String(setupPlayerNames.length), setupLimitN);

    if (!validation.ok) {
      setSetupError(validation.message);
      return;
    }

    const normalizedNames = normalizeNames(setupPlayerNames, validation.playerCount);

    setSetupError('');
    setGame(
      freshGameState(
        validation.playerCount,
        validation.limitNumber,
        normalizedNames,
        'turnStart',
      ),
    );
  };

  const restartGame = () => {
    const validation = validateSettings(String(setupPlayerNames.length), setupLimitN);

    if (!validation.ok) {
      setSetupError(validation.message);
      setGame((prev) => ({
        ...prev,
        phase: 'setup',
      }));
      return;
    }

    const normalizedNames = normalizeNames(setupPlayerNames, validation.playerCount);

    setSetupError('');
    setGame(
      freshGameState(
        validation.playerCount,
        validation.limitNumber,
        normalizedNames,
        'turnStart',
      ),
    );
  };

  const endGameEarly = () => {
    setGame((prev) => ({
      ...prev,
      ranking: prev.players.map((player, index) => ({
        rank: index + 1,
        names: [player.name],
        type: player.isOut ? 'loser' : player.isPassed ? 'passed' : 'normal',
        label: `${index + 1}位`,
      })),
      resultMessage: 'ゲームを途中終了しました。現在の手番順で結果を表示します。',
      phase: 'result',
    }));
  };

  useGameSession({
    isSetup: game.phase === 'setup',
    isResult: game.phase === 'result',
    onEnd: endGameEarly,
    onReplaySame: restartGame,
    onReplaySettings: goToSetup,
  });

  const drawOne = () => {
    if (isDrawing) return;

    setIsDrawing(true);

    window.setTimeout(() => {
      setGame((prev) => {
        let nextDeck = [...prev.deck];
        let nextDiscard = [...prev.discard];

        if (nextDeck.length === 0) {
          nextDeck = shuffle(nextDiscard);
          nextDiscard = [];
        }

        if (nextDeck.length === 0) {
          return prev;
        }

        const [card, ...restDeck] = nextDeck;

        return {
          ...prev,
          deck: restDeck,
          discard: nextDiscard,
          currentCard: card,
          declaredInput: String(card.value),
          phase: 'cardReveal',
        };
      });

      setIsDrawing(false);
    }, 800);
  };

  const predictNextBurst = () => {
    setGame((prev) => {
      if (prev.pendingPrediction) return prev;

      const predictorIndex = prev.currentPlayerIndex;
      const targetIndex = nextAlivePlayerIndex(prev.players, predictorIndex);

      if (targetIndex === predictorIndex) return prev;

      const predictor = prev.players[predictorIndex];
      const target = prev.players[targetIndex];

      const updatedPlayers = prev.players.map((player, index) => {
        if (index !== predictorIndex) return player;

        return {
          ...player,
          isPassed: true,
          isPredicting: true,
          predictionFailed: false,
        };
      });

      return {
        ...prev,
        players: updatedPlayers,
        currentPlayerIndex: targetIndex,
        pendingPrediction: {
          predictorIndex,
          predictorName: predictor.name,
          targetIndex,
          targetName: target.name,
        },
        currentCard: null,
        declaredInput: '',
        phase: 'turnStart',
      };
    });
  };

  const confirmDeclaration = () => {
    const declaredValue = Number(game.declaredInput);

    if (
      !Number.isFinite(declaredValue) ||
      declaredValue < 1 ||
      declaredValue > 10 ||
      !game.currentCard
    ) {
      return;
    }

    setGame((prev) => {
      const current = prev.players[prev.currentPlayerIndex];
      const actualValue = prev.currentCard.value;
      const newDeclaredTotal = prev.declaredTotal + declaredValue;
      const newRealTotal = prev.realTotal + actualValue;

      const prediction = prev.pendingPrediction;
      const isPredictionTarget =
        prediction && prediction.targetIndex === prev.currentPlayerIndex;

      const newLogEntry = {
        turn: prev.turnLog.length + 1,
        playerName: current.name,
        declaredValue,
        actualValue,
        declaredTotalAfter: newDeclaredTotal,
        realTotalAfter: newRealTotal,
        predictionText: isPredictionTarget
          ? `${prediction.predictorName}が「次で超える」と予想`
          : '',
      };

      const updatedPlayers = prev.players.map((player, index) => {
        if (index !== prev.currentPlayerIndex) return player;

        return {
          ...player,
          cards: [...player.cards, { ...prev.currentCard, declaredValue }],
        };
      });

      if (newRealTotal > prev.limitN) {
        const outPlayers = updatedPlayers.map((player, index) => {
          if (index === prev.currentPlayerIndex) {
            return {
              ...player,
              isOut: true,
            };
          }

          if (prediction && index === prediction.predictorIndex) {
            return {
              ...player,
              isPredicting: false,
            };
          }

          return player;
        });

        if (isPredictionTarget) {
          return {
            ...prev,
            players: outPlayers,
            discard: [...prev.discard, prev.currentCard],
            declaredTotal: newDeclaredTotal,
            realTotal: newRealTotal,
            turnLog: [...prev.turnLog, newLogEntry],
            currentCard: null,
            declaredInput: '',
            loser: current.name,
            winner: prediction.predictorName,
            ranking: buildRankingAfterPredictionSuccess(
              outPlayers,
              prediction.predictorIndex,
              prev.currentPlayerIndex,
            ),
            pendingPrediction: null,
            resultMessage: `${prediction.predictorName}の予想成功！ ${current.name}が上限を超えました。`,
            phase: 'result',
          };
        }

        return {
          ...prev,
          players: outPlayers,
          discard: [...prev.discard, prev.currentCard],
          declaredTotal: newDeclaredTotal,
          realTotal: newRealTotal,
          turnLog: [...prev.turnLog, newLogEntry],
          currentCard: null,
          declaredInput: '',
          loser: current.name,
          winner: null,
          ranking: buildRankingAfterBurst(outPlayers, prev.currentPlayerIndex),
          pendingPrediction: null,
          resultMessage: `${current.name}が上限を超えました。`,
          phase: 'result',
        };
      }

      if (isPredictionTarget) {
        const failedPlayers = updatedPlayers.map((player, index) => {
          if (index !== prediction.predictorIndex) return player;

          return {
            ...player,
            isPredicting: false,
            predictionFailed: true,
            isPassed: true,
          };
        });

        const aliveCount = countAlive(failedPlayers);

        if (aliveCount <= 1) {
          return {
            ...prev,
            players: failedPlayers,
            discard: [...prev.discard, prev.currentCard],
            declaredTotal: newDeclaredTotal,
            realTotal: newRealTotal,
            turnLog: [...prev.turnLog, newLogEntry],
            currentCard: null,
            declaredInput: '',
            loser: prediction.predictorName,
            ranking: buildRankingAfterPredictionFailure(failedPlayers),
            pendingPrediction: null,
            resultMessage: `${prediction.predictorName}の予想失敗。次のカードでは上限を超えませんでした。`,
            phase: 'result',
          };
        }

        return {
          ...prev,
          players: failedPlayers,
          discard: [...prev.discard, prev.currentCard],
          declaredTotal: newDeclaredTotal,
          realTotal: newRealTotal,
          turnLog: [...prev.turnLog, newLogEntry],
          currentCard: null,
          declaredInput: '',
          currentPlayerIndex: nextAlivePlayerIndex(failedPlayers, prev.currentPlayerIndex),
          pendingPrediction: null,
          resultMessage: `${prediction.predictorName}の予想失敗。リタイア扱いになりました。`,
          phase: 'turnStart',
        };
      }

      return {
        ...prev,
        players: updatedPlayers,
        discard: [...prev.discard, prev.currentCard],
        declaredTotal: newDeclaredTotal,
        realTotal: newRealTotal,
        turnLog: [...prev.turnLog, newLogEntry],
        currentCard: null,
        declaredInput: '',
        currentPlayerIndex: nextAlivePlayerIndex(updatedPlayers, prev.currentPlayerIndex),
        phase: 'turnStart',
      };
    });
  };

  if (game.phase === 'setup') {
    return (
      <GameSetup
        title="ゲーム設定"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={2}
        maxPlayers={8}
        errorMessage={setupError}
        onStart={startWithSettings}
        startLabel="ゲーム開始"
      >
        <label>
          <span>上限数</span>
          <input
            type="text"
            inputMode="numeric"
            value={setupLimitN}
            onChange={(event) => updateLimitNumber(event.target.value)}
            placeholder="5〜400"
          />
        </label>
      </GameSetup>
    );
  }

  return (
    <div className="game-stack swasant-trois-game">
      <div className="stats-grid swasant-stats-grid">
        <StatCard
          label="宣言合計"
          value={game.declaredTotal}
          note={`上限 ${game.limitN}`}
          highlight
        />
      </div>

      <div className="screen-card emphasis-card swasant-turn-card">
        <p className="eyebrow">YOUR TURN</p>

        <div className="turn-badge">
          ♠ あなたのターン ♠
        </div>

        <h3>{currentPlayer?.name ?? 'ゲーム終了'}</h3>

        {game.pendingPrediction ? (
          <p className="muted">
            {game.pendingPrediction.predictorName}が
            「次のカードで超える」と予想中。
            {game.pendingPrediction.targetName}さんはカードを引いてください。
          </p>
        ) : null}

        {game.resultMessage && game.phase !== 'result' ? (
          <p className="muted">{game.resultMessage}</p>
        ) : null}
      </div>

      {game.phase !== 'result' ? (
        <div className="screen-card">
          {game.phase === 'turnStart' && (
            <div className="game-stack">
              <div
                className={`swasant-deck-card ${isDrawing ? 'drawing' : ''}`}
                onClick={drawOne}
                role="button"
              >
                <div className="deck-inner">
                  {isDrawing ? (
                    <>
                      <span className="deck-question">?</span>
                      <small>カードを引いています...</small>
                    </>
                  ) : (
                    <>
                      <span className="deck-title">🂠</span>
                      <strong>山札</strong>
                      <small>タップして1枚引く</small>
                    </>
                  )}
                </div>
              </div>

              <div className="button-row">
                {!game.pendingPrediction ? (
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={predictNextBurst}
                  >
                    次のカードで超えると予想する
                  </button>
                ) : null}

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={goToSetup}
                >
                  設定画面へ戻る
                </button>
              </div>
            </div>
          )}

          {game.phase === 'cardReveal' && game.currentCard && (
            <div className="game-stack">
              <div
                className={`playing-card ${
                  ['♥', '♦'].includes(game.currentCard.suit) ? 'red' : 'black'
                }`}
              >
                <div className="card-corner top">
                  <strong>{game.currentCard.rank}</strong>
                  <span>{game.currentCard.suit}</span>
                </div>

                <div className={`card-center ${getPipPattern(game.currentCard.value)}`}>
                  {game.currentCard.value >= 10 ? (
                    <>
                      <div className="face-symbols face-top">
                        {Array.from({ length: 4 }, (_, index) => (
                          <span key={`top-${index}`}>{game.currentCard.suit}</span>
                        ))}
                      </div>

                      <div className="face-middle">
                        <span>{game.currentCard.suit}</span>
                        <strong className="face-main-rank">
                          {game.currentCard.rank}
                        </strong>
                        <span>{game.currentCard.suit}</span>
                      </div>

                      <div className="face-symbols face-bottom">
                        {Array.from({ length: 4 }, (_, index) => (
                          <span key={`bottom-${index}`}>{game.currentCard.suit}</span>
                        ))}
                      </div>
                    </>
                  ) : (
                    Array.from({ length: game.currentCard.value }, (_, index) => (
                      <span key={index} className="pip-mark">
                        {game.currentCard.suit}
                      </span>
                    ))
                  )}
                </div>

                <div className="card-corner bottom">
                  <strong>{game.currentCard.rank}</strong>
                  <span>{game.currentCard.suit}</span>
                </div>
              </div>

              <label>
                <span>宣言する数（1〜10）</span>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={game.declaredInput}
                  onChange={(event) =>
                    setGame((prev) => ({
                      ...prev,
                      declaredInput: event.target.value,
                    }))
                  }
                />
              </label>

              <div className="button-row">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={confirmDeclaration}
                >
                  裏向きで場に出す
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="screen-card result-card game-result-screen">
          <p className="eyebrow">RESULT</p>
          <h3>順位発表</h3>

          {game.resultMessage ? (
            <p>{game.resultMessage}</p>
          ) : game.loser ? (
            <p>上限数を超えた人：{game.loser}</p>
          ) : (
            <p>決着しました。</p>
          )}

          <div className="ranking-list">
            {game.ranking.map((item, index) => (
              <div
                key={`ranking-${index}`}
                className={`ranking-item ${item.type}`}
              >
                <strong>{item.label}</strong>
                <span>{item.names.join('・')}</span>
              </div>
            ))}
          </div>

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
      )}

      <details className="screen-card swasant-fold-card">
        <summary>公開ログ</summary>

        {game.turnLog.length === 0 ? (
          <p className="muted">まだ誰もカードを出していません。</p>
        ) : (
          <div className="compare-log-list">
            {game.turnLog
              .slice()
              .reverse()
              .map((entry) => (
                <div key={entry.turn} className="compare-log-item">
                  <div className="compare-log-turn">
                    <strong>{entry.turn}ターン目</strong>
                    <span>{entry.playerName}</span>
                  </div>

                  {entry.predictionText ? (
                    <p className="muted">{entry.predictionText}</p>
                  ) : null}

                  <div className="compare-log-columns">
                    <div className="compare-log-box public">
                      <span className="compare-log-label">公開情報</span>
                      <strong>宣言 {entry.declaredValue}</strong>
                      <span>宣言合計 {entry.declaredTotalAfter}</span>
                    </div>

                    {game.phase === 'result' ? (
                      <div className="compare-log-box truth">
                        <span className="compare-log-label">真実</span>
                        <strong>実値 {entry.actualValue}</strong>
                        <span>実合計 {entry.realTotalAfter}</span>
                      </div>
                    ) : (
                      <div className="compare-log-box hidden">
                        <span className="compare-log-label">真実</span>
                        <strong>未公開</strong>
                        <span>結果発表後に表示</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        )}
      </details>

      <details className="screen-card swasant-fold-card">
        <summary>プレイヤー状況</summary>

        <div className="player-list">
          {game.players.map((player, index) => (
            <div
              key={player.id}
              className={`player-item ${
                index === game.currentPlayerIndex ? 'current' : ''
              }`}
            >
              <strong>{player.name}</strong>
              <span>
                {getPlayerStatusLabel(player)} / 出した枚数 {player.cards.length}
              </span>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

export default SwasantTroisGame;

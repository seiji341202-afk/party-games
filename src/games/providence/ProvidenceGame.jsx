import { useEffect, useMemo, useState } from 'react';
import './ProvidenceGame.css';
import {
  buildDefaultNames,
  normalizeNames,
  parseWholeNumber,
} from '../../utils/normalize';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

const HAND_SIZE = 7;
const MAX_ROUND = 7;

function createNearRule() {
  const target = Math.floor(Math.random() * 10) + 1;

  return {
    id: 'near',
    title: '近似札',
    target,
    description: `基準数字「${target}」に最も近い数字を出した人が勝利します。`,
    point: 3,
  };
}

function createOddEvenRule() {
  const target = Math.random() < 0.5 ? 'odd' : 'even';

  return {
    id: 'odd-even',
    target,
    title: '奇偶札',
    description:
      target === 'odd'
        ? '奇数を出した人の中で、一番大きい数字が勝利します。'
        : '偶数を出した人の中で、一番大きい数字が勝利します。',
    point: 2,
  };
}

function buildRulePool() {
  return [
    {
      id: 'max',
      title: '最大札',
      description:
        '相殺されていない中で、一番大きい数字を出した人が勝利します。',
      point: 2,
    },
    {
      id: 'min',
      title: '最小札',
      description:
        '相殺されていない中で、一番小さい数字を出した人が勝利します。',
      point: 2,
    },
    {
      id: 'middle',
      title: '中間札',
      description:
        '相殺されていない数字を小さい順に並べたとき、中央の数字を出した人が勝利します。',
      point: 3,
    },
    createNearRule(),
    createOddEvenRule(),
    {
      id: 'lonely-color',
      title: '孤独札',
      description:
        '1人だけ違う色を出したプレイヤーが勝利します。',
      point: 3,
    },
    {
      id: 'alliance',
      title: '同盟札',
      description:
        '同じ数字を2人だけ出した組が勝利します。',
      point: 2,
    },
  ];
}

function buildIncomingNames(appPlayers = [], playerCount) {
  const parsedCount = Number(playerCount);
  const fallbackCount = appPlayers.length || 4;
  const count = Math.min(6, Math.max(3, Number.isInteger(parsedCount) ? parsedCount : fallbackCount));

  return Array.from({ length: count }, (_, index) => {
    const name = appPlayers[index]?.name?.trim();
    return name || `プレイヤー${index + 1}`;
  });
}

function rankToValue(rank) {
  if (rank === 'A') return 1;
  return Number(rank);
}

function getCardColor(card) {
  return ['♥', '♦'].includes(card.suit) ? 'red' : 'black';
}

function getColorLabel(card) {
  return getCardColor(card) === 'red' ? '赤' : '黒';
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
  const cards = [];

  for (const suit of suits) {
    for (const rank of ranks) {
      cards.push({
        id: `${suit}-${rank}-${Math.random().toString(36).slice(2, 8)}`,
        suit,
        rank,
        value: rankToValue(rank),
      });
    }
  }

  return shuffle(cards);
}

function drawCards(deck, count) {
  let nextDeck = [...deck];

  if (nextDeck.length < count) {
    nextDeck = buildDeck();
  }

  return {
    drawn: nextDeck.slice(0, count),
    deck: nextDeck.slice(count),
  };
}

function buildPlayers(playerNames) {
  return playerNames.map((name, index) => ({
    id: index + 1,
    name,
    score: 0,
    winCount: 0,
    hand: [],
    selectedCard: null,
  }));
}

function validateSettings(playerCountText) {
  const playerCount = parseWholeNumber(playerCountText);

  if (playerCount === null) {
    return { ok: false, message: 'プレイヤー人数を入力してください。' };
  }

  if (playerCount < 3 || playerCount > 6) {
    return {
      ok: false,
      message: 'プレイヤー人数は3〜6人で入力してください。',
    };
  }

  return {
    ok: true,
    playerCount,
    message: '',
  };
}

function getRandomRule() {
  const rules = buildRulePool();
  return rules[Math.floor(Math.random() * rules.length)];
}

function getNextPickerIndex(players, currentIndex) {
  for (let step = 1; step <= players.length; step += 1) {
    const index = (currentIndex + step) % players.length;

    if (!players[index].selectedCard) {
      return index;
    }
  }

  return -1;
}

function dealHandsIfNeeded(players, deck) {
  let nextDeck = [...deck];

  const shouldRedeal = players.some((player) => player.hand.length === 0);

  if (!shouldRedeal) {
    return {
      players,
      deck: nextDeck,
    };
  }

  const updatedPlayers = players.map((player) => {
    const result = drawCards(nextDeck, HAND_SIZE);
    nextDeck = result.deck;

    return {
      ...player,
      hand: result.drawn,
    };
  });

  return {
    players: updatedPlayers,
    deck: nextDeck,
  };
}

function prepareRound(prev) {
  const dealt = dealHandsIfNeeded(
    prev.players.map((player) => ({
      ...player,
      selectedCard: null,
    })),
    prev.deck
  );

  return {
    ...prev,
    players: dealt.players,
    deck: dealt.deck,
    roundRule: getRandomRule(),
    currentPlayerIndex: 0,
    revealCountdown: 3,
    roundResult: null,
    round: prev.round + 1,
    phase: 'rule',
  };
}

function buildInitialGame(playerNames) {
  const players = buildPlayers(playerNames);

  return prepareRound({
    phase: 'rule',
    players,
    deck: buildDeck(),
    round: 0,
    roundRule: null,
    currentPlayerIndex: 0,
    revealCountdown: 3,
    roundResult: null,
    finalWinners: [],
  });
}

function groupByValue(entries) {
  const map = new Map();

  entries.forEach((entry) => {
    const key = entry.card.value;
    const current = map.get(key) ?? [];
    current.push(entry);
    map.set(key, current);
  });

  return map;
}

function getUniqueEntries(entries) {
  const grouped = groupByValue(entries);

  return entries.filter(
    (entry) => grouped.get(entry.card.value).length === 1
  );
}

function judgeRound(players, rule) {
  const entries = players.map((player) => ({
    playerId: player.id,
    playerName: player.name,
    card: player.selectedCard,
  }));

  const uniqueEntries = getUniqueEntries(entries);

  if (rule.id === 'max') {
    if (uniqueEntries.length === 0) {
      return {
        winners: [],
        point: 0,
        description: 'すべて相殺されました。',
      };
    }

    const maxValue = Math.max(
      ...uniqueEntries.map((entry) => entry.card.value)
    );

    return {
      winners: uniqueEntries.filter(
        (entry) => entry.card.value === maxValue
      ),
      point: rule.point,
      description: `最大の${maxValue}が勝利しました。`,
    };
  }

  if (rule.id === 'min') {
    if (uniqueEntries.length === 0) {
      return {
        winners: [],
        point: 0,
        description: 'すべて相殺されました。',
      };
    }

    const minValue = Math.min(
      ...uniqueEntries.map((entry) => entry.card.value)
    );

    return {
      winners: uniqueEntries.filter(
        (entry) => entry.card.value === minValue
      ),
      point: rule.point,
      description: `最小の${minValue}が勝利しました。`,
    };
  }

  if (rule.id === 'middle') {
    if (uniqueEntries.length === 0) {
      return {
        winners: [],
        point: 0,
        description: 'すべて相殺されました。',
      };
    }

    const sorted = [...uniqueEntries].sort(
      (a, b) => a.card.value - b.card.value
    );

    const middleIndex = Math.floor(sorted.length / 2);

    return {
      winners: [sorted[middleIndex]],
      point: rule.point,
      description: `中央だった${sorted[middleIndex].card.value}が勝利しました。`,
    };
  }

  if (rule.id === 'near') {
    if (uniqueEntries.length === 0) {
      return {
        winners: [],
        point: 0,
        description: 'すべて相殺されました。',
      };
    }

    const minDiff = Math.min(
      ...uniqueEntries.map((entry) =>
        Math.abs(entry.card.value - rule.target)
      )
    );

    const winners = uniqueEntries.filter(
      (entry) =>
        Math.abs(entry.card.value - rule.target) === minDiff
    );

    return {
      winners,
      point: rule.point,
      description: `基準値「${rule.target}」に最も近かったプレイヤーの勝利です。`,
    };
  }

  if (rule.id === 'odd-even') {
    const filtered = uniqueEntries.filter((entry) =>
      rule.target === 'odd'
        ? entry.card.value % 2 === 1
        : entry.card.value % 2 === 0
    );

    if (filtered.length === 0) {
      return {
        winners: [],
        point: 0,
        description: '条件に合うカードがありませんでした。',
      };
    }

    const maxValue = Math.max(
      ...filtered.map((entry) => entry.card.value)
    );

    return {
      winners: filtered.filter(
        (entry) => entry.card.value === maxValue
      ),
      point: rule.point,
      description:
        rule.target === 'odd'
          ? `最大の奇数「${maxValue}」が勝利しました。`
          : `最大の偶数「${maxValue}」が勝利しました。`,
    };
  }

  if (rule.id === 'lonely-color') {
    const red = entries.filter(
      (entry) => getCardColor(entry.card) === 'red'
    );

    const black = entries.filter(
      (entry) => getCardColor(entry.card) === 'black'
    );

    if (red.length === 1) {
      return {
        winners: red,
        point: rule.point,
        description: '赤が1人だけだったため勝利です。',
      };
    }

    if (black.length === 1) {
      return {
        winners: black,
        point: rule.point,
        description: '黒が1人だけだったため勝利です。',
      };
    }

    return {
      winners: [],
      point: 0,
      description: '孤独色が存在しませんでした。',
    };
  }

  if (rule.id === 'alliance') {
    const grouped = groupByValue(entries);

    const winners = [...grouped.values()]
      .filter((group) => group.length === 2)
      .flat();

    return {
      winners,
      point: rule.point,
      description:
        winners.length > 0
          ? '同盟成立です。'
          : '同盟は成立しませんでした。',
    };
  }

  return {
    winners: [],
    point: 0,
    description: '',
  };
}

function getFinalWinners(players) {
  const maxScore = Math.max(...players.map((player) => player.score));

  return players.filter((player) => player.score === maxScore);
}

function isGameFinished(round) {
  return round >= MAX_ROUND;
}

function CardFace({ card, small = false }) {
  if (!card) return null;

  return (
    <div
      className={`providence-card ${getCardColor(card)} ${
        small ? 'small' : ''
      }`}
    >
      <span className="providence-card-corner top">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </span>

      <strong className="providence-card-main">
        {card.rank}
      </strong>

      <span className="providence-card-corner bottom">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </span>
    </div>
  );
}

function StatCard({ label, value, note, asButton = false, onClick }) {
  const content = (
    <>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {note ? <span className="stat-note">{note}</span> : null}
    </>
  );

  if (asButton) {
    return (
      <button
        type="button"
        className="stat-card providence-rule-stat"
        onClick={onClick}
      >
        {content}
      </button>
    );
  }

  return <div className="stat-card">{content}</div>;
}

export function ProvidenceGame({ players: appPlayers = [], playerCount }) {
  const incomingNames = useMemo(
    () => buildIncomingNames(appPlayers, playerCount),
    [appPlayers, playerCount]
  );

  const [setupPlayerNames, setSetupPlayerNames] = useState(incomingNames);
  const [setupError, setSetupError] = useState('');
  const [showRuleHelp, setShowRuleHelp] = useState(false);

  const [game, setGame] = useState({
    phase: 'setup',
    players: [],
    deck: [],
    round: 0,
    roundRule: null,
    currentPlayerIndex: 0,
    revealCountdown: 3,
    roundResult: null,
    finalWinners: [],
  });

  const currentPlayer =
    game.players[game.currentPlayerIndex] ?? null;

  const selectedCount = useMemo(
    () =>
      game.players.filter((player) => player.selectedCard)
        .length,
    [game.players]
  );

  useEffect(() => {
    if (game.phase !== 'setup') return;

    setSetupPlayerNames(incomingNames);
  }, [incomingNames, game.phase]);

  useEffect(() => {
    if (game.phase !== 'countdown') return undefined;

    if (game.revealCountdown <= 0) {
      const timer = window.setTimeout(() => {
        setGame((prev) => ({
          ...prev,
          phase: 'open',
        }));
      }, 500);

      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      setGame((prev) => ({
        ...prev,
        revealCountdown: prev.revealCountdown - 1,
      }));
    }, 900);

    return () => window.clearTimeout(timer);
  }, [game.phase, game.revealCountdown]);

  const startGame = () => {
    const validation = validateSettings(String(setupPlayerNames.length));

    if (!validation.ok) {
      setSetupError(validation.message);
      return;
    }

    const names = normalizeNames(
      setupPlayerNames,
      validation.playerCount
    );

    setGame(buildInitialGame(names));
  };

  const goToSetup = () => {
    setGame((prev) => ({
      ...prev,
      phase: 'setup',
    }));
  };

  const endGameEarly = () => {
    setGame((prev) => ({
      ...prev,
      finalWinners: getFinalWinners(prev.players),
      phase: 'finalResult',
    }));
  };

  useGameSession({
    isSetup: game.phase === 'setup',
    isResult: game.phase === 'finalResult',
    onEnd: endGameEarly,
    onReplaySame: startGame,
    onReplaySettings: goToSetup,
  });

  const revealHand = () => {
    setGame((prev) => ({
      ...prev,
      phase: 'selectCard',
    }));
  };

  const selectCard = (cardId) => {
    setGame((prev) => ({
      ...prev,
      players: prev.players.map((player, index) => {
        if (index !== prev.currentPlayerIndex) {
          return player;
        }

        return {
          ...player,
          selectedCard:
            player.hand.find((card) => card.id === cardId) ??
            null,
        };
      }),
    }));
  };

  const confirmCard = () => {
    setGame((prev) => {
      const player = prev.players[prev.currentPlayerIndex];

      if (!player.selectedCard) return prev;

      const nextPlayers = prev.players.map((item, index) => {
        if (index !== prev.currentPlayerIndex) {
          return item;
        }

        return {
          ...item,
          hand: item.hand.filter(
            (card) => card.id !== item.selectedCard.id
          ),
        };
      });

      const nextIndex = getNextPickerIndex(
        nextPlayers,
        prev.currentPlayerIndex
      );

      if (nextIndex === -1) {
        return {
          ...prev,
          players: nextPlayers,
          phase: 'readyOpen',
        };
      }

      return {
        ...prev,
        players: nextPlayers,
        currentPlayerIndex: nextIndex,
        phase: 'handoff',
      };
    });
  };

  const startCountdown = () => {
    setGame((prev) => ({
      ...prev,
      revealCountdown: 3,
      phase: 'countdown',
    }));
  };

  const judgeAndShowResult = () => {
    setGame((prev) => {
      const result = judgeRound(
        prev.players,
        prev.roundRule
      );

      const updatedPlayers = prev.players.map((player) => {
        const isWinner = result.winners.some(
          (winner) => winner.playerId === player.id
        );

        return {
          ...player,
          score:
            player.score + (isWinner ? result.point : 0),
          winCount:
            player.winCount + (isWinner ? 1 : 0),
        };
      });

      const shouldFinish = isGameFinished(prev.round);

      return {
        ...prev,
        players: updatedPlayers,
        roundResult: result,
        finalWinners: shouldFinish
          ? getFinalWinners(updatedPlayers)
          : [],
        phase: shouldFinish
          ? 'finalResult'
          : 'roundResult',
      };
    });
  };

  const nextRound = () => {
    setGame((prev) => prepareRound(prev));
  };

  if (game.phase === 'setup') {
    return (
      <GameSetup
        title="プレイヤー登録"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={3}
        maxPlayers={6}
        errorMessage={setupError}
        onStart={startGame}
        startLabel="ゲーム開始"
      />
    );
  }

  if (game.phase === 'finalResult') {
    return (
      <div className="game-stack providence-game">
        <div className="screen-card result-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>

          <h3>
            勝者：
            {game.finalWinners.map((winner) => winner.name).join(' / ')}
          </h3>

          <p>
            7ラウンド終了時点で最も得点の高いプレイヤーの勝利です。
          </p>

          <div className="providence-score-grid">
            {game.players.map((player) => (
              <div
                key={player.id}
                className="providence-score-card"
              >
                <strong>{player.name}</strong>
                <span>得点：{player.score}</span>
                <span>勝利回数：{player.winCount}</span>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button
              type="button"
              className="primary-btn"
              onClick={startGame}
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
      </div>
    );
  }

  return (
    <div className="game-stack providence-game">
      <div className="stats-grid providence-stats-grid">
        <StatCard
          label="ラウンド"
          value={`${game.round}/${MAX_ROUND}`}
        />

        <StatCard
          label="条件"
          value={game.roundRule?.title ?? '-'}
          note="タップで詳細"
          asButton
          onClick={() =>
            setShowRuleHelp((prev) => !prev)
          }
        />

        <StatCard
          label="選択済み"
          value={`${selectedCount}/${game.players.length}`}
        />
      </div>

      {showRuleHelp && game.roundRule ? (
        <div className="screen-card providence-rule-card">
          <p className="eyebrow">RULE DETAIL</p>

          <h3>{game.roundRule.title}</h3>

          <p>{game.roundRule.description}</p>

          <div className="rule-box">
            <strong>勝利得点：</strong>
            <span>{game.roundRule.point}点</span>
          </div>
        </div>
      ) : null}

      <div className="screen-card">
        <h3>得点状況</h3>

        <div className="providence-score-grid">
          {game.players.map((player) => (
            <div
              key={player.id}
              className="providence-score-card"
            >
              <strong>{player.name}</strong>
              <span>得点：{player.score}</span>
              <span>勝利回数：{player.winCount}</span>
            </div>
          ))}
        </div>
      </div>

      {(game.phase === 'rule' || game.phase === 'handoff') && currentPlayer ? (
        <div className="screen-card providence-handoff-card">
          <p className="eyebrow">NOW PLAYING</p>

          <h3>
            次は「{currentPlayer.name}」さんです
          </h3>

          <p>
            条件を確認してカードを選んでください。
          </p>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={revealHand}
          >
            手札を見る
          </button>
        </div>
      ) : null}

      {game.phase === 'selectCard' && currentPlayer ? (
        <div className="screen-card">
          <p className="eyebrow">SELECT CARD</p>

          <h3>{currentPlayer.name}さんの手札</h3>

          <div className="providence-hand-scroll">
            <div className="providence-hand-grid">
              {currentPlayer.hand.map((card) => (
                <button
                  type="button"
                  key={card.id}
                  className={`providence-hand-card ${
                    currentPlayer.selectedCard?.id ===
                    card.id
                      ? 'selected'
                      : ''
                  }`}
                  onClick={() => selectCard(card.id)}
                >
                  <CardFace card={card} />
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            disabled={!currentPlayer.selectedCard}
            onClick={confirmCard}
          >
            このカードで決定
          </button>
        </div>
      ) : null}

      {game.phase === 'readyOpen' ? (
        <div className="screen-card">
          <p className="eyebrow">READY</p>

          <h3>全員がカードを選びました</h3>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={startCountdown}
          >
            一斉公開
          </button>
        </div>
      ) : null}

      {game.phase === 'countdown' ? (
        <div className="screen-card providence-countdown-card">
          <p className="eyebrow">REVEAL</p>

          <strong className="providence-countdown-number">
            {game.revealCountdown}
          </strong>
        </div>
      ) : null}

      {game.phase === 'open' ? (
        <div className="screen-card">
          <p className="eyebrow">OPEN</p>

          <h3>カード公開</h3>

          <div className="providence-open-grid">
            {game.players.map((player) => (
              <div
                key={player.id}
                className="providence-open-card"
              >
                <strong>{player.name}</strong>

                <CardFace
                  card={player.selectedCard}
                  small
                />

                <span>
                  {player.selectedCard?.value} /
                  {getColorLabel(player.selectedCard)}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={judgeAndShowResult}
          >
            勝敗判定
          </button>
        </div>
      ) : null}

      {game.phase === 'roundResult' &&
      game.roundResult ? (
        <div className="screen-card result-card">
          <p className="eyebrow">ROUND RESULT</p>

          <h3>
            {game.roundResult.winners.length > 0
              ? `勝者：${game.roundResult.winners
                  .map((winner) => winner.playerName)
                  .join(' / ')}`
              : '勝者なし'}
          </h3>

          <p>{game.roundResult.description}</p>

          <div className="providence-open-grid">
            {game.players.map((player) => {
              const isWinner =
                game.roundResult.winners.some(
                  (winner) =>
                    winner.playerId === player.id
                );

              return (
                <div
                  key={player.id}
                  className={`providence-open-card ${
                    isWinner ? 'winner' : ''
                  }`}
                >
                  <strong>{player.name}</strong>

                  <CardFace
                    card={player.selectedCard}
                    small
                  />

                  <span>
                    {isWinner
                      ? `+${game.roundResult.point}点`
                      : '敗北'}
                  </span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={nextRound}
          >
            次ラウンドへ
          </button>
        </div>
      ) : null}
    </div>
  );
}

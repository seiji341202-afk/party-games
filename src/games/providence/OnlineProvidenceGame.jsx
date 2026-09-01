import { useMemo } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import './ProvidenceGame.css';

const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

const HAND_SIZE = 7;
const MAX_ROUND = 7;
const RULE_IMAGE_PATH = '/rules/providence-1.png';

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
      description: '相殺されていない中で、一番大きい数字を出した人が勝利します。',
      point: 2,
    },
    {
      id: 'min',
      title: '最小札',
      description: '相殺されていない中で、一番小さい数字を出した人が勝利します。',
      point: 2,
    },
    {
      id: 'middle',
      title: '中間札',
      description: '相殺されていない数字を小さい順に並べたとき、中央の数字を出した人が勝利します。',
      point: 3,
    },
    createNearRule(),
    createOddEvenRule(),
    {
      id: 'lonely-color',
      title: '孤独札',
      description: '1人だけ違う色を出したプレイヤーが勝利します。',
      point: 3,
    },
    {
      id: 'alliance',
      title: '同盟札',
      description: '同じ数字を2人だけ出した組が勝利します。',
      point: 2,
    },
  ];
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

  suits.forEach((suit) => {
    ranks.forEach((rank) => {
      cards.push({
        id: `${suit}-${rank}-${Math.random().toString(36).slice(2, 8)}`,
        suit,
        rank,
        value: rankToValue(rank),
      });
    });
  });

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

function getRandomRule() {
  const rules = buildRulePool();
  return rules[Math.floor(Math.random() * rules.length)];
}

function buildPlayers(roomPlayers) {
  return roomPlayers.map((player, index) => ({
    id: player.id,
    name: player.name || `プレイヤー${index + 1}`,
    score: 0,
    winCount: 0,
    hand: [],
    selectedCard: null,
  }));
}

function dealHandsIfNeeded(players, deck) {
  let nextDeck = [...deck];

  const updatedPlayers = players.map((player) => {
    if (player.hand.length > 0) {
      return {
        ...player,
        selectedCard: null,
      };
    }

    const result = drawCards(nextDeck, HAND_SIZE);
    nextDeck = result.deck;

    return {
      ...player,
      hand: result.drawn,
      selectedCard: null,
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
    prev.deck,
  );

  return {
    ...prev,
    players: dealt.players,
    deck: dealt.deck,
    roundRule: getRandomRule(),
    roundResult: null,
    round: prev.round + 1,
    phase: 'selectCard',
  };
}

function buildInitialGame(roomPlayers) {
  const players = buildPlayers(roomPlayers);

  return prepareRound({
    phase: 'selectCard',
    players,
    deck: buildDeck(),
    round: 0,
    roundRule: null,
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

  return entries.filter((entry) => grouped.get(entry.card.value).length === 1);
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

    const maxValue = Math.max(...uniqueEntries.map((entry) => entry.card.value));

    return {
      winners: uniqueEntries.filter((entry) => entry.card.value === maxValue),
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

    const minValue = Math.min(...uniqueEntries.map((entry) => entry.card.value));

    return {
      winners: uniqueEntries.filter((entry) => entry.card.value === minValue),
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

    const sorted = [...uniqueEntries].sort((a, b) => a.card.value - b.card.value);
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
      ...uniqueEntries.map((entry) => Math.abs(entry.card.value - rule.target)),
    );

    return {
      winners: uniqueEntries.filter(
        (entry) => Math.abs(entry.card.value - rule.target) === minDiff,
      ),
      point: rule.point,
      description: `基準値「${rule.target}」に最も近かったプレイヤーの勝利です。`,
    };
  }

  if (rule.id === 'odd-even') {
    const filtered = uniqueEntries.filter((entry) =>
      rule.target === 'odd'
        ? entry.card.value % 2 === 1
        : entry.card.value % 2 === 0,
    );

    if (filtered.length === 0) {
      return {
        winners: [],
        point: 0,
        description: '条件に合うカードがありませんでした。',
      };
    }

    const maxValue = Math.max(...filtered.map((entry) => entry.card.value));

    return {
      winners: filtered.filter((entry) => entry.card.value === maxValue),
      point: rule.point,
      description:
        rule.target === 'odd'
          ? `最大の奇数「${maxValue}」が勝利しました。`
          : `最大の偶数「${maxValue}」が勝利しました。`,
    };
  }

  if (rule.id === 'lonely-color') {
    const red = entries.filter((entry) => getCardColor(entry.card) === 'red');
    const black = entries.filter((entry) => getCardColor(entry.card) === 'black');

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
      description: winners.length > 0 ? '同盟成立です。' : '同盟は成立しませんでした。',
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
    <div className={`providence-card ${getCardColor(card)} ${small ? 'small' : ''}`}>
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

export function OnlineProvidenceGame({
  room,
  roomId,
  playerId,
}) {
  const roomPlayers = room?.players || [];
  const gameData = room?.providence || {};

  const phase = gameData.phase || 'waiting';
  const isHost = room?.hostId === playerId;

  const myPlayer = roomPlayers.find((player) => player.id === playerId);
  const gamePlayers = gameData.players || [];

  const myGamePlayer = gamePlayers.find((player) => player.id === playerId);

  const selectedCount = gamePlayers.filter((player) => player.selectedCard).length;
  const allSelected = gamePlayers.length > 0 && selectedCount >= gamePlayers.length;

  const round = gameData.round || 0;
  const roundRule = gameData.roundRule || null;
  const scores = gamePlayers.map((player) => ({
    id: player.id,
    name: player.name,
    score: player.score || 0,
    winCount: player.winCount || 0,
  }));

  async function startGame() {
    if (!isHost) return;

    const initialGame = buildInitialGame(roomPlayers);

    await updateRoomState(roomId, {
      status: 'playing',
      providence: initialGame,
      state: {
        ...(room?.state || {}),
        selectedGameTitle: 'プロヴァイデンス',
        text: 'プロヴァイデンスを開始しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function selectCard(cardId) {
    if (!myGamePlayer || phase !== 'selectCard') return;
    if (myGamePlayer.selectedCard) return;

    const selectedCard = myGamePlayer.hand.find((card) => card.id === cardId);

    if (!selectedCard) return;

    const nextPlayers = gamePlayers.map((player) => {
      if (player.id !== playerId) return player;

      return {
        ...player,
        selectedCard,
        hand: player.hand.filter((card) => card.id !== cardId),
      };
    });

    await updateRoomState(roomId, {
      providence: {
        ...gameData,
        players: nextPlayers,
      },
      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} がカードを選びました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function openCards() {
    if (!isHost || !allSelected) return;

    await updateRoomState(roomId, {
      providence: {
        ...gameData,
        phase: 'open',
      },
      state: {
        ...(room?.state || {}),
        text: 'カードを公開しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function judgeAndShowResult() {
    if (!isHost || !allSelected || !roundRule) return;

    const result = judgeRound(gamePlayers, roundRule);

    const updatedPlayers = gamePlayers.map((player) => {
      const isWinner = result.winners.some((winner) => winner.playerId === player.id);

      return {
        ...player,
        score: player.score + (isWinner ? result.point : 0),
        winCount: player.winCount + (isWinner ? 1 : 0),
      };
    });

    const shouldFinish = isGameFinished(round);

    await updateRoomState(roomId, {
      providence: {
        ...gameData,
        players: updatedPlayers,
        roundResult: result,
        finalWinners: shouldFinish ? getFinalWinners(updatedPlayers) : [],
        phase: shouldFinish ? 'finalResult' : 'roundResult',
      },
      state: {
        ...(room?.state || {}),
        text: '勝敗を判定しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function nextRound() {
    if (!isHost) return;

    await updateRoomState(roomId, {
      providence: prepareRound(gameData),
      state: {
        ...(room?.state || {}),
        text: `第${round + 1}ラウンド開始`,
        updatedAt: Date.now(),
      },
    });
  }

  if (!myPlayer) {
    return null;
  }

  const returnToSettings = () => updateRoomState(roomId, {
    providence: { ...gameData, phase: 'waiting' },
  });

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'finalResult',
    onEnd: () => updateRoomState(roomId, {
      providence: {
        ...gameData,
        finalWinners: getFinalWinners(gamePlayers),
        phase: 'finalResult',
      },
    }),
    onReplaySame: startGame,
    onReplaySettings: returnToSettings,
  });

  if (phase === 'waiting') {
    return (
      <div className="game-stack providence-game">
        <div className="screen-card">
          <p className="eyebrow">ONLINE PROVIDENCE</p>

          <h2>プロヴァイデンス</h2>

          <p>条件が毎回変わる、同時選択カードゲームです。</p>

          <div className="ae-online-rule-box">
            <img src={RULE_IMAGE_PATH} alt="プロヴァイデンス ルール" />
          </div>

          <div className="providence-score-grid">
            <div className="providence-score-card">
              <strong>参加人数</strong>
              <span>{roomPlayers.length}/3〜6人</span>
            </div>

            <div className="providence-score-card">
              <strong>あなた</strong>
              <span>{myPlayer.name}</span>
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startGame}
              disabled={roomPlayers.length < 3 || roomPlayers.length > 6}
            >
              ゲーム開始
            </button>
          ) : (
            <p>ホストが開始するまで待ってください。</p>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'finalResult') {
    return (
      <div className="game-stack providence-game">
        <div className="screen-card result-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>

          <h3>
            勝者：
            {(gameData.finalWinners || []).map((winner) => winner.name).join(' / ')}
          </h3>

          <p>7ラウンド終了時点で最も得点の高いプレイヤーの勝利です。</p>

          <div className="providence-score-grid">
            {scores.map((player) => (
              <div key={player.id} className="providence-score-card">
                <strong>{player.name}</strong>
                <span>得点：{player.score}</span>
                <span>勝利回数：{player.winCount}</span>
              </div>
            ))}
          </div>

          {isHost ? (
            <button type="button" className="primary-btn large-btn" onClick={startGame}>
              もう一度遊ぶ
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="game-stack providence-game">
      <div className="stats-grid providence-stats-grid">
        <div className="stat-card">
          <span className="stat-label">ラウンド</span>
          <strong className="stat-value">{round}/{MAX_ROUND}</strong>
        </div>

        <div className="stat-card providence-rule-stat">
          <span className="stat-label">条件</span>
          <strong className="stat-value">{roundRule?.title ?? '-'}</strong>
          <span className="stat-note">{roundRule?.description}</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">選択済み</span>
          <strong className="stat-value">{selectedCount}/{gamePlayers.length}</strong>
        </div>
      </div>

      <div className="screen-card">
        <h3>得点状況</h3>

        <div className="providence-score-grid">
          {scores.map((player) => (
            <div key={player.id} className="providence-score-card">
              <strong>{player.name}</strong>
              <span>得点：{player.score}</span>
              <span>勝利回数：{player.winCount}</span>
            </div>
          ))}
        </div>
      </div>

      {phase === 'selectCard' && myGamePlayer ? (
        <div className="screen-card">
          <p className="eyebrow">SELECT CARD</p>

          <h3>{myGamePlayer.name}さんの手札</h3>

          {myGamePlayer.selectedCard ? (
            <p>カードを選択済みです。他の人を待っています。</p>
          ) : (
            <p>このラウンドで出すカードを1枚選んでください。</p>
          )}

          {!myGamePlayer.selectedCard ? (
            <div className="providence-hand-scroll">
              <div className="providence-hand-grid">
                {myGamePlayer.hand.map((card) => (
                  <button
                    type="button"
                    key={card.id}
                    className="providence-hand-card"
                    onClick={() => selectCard(card.id)}
                  >
                    <CardFace card={card} />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {isHost && allSelected ? (
            <button type="button" className="primary-btn large-btn" onClick={openCards}>
              一斉公開
            </button>
          ) : null}
        </div>
      ) : null}

      {phase === 'open' ? (
        <div className="screen-card">
          <p className="eyebrow">OPEN</p>

          <h3>カード公開</h3>

          <div className="providence-open-grid">
            {gamePlayers.map((player) => (
              <div key={player.id} className="providence-open-card">
                <strong>{player.name}</strong>

                <CardFace card={player.selectedCard} small />

                <span>
                  {player.selectedCard?.value} / {getColorLabel(player.selectedCard)}
                </span>
              </div>
            ))}
          </div>

          {isHost ? (
            <button type="button" className="primary-btn large-btn" onClick={judgeAndShowResult}>
              勝敗判定
            </button>
          ) : (
            <p>ホストの判定を待っています。</p>
          )}
        </div>
      ) : null}

      {phase === 'roundResult' && gameData.roundResult ? (
        <div className="screen-card result-card">
          <p className="eyebrow">ROUND RESULT</p>

          <h3>
            {gameData.roundResult.winners.length > 0
              ? `勝者：${gameData.roundResult.winners
                  .map((winner) => winner.playerName)
                  .join(' / ')}`
              : '勝者なし'}
          </h3>

          <p>{gameData.roundResult.description}</p>

          <div className="providence-open-grid">
            {gamePlayers.map((player) => {
              const isWinner = gameData.roundResult.winners.some(
                (winner) => winner.playerId === player.id,
              );

              return (
                <div
                  key={player.id}
                  className={`providence-open-card ${isWinner ? 'winner' : ''}`}
                >
                  <strong>{player.name}</strong>

                  <CardFace card={player.selectedCard} small />

                  <span>
                    {isWinner ? `+${gameData.roundResult.point}点` : '敗北'}
                  </span>
                </div>
              );
            })}
          </div>

          {isHost ? (
            <button type="button" className="primary-btn large-btn" onClick={nextRound}>
              次ラウンドへ
            </button>
          ) : (
            <p>ホストの操作を待っています。</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

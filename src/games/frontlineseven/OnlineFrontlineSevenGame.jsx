import { useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import './FrontlineSevenGame.css';

const SUITS = {
  heart: { symbol: '♥', name: '攻撃', color: 'red', theme: 'attack' },
  club: { symbol: '♣', name: '反撃', color: 'black', theme: 'counter' },
  spade: { symbol: '♠', name: '防御', color: 'black', theme: 'guard' },
  diamond: { symbol: '♦', name: '突破', color: 'red', theme: 'break' },
};

const SUIT_ORDER = ['heart', 'club', 'spade', 'diamond'];

const RANKS = [
  { label: 'A', value: 1 },
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '4', value: 4 },
  { label: '5', value: 5 },
  { label: '6', value: 6 },
  { label: '7', value: 7 },
  { label: '8', value: 8 },
  { label: '9', value: 9 },
  { label: '10', value: 10 },
  { label: 'J', value: 11 },
  { label: 'Q', value: 12 },
  { label: 'K', value: 13 },
];

const INITIAL_LIFE = 7;
const MAX_SHIELD = 5;
const HAND_SIZE = 5;
const RULE_IMAGE_PATH = '/rules/frontline-seven-1.png';

function shuffle(array) {
  const copied = [...array];

  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }

  return copied;
}

function createDeck() {
  const deck = [];

  SUIT_ORDER.forEach((suit) => {
    RANKS.forEach((rank) => {
      deck.push({
        id: `${suit}-${rank.label}-${Math.random().toString(36).slice(2, 8)}`,
        suit,
        rank: rank.label,
        value: rank.value,
      });
    });
  });

  return shuffle(deck);
}

function getEffectValue(value) {
  if (value <= 4) return 1;
  if (value <= 8) return 2;
  if (value <= 12) return 3;
  return 4;
}

function getCounterEffect(value) {
  if (value <= 6) {
    return {
      damage: 0,
      weaknessAmount: 1,
      label: '弱体-1',
    };
  }

  if (value <= 12) {
    return {
      damage: 1,
      weaknessAmount: 1,
      label: '1ダメ＋弱体-1',
    };
  }

  return {
    damage: 1,
    weaknessAmount: 2,
    label: '1ダメ＋弱体-2',
  };
}

function getSuitResult(firstSuit, secondSuit) {
  const winMap = {
    heart: 'diamond',
    diamond: 'spade',
    spade: 'club',
    club: 'heart',
  };

  if (firstSuit === secondSuit) return 'number';

  const numberMatchups = [
    ['heart', 'spade'],
    ['club', 'diamond'],
  ];

  const isNumberMatchup = numberMatchups.some(
    ([a, b]) =>
      (a === firstSuit && b === secondSuit) ||
      (a === secondSuit && b === firstSuit),
  );

  if (isNumberMatchup) return 'number';

  if (winMap[firstSuit] === secondSuit) return 'first';
  if (winMap[secondSuit] === firstSuit) return 'second';

  return 'number';
}

function drawCards(deck, discardPile, amount) {
  let currentDeck = [...deck];
  let currentDiscard = [...discardPile];
  const drawn = [];

  while (drawn.length < amount) {
    if (currentDeck.length === 0) {
      currentDeck = shuffle(currentDiscard);
      currentDiscard = [];
    }

    if (currentDeck.length === 0) break;

    drawn.push(currentDeck.shift());
  }

  return {
    drawn,
    deck: currentDeck,
    discardPile: currentDiscard,
  };
}

function cardLabel(card) {
  if (!card) return '';
  return `${SUITS[card.suit].symbol}${card.rank}`;
}

function getRoleLabel(card) {
  if (!card) return '';
  return SUITS[card.suit].name;
}

function getCardEffectText(card) {
  if (!card) return '';

  const effectValue = getEffectValue(card.value);

  if (card.suit === 'heart') return `威力${effectValue}`;
  if (card.suit === 'club') return getCounterEffect(card.value).label;
  if (card.suit === 'spade') return `盾+${effectValue}`;
  if (card.suit === 'diamond') return `盾破壊${effectValue}`;

  return '';
}

function buildHearts(value) {
  return Array.from({ length: INITIAL_LIFE }, (_, index) =>
    index < value ? '❤' : '♡',
  ).join('');
}

function buildShield(value) {
  return Array.from({ length: MAX_SHIELD }, (_, index) =>
    index < value ? '■' : '□',
  ).join('');
}

function BackCard() {
  return (
    <div className="frontline-card-back">
      <span>🂠</span>
    </div>
  );
}

function BattleCard({ card, large = false }) {
  if (!card) return <BackCard />;

  const suit = SUITS[card.suit];

  return (
    <div className={`frontline-card ${suit.color} ${suit.theme} ${large ? 'large' : ''}`}>
      <div className="frontline-card-corner top">
        <strong>{card.rank}</strong>
        <span>{suit.symbol}</span>
      </div>

      <div className="frontline-card-main">
        {suit.symbol}{card.rank}
      </div>

      <div className="frontline-card-role">
        <strong>{suit.name}</strong>
        <span>{getCardEffectText(card)}</span>
      </div>

      <div className="frontline-card-corner bottom">
        <strong>{card.rank}</strong>
        <span>{suit.symbol}</span>
      </div>
    </div>
  );
}

function applyShieldedDamage({
  life,
  shield,
  targetIndex,
  damage,
  playerNames,
  logs,
  reason = 'ダメージ',
}) {
  if (damage <= 0) {
    logs.push(`${reason}は発生しませんでした。`);
    return 0;
  }

  if (shield[targetIndex] > 0) {
    const shieldPower = shield[targetIndex];
    const finalDamage = Math.max(0, damage - shieldPower);

    shield[targetIndex] = Math.max(0, shield[targetIndex] - 1);

    if (finalDamage > 0) {
      life[targetIndex] -= finalDamage;
    }

    logs.push(
      `${playerNames[targetIndex]}はシールド${shieldPower}により${damage}ダメージを${finalDamage}ダメージに軽減。`,
    );
    logs.push(`${playerNames[targetIndex]}のシールドは1削れて${shield[targetIndex]}になりました。`);

    return finalDamage;
  }

  life[targetIndex] -= damage;
  logs.push(`${playerNames[targetIndex]}に${damage}ダメージ。`);

  return damage;
}

function resolveBattleState(gameData, playerNames) {
  const hands = gameData.hands || [[], []];
  const selectedCards = gameData.selectedCards || [null, null];
  const life = [...(gameData.life || [INITIAL_LIFE, INITIAL_LIFE])];
  const shield = [...(gameData.shield || [0, 0])];
  const weakness = [...(gameData.weakness || [0, 0])];

  const firstCard = hands[0][selectedCards[0]];
  const secondCard = hands[1][selectedCards[1]];

  const suitResult = getSuitResult(firstCard.suit, secondCard.suit);

  let roundWinner = null;
  let judgeType = 'スート相性';

  if (suitResult === 'first') {
    roundWinner = 0;
  } else if (suitResult === 'second') {
    roundWinner = 1;
  } else {
    judgeType = '数字勝負';

    if (firstCard.value > secondCard.value) roundWinner = 0;
    if (secondCard.value > firstCard.value) roundWinner = 1;
  }

  const logs = [
    `${playerNames[0]}：${cardLabel(firstCard)}（${SUITS[firstCard.suit].name}）`,
    `${playerNames[1]}：${cardLabel(secondCard)}（${SUITS[secondCard.suit].name}）`,
  ];

  let title = '';
  let summary = '';
  let effectTheme = 'neutral';

  if (roundWinner === null) {
    title = '相殺';
    summary = '数字が同じため、効果は発生しません。';
    logs.push('数字が同じため相殺。');
  } else {
    const winnerCard = roundWinner === 0 ? firstCard : secondCard;
    const loserIndex = roundWinner === 0 ? 1 : 0;

    let effectValue = getEffectValue(winnerCard.value);

    if (weakness[roundWinner] > 0) {
      const weakAmount = weakness[roundWinner];
      effectValue = Math.max(0, effectValue - weakAmount);
      weakness[roundWinner] = 0;
      logs.push(`${playerNames[roundWinner]}は弱体状態のため効果量-${weakAmount}。`);
    }

    const suit = winnerCard.suit;
    effectTheme = SUITS[suit].theme;

    if (suit === 'heart') {
      const dealtDamage = applyShieldedDamage({
        life,
        shield,
        targetIndex: loserIndex,
        damage: effectValue,
        playerNames,
        logs,
        reason: '攻撃',
      });

      title = `${playerNames[roundWinner]} WIN`;
      summary = `攻撃成功！ ${playerNames[loserIndex]}に${dealtDamage}ダメージ。`;
      logs.push(summary);
    }

    if (suit === 'club') {
      const counter = getCounterEffect(winnerCard.value);

      const dealtDamage = applyShieldedDamage({
        life,
        shield,
        targetIndex: loserIndex,
        damage: counter.damage,
        playerNames,
        logs,
        reason: '反撃',
      });

      weakness[loserIndex] = Math.max(weakness[loserIndex], counter.weaknessAmount);

      title = `${playerNames[roundWinner]} WIN`;

      if (counter.damage > 0) {
        summary = `反撃成功！ ${playerNames[loserIndex]}に${dealtDamage}ダメージ＋次回効果量-${counter.weaknessAmount}。`;
      } else {
        summary = `反撃成功！ ${playerNames[loserIndex]}の次回効果量-${counter.weaknessAmount}。`;
      }

      logs.push(`${playerNames[loserIndex]}に弱体-${counter.weaknessAmount}を付与。`);
      logs.push(summary);
    }

    if (suit === 'spade') {
      const beforeShield = shield[roundWinner];
      shield[roundWinner] = Math.min(MAX_SHIELD, shield[roundWinner] + effectValue);
      const gained = shield[roundWinner] - beforeShield;

      title = `${playerNames[roundWinner]} WIN`;
      summary = `シールド獲得！ ${playerNames[roundWinner]}のシールド+${gained}。`;
      logs.push(summary);
    }

    if (suit === 'diamond') {
      const shieldBreak = Math.min(effectValue, shield[loserIndex]);
      shield[loserIndex] -= shieldBreak;

      const remain = effectValue - shieldBreak;

      if (remain > 0) {
        if (hands[loserIndex].length > 3) {
          logs.push(`${playerNames[loserIndex]}の手札を1枚破壊。`);
        } else {
          life[roundWinner] = Math.min(INITIAL_LIFE, life[roundWinner] + 1);
          logs.push(`${playerNames[roundWinner]}が1回復。`);
        }
      }

      title = `${playerNames[roundWinner]} WIN`;
      summary = `シールド破壊！ ${playerNames[loserIndex]}の盾を${shieldBreak}削りました。`;
      logs.push(summary);
    }
  }

  const updatedHands = [
    hands[0].filter((_, index) => index !== selectedCards[0]),
    hands[1].filter((_, index) => index !== selectedCards[1]),
  ];

  let currentDeck = [...(gameData.deck || [])];
  let currentDiscard = [...(gameData.discardPile || []), firstCard, secondCard];

  for (let player = 0; player < 2; player += 1) {
    const result = drawCards(
      currentDeck,
      currentDiscard,
      HAND_SIZE - updatedHands[player].length,
    );

    updatedHands[player] = [...updatedHands[player], ...result.drawn];
    currentDeck = result.deck;
    currentDiscard = result.discardPile;
  }

  return {
    deck: currentDeck,
    discardPile: currentDiscard,
    hands: updatedHands,
    life,
    shield,
    weakness,
    battleResult: {
      title,
      summary,
      judgeType,
      logs,
      effectTheme,
      revealedCards: [firstCard, secondCard],
      afterLifeText: [
        buildHearts(Math.max(0, life[0])),
        buildHearts(Math.max(0, life[1])),
      ],
    },
  };
}

export function OnlineFrontlineSevenGame({
  room,
  roomId,
  playerId,
}) {
  const players = useMemo(() => (room?.players || []).slice(0, 2), [room?.players]);
  const gameData = room?.frontlineSeven || {};

  const phase = gameData.phase || 'waiting';
  const isHost = room?.hostId === playerId;

  const myIndex = players.findIndex((player) => player.id === playerId);
  const myPlayer = players[myIndex];

  const playerNames = [
    players[0]?.name || 'プレイヤー1',
    players[1]?.name || 'プレイヤー2',
  ];

  const turn = gameData.turn || 1;
  const hands = gameData.hands || [[], []];
  const life = gameData.life || [INITIAL_LIFE, INITIAL_LIFE];
  const shield = gameData.shield || [0, 0];
  const weakness = gameData.weakness || [0, 0];
  const selectedCards = gameData.selectedCards || [null, null];
  const battleResult = gameData.battleResult || null;

  const isMyReady = myIndex >= 0 && selectedCards[myIndex] !== null;
  const bothReady = selectedCards[0] !== null && selectedCards[1] !== null;

  async function startGame() {
    if (!isHost || players.length !== 2) return;

    const newDeck = createDeck();

    const firstHand = newDeck.splice(0, HAND_SIZE);
    const secondHand = newDeck.splice(0, HAND_SIZE);

    await updateRoomState(roomId, {
      status: 'playing',

      frontlineSeven: {
        phase: 'selectBoth',
        deck: newDeck,
        discardPile: [],
        hands: [firstHand, secondHand],
        life: [INITIAL_LIFE, INITIAL_LIFE],
        shield: [0, 0],
        weakness: [0, 0],
        selectedCards: [null, null],
        turn: 1,
        battleResult: null,
      },

      state: {
        ...(room?.state || {}),
        selectedGameTitle: 'フロントライン７',
        text: 'フロントライン７を開始しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function chooseCard(cardIndex) {
    if (phase !== 'selectBoth') return;
    if (myIndex < 0) return;
    if (selectedCards[myIndex] !== null) return;

    const nextSelected = [...selectedCards];
    nextSelected[myIndex] = cardIndex;

    await updateRoomState(roomId, {
      frontlineSeven: {
        ...gameData,
        selectedCards: nextSelected,
      },

      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} がカードを選びました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function revealBattle() {
    if (!isHost || !bothReady) return;

    const resolved = resolveBattleState(gameData, playerNames);

    const nextPhase =
      resolved.life[0] <= 0 || resolved.life[1] <= 0
        ? 'gameover'
        : 'revealed';

    const winnerIndex =
      resolved.life[0] <= 0 ? 1 : resolved.life[1] <= 0 ? 0 : null;

    await updateRoomState(roomId, {
      frontlineSeven: {
        ...gameData,
        ...resolved,
        phase: nextPhase,
        battleResult: {
          ...resolved.battleResult,
          winnerName: winnerIndex !== null ? playerNames[winnerIndex] : null,
        },
      },

      state: {
        ...(room?.state || {}),
        text: 'カードを公開しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function nextTurn() {
    if (!isHost) return;

    await updateRoomState(roomId, {
      frontlineSeven: {
        ...gameData,
        phase: 'selectBoth',
        selectedCards: [null, null],
        battleResult: null,
        turn: turn + 1,
      },

      state: {
        ...(room?.state || {}),
        text: `${turn + 1}ターン目開始`,
        updatedAt: Date.now(),
      },
    });
  }

  if (!myPlayer) {
    return (
      <div className="frontline-seven-game">
        <section className="screen-card frontline-title-card">
          <p className="eyebrow">ONLINE FRONTLINE 7</p>
          <h2>フロントライン７</h2>
          <p>このゲームは2人専用です。2人目の参加を待っています。</p>
        </section>
      </div>
    );
  }

  const endGameEarly = () => {
    const winnerIndex = life[1] > life[0] ? 1 : 0;
    return updateRoomState(roomId, {
      frontlineSeven: {
        ...gameData,
        battleResult: { ...(battleResult || {}), winnerName: playerNames[winnerIndex] },
        phase: 'gameover',
      },
    });
  };

  const returnToSettings = () => updateRoomState(roomId, {
    frontlineSeven: { ...gameData, phase: 'waiting' },
  });

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'gameover',
    onEnd: endGameEarly,
    onReplaySame: startGame,
    onReplaySettings: returnToSettings,
  });

  if (phase === 'waiting') {
    return (
      <div className="frontline-seven-game">
        <section className="screen-card frontline-title-card">
          <p className="eyebrow">ONLINE FRONTLINE 7</p>
          <h2>フロントライン７</h2>

          <p>2人専用の同時公開トランプバトルです。</p>

          <div className="ae-online-rule-box">
            <span>ルール確認</span>
            <img src={RULE_IMAGE_PATH} alt="フロントライン７ ルール" />
          </div>

          <div className="frontline-life-after">
            <div>
              <strong>参加人数</strong>
              <span>{players.length}/2</span>
            </div>

            <div>
              <strong>あなた</strong>
              <span>{myPlayer.name}</span>
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startGame}
              disabled={players.length !== 2}
            >
              ゲーム開始
            </button>
          ) : (
            <p>ホストが開始するまで待ってください。</p>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="frontline-table">
      <section className="frontline-player-zone top">
        <div className="frontline-player-inner">
          <div className="frontline-player-status">
            <div>
              <p className="frontline-player-label">PLAYER 2</p>
              <h3>{playerNames[1]}</h3>
            </div>

            <div className="frontline-status-values">
              <div className="frontline-life">{buildHearts(Math.max(0, life[1]))}</div>
              <div className="frontline-shield">
                🛡 {buildShield(shield[1])} <span>{shield[1]}/{MAX_SHIELD}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="frontline-battle-zone">
        {phase === 'selectBoth' ? (
          <div className="frontline-battle-ready">
            <p className="eyebrow">TURN {turn}</p>
            <h3>{bothReady ? '両者選択完了' : 'カード選択中'}</h3>

            <div className="frontline-mini-ready-row">
              <span className={selectedCards[0] !== null ? 'ready' : ''}>
                {playerNames[0]} {selectedCards[0] !== null ? 'READY' : '未選択'}
              </span>
              <b>VS</b>
              <span className={selectedCards[1] !== null ? 'ready' : ''}>
                {playerNames[1]} {selectedCards[1] !== null ? 'READY' : '未選択'}
              </span>
            </div>

            {isHost && bothReady ? (
              <button
                type="button"
                className="primary-btn frontline-reveal-btn"
                onClick={revealBattle}
              >
                カード公開
              </button>
            ) : null}
          </div>
        ) : null}

        {phase === 'revealed' && battleResult ? (
          <div className={`frontline-battle-result ${battleResult.effectTheme}`}>
            <p className="eyebrow">BATTLE RESULT</p>

            <div className="frontline-reveal-cards">
              <div>
                <strong>{playerNames[1]}</strong>
                <BattleCard card={battleResult.revealedCards?.[1]} large />
                <span>
                  {cardLabel(battleResult.revealedCards?.[1])} / {getRoleLabel(battleResult.revealedCards?.[1])}
                </span>
              </div>

              <div className="frontline-vs big">VS</div>

              <div>
                <strong>{playerNames[0]}</strong>
                <BattleCard card={battleResult.revealedCards?.[0]} large />
                <span>
                  {cardLabel(battleResult.revealedCards?.[0])} / {getRoleLabel(battleResult.revealedCards?.[0])}
                </span>
              </div>
            </div>

            <div className="frontline-judge-box">
              <span>{battleResult.judgeType}</span>
              <h3>{battleResult.title}</h3>
              <p>{battleResult.summary}</p>
            </div>

            {isHost ? (
              <button
                type="button"
                className="primary-btn large-btn"
                onClick={nextTurn}
              >
                次ターンへ
              </button>
            ) : null}
          </div>
        ) : null}

        {phase === 'gameover' && battleResult ? (
          <div className="frontline-gameover">
            <p className="eyebrow">GAME OVER</p>
            <h2>{battleResult.winnerName} の勝利！</h2>
          </div>
        ) : null}
      </section>

      <section className="frontline-player-zone bottom">
        <div className="frontline-player-inner">
          <div className="frontline-player-status">
            <div>
              <p className="frontline-player-label">PLAYER 1</p>
              <h3>{playerNames[0]}</h3>
            </div>

            <div className="frontline-status-values">
              <div className="frontline-life">{buildHearts(Math.max(0, life[0]))}</div>
              <div className="frontline-shield">
                🛡 {buildShield(shield[0])} <span>{shield[0]}/{MAX_SHIELD}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {phase === 'selectBoth' ? (
        <section className="screen-card">
          <p className="eyebrow">YOUR HAND</p>
          <h2>{myPlayer.name}</h2>

          <p>{isMyReady ? '選択済みです。相手を待っています。' : 'カードを1枚選んでください。'}</p>

          <div className="frontline-hand-row">
            {(hands[myIndex] || []).map((card, index) => (
              <button
                type="button"
                key={card.id}
                className={`frontline-hand-slot ${selectedCards[myIndex] === index ? 'selected' : ''}`}
                onClick={() => chooseCard(index)}
                disabled={isMyReady}
              >
                <BattleCard card={card} />
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

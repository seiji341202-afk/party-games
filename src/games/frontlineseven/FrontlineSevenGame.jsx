import { useEffect, useMemo, useState } from 'react';
import './FrontlineSevenGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

const SUITS = {
  heart: {
    symbol: '♥',
    name: '攻撃',
    color: 'red',
    theme: 'attack',
  },
  club: {
    symbol: '♣',
    name: '反撃',
    color: 'black',
    theme: 'counter',
  },
  spade: {
    symbol: '♠',
    name: '防御',
    color: 'black',
    theme: 'guard',
  },
  diamond: {
    symbol: '♦',
    name: '突破',
    color: 'red',
    theme: 'break',
  },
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

function getIncomingNames(appPlayers = []) {
  return [
    appPlayers[0]?.name?.trim() || 'プレイヤー1',
    appPlayers[1]?.name?.trim() || 'プレイヤー2',
  ];
}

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
      `${playerNames[targetIndex]}はシールド${shieldPower}により${damage}ダメージを${finalDamage}ダメージに軽減。`
    );
    logs.push(`${playerNames[targetIndex]}のシールドは1削れて${shield[targetIndex]}になりました。`);

    return finalDamage;
  }

  life[targetIndex] -= damage;
  logs.push(`${playerNames[targetIndex]}に${damage}ダメージ。`);

  return damage;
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
      (a === secondSuit && b === firstSuit)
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
    index < value ? '❤' : '♡'
  ).join('');
}

function buildShield(value) {
  return Array.from({ length: MAX_SHIELD }, (_, index) =>
    index < value ? '■' : '□'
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

function PlayerZone({
  playerIndex,
  name,
  hand,
  life,
  shield,
  weakness,
  isTop = false,
  isRevealed,
  selectedIndex,
  onToggleReveal,
  onSelectCard,
  phase,
}) {
  const isReady = selectedIndex !== null;
  const canSelect = phase === 'selectBoth' && !isReady;
  const shouldShowCards = isRevealed && canSelect;

  return (
    <section className={`frontline-player-zone ${isTop ? 'top' : 'bottom'}`}>
      <div className="frontline-player-inner">
        <div className="frontline-player-status">
          <div>
            <p className="frontline-player-label">PLAYER {playerIndex + 1}</p>
            <h3>{name}</h3>
          </div>

          <div className="frontline-status-values">
            <div className="frontline-life">{buildHearts(life)}</div>
            <div className="frontline-shield">
              🛡 {buildShield(shield)} <span>{shield}/{MAX_SHIELD}</span>
            </div>

            {weakness > 0 ? (
              <div className="frontline-weak-badge">
                <strong>弱体中</strong>
                <span>次回効果 -{weakness}</span>
              </div>
            ) : (
              <div className="frontline-normal-badge">正常</div>
            )}
          </div>
        </div>

        <div className="frontline-hand-header">
          <button
            type="button"
            className={`frontline-hold-btn ${shouldShowCards ? 'active' : ''}`}
            onClick={onToggleReveal}
            disabled={!canSelect}
          >
            {shouldShowCards ? '手札を伏せる' : '手札を見る'}
          </button>

          <div className={`frontline-ready-badge ${isReady ? 'ready' : ''}`}>
            {isReady ? 'READY / 選択済み' : shouldShowCards ? '選択してください' : '未選択'}
          </div>
        </div>

        <div className="frontline-hand-row">
          {hand.map((card, index) => {
            const isSelected = selectedIndex === index;

            return (
              <button
                type="button"
                key={card.id}
                className={`frontline-hand-slot ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  if (shouldShowCards) onSelectCard(index);
                }}
                disabled={!shouldShowCards}
              >
                {shouldShowCards ? <BattleCard card={card} /> : <BackCard />}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function TurnBanner({ turn }) {
  return (
    <div className="frontline-turn-banner">
      <div className="frontline-turn-banner-inner">
        <span>TURN START</span>
        <strong>{turn}ターン目開始</strong>
      </div>
    </div>
  );
}

function MirrorInfoPanel({ turn, selectedCards, playerNames, flipped = false }) {
  const p1Ready = selectedCards[0] !== null;
  const p2Ready = selectedCards[1] !== null;

  return (
    <div className={`frontline-mirror-info ${flipped ? 'flipped' : ''}`}>
      <div className="frontline-mirror-row">
        <span>TURN</span>
        <strong>{turn}</strong>
      </div>

      <div className="frontline-mini-ready-row">
        <span className={p2Ready ? 'ready' : ''}>
          {playerNames[1]} {p2Ready ? 'READY' : '未選択'}
        </span>
        <b>VS</b>
        <span className={p1Ready ? 'ready' : ''}>
          {playerNames[0]} {p1Ready ? 'READY' : '未選択'}
        </span>
      </div>

      <div className="frontline-mini-affinity">
        <strong>相性</strong>
        <span>♥ → ♦ → ♠ → ♣ → ♥</span>
        <small>数字勝負：同スート / ♥vs♠ / ♣vs♦</small>
      </div>
    </div>
  );
}

function BattleZone({
  turn,
  phase,
  playerNames,
  selectedCards,
  battleResult,
  onReveal,
  onNextTurn,
  onRestart,
}) {
  const p1Ready = selectedCards[0] !== null;
  const p2Ready = selectedCards[1] !== null;
  const bothReady = p1Ready && p2Ready;

  const p1Card = battleResult?.revealedCards?.[0] ?? null;
  const p2Card = battleResult?.revealedCards?.[1] ?? null;

  return (
    <section className="frontline-battle-zone">
      <MirrorInfoPanel
        turn={turn}
        selectedCards={selectedCards}
        playerNames={playerNames}
        flipped
      />

      {phase === 'selectBoth' && (
        <div className="frontline-battle-ready">
          {bothReady ? (
            <>
              <p className="eyebrow">READY TO REVEAL</p>
              <h3>両者選択完了</h3>
              <button
                type="button"
                className="primary-btn frontline-reveal-btn"
                onClick={onReveal}
              >
                カード公開
              </button>
            </>
          ) : (
            <>
              <div className="frontline-vs">VS</div>
              <p className="frontline-battle-note">
                両者がカードを選ぶと公開できます
              </p>
            </>
          )}
        </div>
      )}

      {phase === 'revealed' && battleResult && (
        <div className={`frontline-battle-result ${battleResult.effectTheme}`}>
          <p className="eyebrow">BATTLE RESULT</p>

          <div className="frontline-reveal-cards">
            <div>
              <strong>{playerNames[1]}</strong>
              <BattleCard card={p2Card} large />
              <span>{cardLabel(p2Card)} / {getRoleLabel(p2Card)}</span>
            </div>

            <div className="frontline-vs big">VS</div>

            <div>
              <strong>{playerNames[0]}</strong>
              <BattleCard card={p1Card} large />
              <span>{cardLabel(p1Card)} / {getRoleLabel(p1Card)}</span>
            </div>
          </div>

          <div className="frontline-judge-box">
            <span>{battleResult.judgeType}</span>
            <h3>{battleResult.title}</h3>
            <p>{battleResult.summary}</p>
          </div>

          <div className="frontline-life-after">
            <div>
              <strong>{playerNames[0]}</strong>
              <span>{battleResult.afterLifeText[0]}</span>
            </div>
            <div>
              <strong>{playerNames[1]}</strong>
              <span>{battleResult.afterLifeText[1]}</span>
            </div>
          </div>

          <details className="frontline-detail-log">
            <summary>詳細ログ</summary>
            {battleResult.logs.map((log, index) => (
              <p key={`frontline-log-${index}`}>{log}</p>
            ))}
          </details>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={onNextTurn}
          >
            次ターンへ
          </button>
        </div>
      )}

      {phase === 'gameover' && battleResult && (
        <div className="frontline-gameover">
          <p className="eyebrow">GAME OVER</p>
          <h2>{battleResult.winnerName} の勝利！</h2>
          <p>スマホを挟んだ決闘の決着です。</p>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={onRestart}
          >
            タイトルへ戻る
          </button>
        </div>
      )}

      <MirrorInfoPanel
        turn={turn}
        selectedCards={selectedCards}
        playerNames={playerNames}
      />
    </section>
  );
}

export function FrontlineSevenGame({ players: appPlayers = [] }) {
  const incomingNames = useMemo(
    () => getIncomingNames(appPlayers),
    [appPlayers]
  );

  const [playerNames, setPlayerNames] = useState(incomingNames);
  const [gameStarted, setGameStarted] = useState(false);

  const [deck, setDeck] = useState([]);
  const [discardPile, setDiscardPile] = useState([]);
  const [hands, setHands] = useState([[], []]);

  const [life, setLife] = useState([INITIAL_LIFE, INITIAL_LIFE]);
  const [shield, setShield] = useState([0, 0]);
  const [weakness, setWeakness] = useState([0, 0]);

  const [revealedHands, setRevealedHands] = useState([false, false]);
  const [selectedCards, setSelectedCards] = useState([null, null]);

  const [turn, setTurn] = useState(1);
  const [phase, setPhase] = useState('selectBoth');
  const [battleResult, setBattleResult] = useState(null);
  const [showTurnBanner, setShowTurnBanner] = useState(false);

  useEffect(() => {
    if (gameStarted) return;

    setPlayerNames(incomingNames);
  }, [incomingNames, gameStarted]);

  useEffect(() => {
    if (!showTurnBanner) return undefined;

    const timer = window.setTimeout(() => {
      setShowTurnBanner(false);
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [showTurnBanner, turn]);

  useEffect(() => {
    if (!gameStarted) return;

    if (life[0] <= 0 || life[1] <= 0) {
      const winnerIndex = life[0] <= 0 ? 1 : 0;

      setBattleResult((prev) => ({
        ...(prev ?? {}),
        winnerName: playerNames[winnerIndex],
      }));

      setPhase('gameover');
    }
  }, [life, gameStarted, playerNames]);

  function startGame() {
    const normalizedNames = playerNames.map((name, index) =>
      name.trim() || `プレイヤー${index + 1}`
    );

    const newDeck = createDeck();

    const firstHand = newDeck.splice(0, HAND_SIZE);
    const secondHand = newDeck.splice(0, HAND_SIZE);

    setPlayerNames(normalizedNames);
    setDeck(newDeck);
    setDiscardPile([]);
    setHands([firstHand, secondHand]);

    setLife([INITIAL_LIFE, INITIAL_LIFE]);
    setShield([0, 0]);
    setWeakness([0, 0]);

    setRevealedHands([false, false]);
    setSelectedCards([null, null]);

    setTurn(1);
    setBattleResult(null);
    setPhase('selectBoth');
    setGameStarted(true);
    setShowTurnBanner(true);
  }

  function endGameEarly() {
    const winnerIndex = life[1] > life[0] ? 1 : 0;
    setBattleResult((prev) => ({ ...(prev ?? {}), winnerName: playerNames[winnerIndex] }));
    setPhase('gameover');
  }

  useGameSession({
    isSetup: !gameStarted,
    isResult: gameStarted && phase === 'gameover',
    onEnd: endGameEarly,
    onReplaySame: startGame,
    onReplaySettings: () => setGameStarted(false),
  });

  function toggleHandReveal(playerIndex) {
    setRevealedHands((prev) =>
      prev.map((item, index) => (index === playerIndex ? !item : item))
    );
  }

  function hideHand(playerIndex) {
    setRevealedHands((prev) =>
      prev.map((item, index) => (index === playerIndex ? false : item))
    );
  }

  function chooseCard(playerIndex, cardIndex) {
    if (selectedCards[playerIndex] !== null) return;

    setSelectedCards((prev) =>
      prev.map((item, index) => (index === playerIndex ? cardIndex : item))
    );

    hideHand(playerIndex);
  }

  function revealBattle() {
    resolveBattle(selectedCards);
  }

  function resolveBattle(cardIndexes) {
    const firstCard = hands[0][cardIndexes[0]];
    const secondCard = hands[1][cardIndexes[1]];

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

    const newLife = [...life];
    const newShield = [...shield];
    const newWeakness = [...weakness];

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

      finishTurn(firstCard, secondCard, cardIndexes, newLife, newShield, newWeakness, {
        title,
        summary,
        judgeType,
        logs,
        effectTheme,
        revealedCards: [firstCard, secondCard],
      });

      return;
    }

    const winnerCard = roundWinner === 0 ? firstCard : secondCard;
    const loserIndex = roundWinner === 0 ? 1 : 0;

    let effectValue = getEffectValue(winnerCard.value);

    if (newWeakness[roundWinner] > 0) {
      const weakAmount = newWeakness[roundWinner];
      effectValue = Math.max(0, effectValue - weakAmount);
      newWeakness[roundWinner] = 0;
      logs.push(`${playerNames[roundWinner]}は弱体状態のため効果量-${weakAmount}。`);
    }

    const suit = winnerCard.suit;
    effectTheme = SUITS[suit].theme;

    if (suit === 'heart') {
      const dealtDamage = applyShieldedDamage({
        life: newLife,
        shield: newShield,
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
        life: newLife,
        shield: newShield,
        targetIndex: loserIndex,
        damage: counter.damage,
        playerNames,
        logs,
        reason: '反撃',
      });

      newWeakness[loserIndex] = Math.max(newWeakness[loserIndex], counter.weaknessAmount);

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
      const beforeShield = newShield[roundWinner];
      newShield[roundWinner] = Math.min(MAX_SHIELD, newShield[roundWinner] + effectValue);
      const gained = newShield[roundWinner] - beforeShield;

      title = `${playerNames[roundWinner]} WIN`;
      summary = `シールド獲得！ ${playerNames[roundWinner]}のシールド+${gained}。`;
      logs.push(summary);
    }

    if (suit === 'diamond') {
      const shieldBreak = Math.min(effectValue, newShield[loserIndex]);
      newShield[loserIndex] -= shieldBreak;

      const remain = effectValue - shieldBreak;

      if (remain > 0) {
        if (hands[loserIndex].length > 3) {
          logs.push(`${playerNames[loserIndex]}の手札を1枚破壊。`);
        } else {
          newLife[roundWinner] = Math.min(INITIAL_LIFE, newLife[roundWinner] + 1);
          logs.push(`${playerNames[roundWinner]}が1回復。`);
        }
      }

      title = `${playerNames[roundWinner]} WIN`;
      summary = `シールド破壊！ ${playerNames[loserIndex]}の盾を${shieldBreak}削りました。`;
      logs.push(summary);
    }

    finishTurn(firstCard, secondCard, cardIndexes, newLife, newShield, newWeakness, {
      title,
      summary,
      judgeType,
      logs,
      effectTheme,
      revealedCards: [firstCard, secondCard],
    });
  }

  function finishTurn(
    firstCard,
    secondCard,
    cardIndexes,
    newLife,
    newShield,
    newWeakness,
    resultData
  ) {
    const updatedHands = [
      hands[0].filter((_, index) => index !== cardIndexes[0]),
      hands[1].filter((_, index) => index !== cardIndexes[1]),
    ];

    let currentDeck = [...deck];
    let currentDiscard = [...discardPile, firstCard, secondCard];

    for (let player = 0; player < 2; player += 1) {
      const result = drawCards(
        currentDeck,
        currentDiscard,
        HAND_SIZE - updatedHands[player].length
      );

      updatedHands[player] = [...updatedHands[player], ...result.drawn];
      currentDeck = result.deck;
      currentDiscard = result.discardPile;
    }

    setHands(updatedHands);
    setDeck(currentDeck);
    setDiscardPile(currentDiscard);

    setLife(newLife);
    setShield(newShield);
    setWeakness(newWeakness);

    setBattleResult({
      ...resultData,
      afterLifeText: [
        buildHearts(Math.max(0, newLife[0])),
        buildHearts(Math.max(0, newLife[1])),
      ],
    });

    setPhase('revealed');
  }

  function nextTurn() {
    setSelectedCards([null, null]);
    setRevealedHands([false, false]);
    setBattleResult(null);
    setTurn((prev) => prev + 1);
    setPhase('selectBoth');
    setShowTurnBanner(true);
  }

  if (!gameStarted) {
    return (
      <GameSetup
        title="フロントライン７"
        eyebrow="FRONTLINE 7"
        description="スマホ1台を挟んで遊ぶ、2人専用の同時公開トランプバトルです。"
        playerNames={playerNames}
        onPlayerNamesChange={setPlayerNames}
        minPlayers={2}
        maxPlayers={2}
        onStart={startGame}
        startLabel="ゲーム開始"
      />
    );
  }

  return (
    <div className="frontline-table">
      {showTurnBanner ? <TurnBanner turn={turn} /> : null}

      <PlayerZone
        playerIndex={1}
        name={playerNames[1]}
        hand={hands[1]}
        life={Math.max(0, life[1])}
        shield={shield[1]}
        weakness={weakness[1]}
        isTop
        isRevealed={revealedHands[1]}
        selectedIndex={selectedCards[1]}
        onToggleReveal={() => toggleHandReveal(1)}
        onSelectCard={(cardIndex) => chooseCard(1, cardIndex)}
        phase={phase}
      />

      <BattleZone
        turn={turn}
        phase={phase}
        playerNames={playerNames}
        selectedCards={selectedCards}
        battleResult={battleResult}
        onReveal={revealBattle}
        onNextTurn={nextTurn}
        onRestart={() => {
          setGameStarted(false);
          setPhase('selectBoth');
        }}
      />

      <PlayerZone
        playerIndex={0}
        name={playerNames[0]}
        hand={hands[0]}
        life={Math.max(0, life[0])}
        shield={shield[0]}
        weakness={weakness[0]}
        isRevealed={revealedHands[0]}
        selectedIndex={selectedCards[0]}
        onToggleReveal={() => toggleHandReveal(0)}
        onSelectCard={(cardIndex) => chooseCard(0, cardIndex)}
        phase={phase}
      />
    </div>
  );
}

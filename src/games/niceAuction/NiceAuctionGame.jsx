import { useEffect, useMemo, useState } from 'react';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import { normalizeNames } from '../../utils/normalize';
import {
  NICE_AUCTION_MIN_ROUNDS,
  NICE_AUCTION_MAX_ROUNDS,
  NICE_AUCTION_TIMER_SECONDS,
  getRandomNiceAuctionItems,
} from './niceAuctionData';
import './NiceAuctionGame.css';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;
const BID_STEP = 10;
const RANDOM_ROUND_VALUE = 'random';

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

function formatYen(value) {
  return `${Number(value || 0).toLocaleString('ja-JP')}円`;
}

function clampRoundCount(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return 7;

  return Math.min(
    NICE_AUCTION_MAX_ROUNDS,
    Math.max(NICE_AUCTION_MIN_ROUNDS, number),
  );
}

function getRandomRoundCount() {
  return (
    Math.floor(
      Math.random() * (NICE_AUCTION_MAX_ROUNDS - NICE_AUCTION_MIN_ROUNDS + 1),
    ) + NICE_AUCTION_MIN_ROUNDS
  );
}

function getNextBidPrice(currentPrice) {
  return Number(currentPrice || 0) + BID_STEP;
}

function isValidBidPrice(value, currentPrice) {
  const number = Number(value);

  if (!Number.isInteger(number)) return false;
  if (number <= currentPrice) return false;
  if (number % BID_STEP !== 0) return false;

  return true;
}

function getRanking(players) {
  return [...players].sort((a, b) => b.score - a.score);
}

function calculateResult(item, price) {
  if (!item || price <= 0) {
    return {
      point: 0,
      isOver: false,
      difference: 0,
      text: '入札がありませんでした。',
    };
  }

  if (price <= item.value) {
    const difference = item.value - price;

    return {
      point: difference,
      isOver: false,
      difference,
      text: `価値以下で落札！ +${formatYen(difference)}相当の得点`,
    };
  }

  const over = price - item.value;

  return {
    point: over * -2,
    isOver: true,
    difference: over,
    text: `価値超え！ ペナルティ -${formatYen(over * 2)}相当`,
  };
}

export function NiceAuctionGame({
  players: appPlayers = [],
  playerCount,
}) {
  const incomingNames = useMemo(
    () => buildIncomingNames(appPlayers, playerCount),
    [appPlayers, playerCount],
  );

  const [phase, setPhase] = useState('setup');
  const [setupPlayerNames, setSetupPlayerNames] = useState(incomingNames);
  const [roundCount, setRoundCount] = useState(7);
  const [isRandomRound, setIsRandomRound] = useState(false);

  const [players, setPlayers] = useState([]);
  const [items, setItems] = useState([]);
  const [roundIndex, setRoundIndex] = useState(0);

  const [currentPrice, setCurrentPrice] = useState(0);
  const [highestBidderId, setHighestBidderId] = useState('');
  const [bidPlayerId, setBidPlayerId] = useState('');
  const [bidPrice, setBidPrice] = useState('');
  const [timeLeft, setTimeLeft] = useState(NICE_AUCTION_TIMER_SECONDS);
  const [lastMessage, setLastMessage] = useState('');
  const [roundResult, setRoundResult] = useState(null);

  const currentItem = items[roundIndex];
  const highestBidder = players.find((player) => player.id === Number(highestBidderId));
  const selectedBidder = players.find((player) => player.id === Number(bidPlayerId));

  useEffect(() => {
    if (phase !== 'auction') return undefined;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setPhase('hammer');
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, currentPrice, roundIndex]);

  function startGame() {
    const randomMode = roundCount === RANDOM_ROUND_VALUE;
    const safeRoundCount = randomMode ? getRandomRoundCount() : clampRoundCount(roundCount);
    const names = normalizeNames(setupPlayerNames, setupPlayerNames.length);
    const nextPlayers = buildPlayers(names);
    const nextItems = getRandomNiceAuctionItems(safeRoundCount);

    setIsRandomRound(randomMode);
    setPlayers(nextPlayers);
    setItems(nextItems);
    setRoundIndex(0);

    setCurrentPrice(0);
    setHighestBidderId('');
    setBidPlayerId(String(nextPlayers[0]?.id || ''));
    setBidPrice(String(BID_STEP));
    setTimeLeft(NICE_AUCTION_TIMER_SECONDS);
    setLastMessage(randomMode ? 'ランダムラウンドで開始！何回で終わるかは秘密です。' : 'オークション開始！');
    setRoundResult(null);

    setPhase('preview');
  }

  function resetToSetup() {
    setPhase('setup');
    setSetupPlayerNames(incomingNames);
    setRoundCount(7);
    setIsRandomRound(false);
    setPlayers([]);
    setItems([]);
    setRoundIndex(0);
    setCurrentPrice(0);
    setHighestBidderId('');
    setBidPlayerId('');
    setBidPrice('');
    setTimeLeft(NICE_AUCTION_TIMER_SECONDS);
    setLastMessage('');
    setRoundResult(null);
  }

  useGameSession({
    isSetup: phase === 'setup',
    isResult: phase === 'final',
    onEnd: () => setPhase('final'),
    onReplaySame: startGame,
    onReplaySettings: resetToSetup,
  });

  function submitBid() {
    const nextPrice = Number(bidPrice);

    if (!selectedBidder) {
      setLastMessage('入札者を選んでください。');
      return;
    }

    if (!isValidBidPrice(nextPrice, currentPrice)) {
      setLastMessage(
        `10円単位で、現在価格より高い金額を入力してください。最低 ${formatYen(getNextBidPrice(currentPrice))} です。`,
      );
      return;
    }

    setCurrentPrice(nextPrice);
    setHighestBidderId(String(selectedBidder.id));
    setBidPrice(String(getNextBidPrice(nextPrice)));
    setTimeLeft(NICE_AUCTION_TIMER_SECONDS);
    setLastMessage(`${selectedBidder.name}さんが${formatYen(nextPrice)}で入札！`);
  }

  function showResult() {
    const result = calculateResult(currentItem, currentPrice);

    const nextPlayers = players.map((player) => {
      if (player.id !== Number(highestBidderId)) return player;

      return {
        ...player,
        score: player.score + result.point,
      };
    });

    setPlayers(nextPlayers);
    setRoundResult({
      ...result,
      item: currentItem,
      price: currentPrice,
      bidder: highestBidder || null,
    });
    setPhase('result');
  }

  function nextRound() {
    const nextIndex = roundIndex + 1;

    if (nextIndex >= items.length) {
      setPhase('final');
      return;
    }

    setRoundIndex(nextIndex);
    setCurrentPrice(0);
    setHighestBidderId('');
    setBidPlayerId(String(players[0]?.id || ''));
    setBidPrice(String(BID_STEP));
    setTimeLeft(NICE_AUCTION_TIMER_SECONDS);
    setLastMessage(
      isRandomRound
        ? '次の商品です。まだ続くようです。'
        : '次の商品です。オークション開始！',
    );
    setRoundResult(null);
    setPhase('preview');
  }

  if (phase === 'setup') {
    return (
      <GameSetup
        title="NICEオークション！"
        eyebrow="NICE AUCTION"
        description="本当の価値を超えないギリギリを狙う、自由入札オークションゲームです。"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={MIN_PLAYERS}
        maxPlayers={MAX_PLAYERS}
        onStart={startGame}
        startLabel="ゲーム開始"
      >
        <label>
          <span>ラウンド数</span>
          <select
            className="nice-auction-select"
            value={roundCount}
            onChange={(event) => {
              const value = event.target.value;
              setRoundCount(
                value === RANDOM_ROUND_VALUE
                  ? RANDOM_ROUND_VALUE
                  : clampRoundCount(value),
              );
            }}
          >
            {Array.from(
              { length: NICE_AUCTION_MAX_ROUNDS - NICE_AUCTION_MIN_ROUNDS + 1 },
              (_, index) => NICE_AUCTION_MIN_ROUNDS + index,
            ).map((count) => (
              <option key={count} value={count}>
                {count}ラウンド
              </option>
            ))}

            <option value={RANDOM_ROUND_VALUE}>
              ランダムラウンド
            </option>
          </select>
        </label>
      </GameSetup>
    );
  }

  if (phase === 'preview') {
    return (
      <div className="nice-auction-game game-stack">
        <section className="screen-card nice-auction-card nice-auction-preview-card">
          <p className="eyebrow">
            ITEM PREVIEW
            {isRandomRound ? '' : ` ${roundIndex + 1} / ${items.length}`}
          </p>
          <h2>出品物 {roundIndex + 1}</h2>

          {isRandomRound ? (
            <p className="nice-auction-message">
              ランダムラウンド中です。いつ最終商品になるかは分かりません。
            </p>
          ) : null}

          <div className="nice-auction-item-box">
            <span>商品</span>
            <strong>{currentItem?.name}</strong>
          </div>

          <div className="nice-auction-review-list">
            {currentItem?.reviews.map((review, index) => (
              <div key={review} className="nice-auction-review">
                <span>評判 {index + 1}</span>
                <p>{review}</p>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={() => {
              setTimeLeft(NICE_AUCTION_TIMER_SECONDS);
              setLastMessage('オークション開始！');
              setPhase('auction');
            }}
          >
            オークションを始める
          </button>
        </section>
      </div>
    );
  }

  if (phase === 'auction') {
    return (
      <div className="nice-auction-game game-stack">
        <section className="screen-card nice-auction-card">
          <p className="eyebrow">
            ROUND {roundIndex + 1}
            {isRandomRound ? '' : ` / ${items.length}`}
          </p>
          <h2>NICEオークション！</h2>

          {isRandomRound ? (
            <p className="nice-auction-message">
              ランダムラウンド中。突然これが最終オークションになるかもしれません。
            </p>
          ) : null}

          <div className="nice-auction-item-box">
            <span>商品</span>
            <strong>{currentItem?.name}</strong>
          </div>

          <div className="nice-auction-review-list">
            {currentItem?.reviews.map((review, index) => (
              <div key={review} className="nice-auction-review">
                <span>評判 {index + 1}</span>
                <p>{review}</p>
              </div>
            ))}
          </div>

          <div className="nice-auction-price-panel">
            <span>現在価格</span>
            <strong>{formatYen(currentPrice)}</strong>
            <em>
              最高入札者：
              {highestBidder ? highestBidder.name : 'まだ入札なし'}
            </em>
          </div>

          <div className="nice-auction-timer">
            <div>
              <span>残り時間</span>
              <strong>{timeLeft}秒</strong>
            </div>

            <div className="nice-auction-timer-track">
              <div
                className="nice-auction-timer-fill"
                style={{
                  width: `${(timeLeft / NICE_AUCTION_TIMER_SECONDS) * 100}%`,
                }}
              />
            </div>
          </div>

          <p className="nice-auction-message">{lastMessage}</p>

          <div className="nice-auction-bid-panel">
            <label>
              <span>入札者</span>
              <select
                value={bidPlayerId}
                onChange={(event) => setBidPlayerId(event.target.value)}
              >
                {players.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>入札額</span>
              <input
                type="number"
                min={getNextBidPrice(currentPrice)}
                step={BID_STEP}
                value={bidPrice}
                onChange={(event) => setBidPrice(event.target.value)}
              />
            </label>

            <button
              type="button"
              className="primary-btn large-btn"
              onClick={submitBid}
            >
              入札する
            </button>
          </div>

          <div className="nice-auction-score-list">
            {getRanking(players).map((player, index) => (
              <div key={player.id} className="nice-auction-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score.toLocaleString('ja-JP')}点</em>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (phase === 'hammer') {
    return (
      <div className="nice-auction-game game-stack">
        <section className="screen-card nice-auction-card nice-auction-hammer-card">
          <p className="eyebrow">HAMMER PRICE</p>
          <h2>ハンマープライス！</h2>

          <div className="nice-auction-hammer-icon">🔨</div>

          <div className="nice-auction-price-panel">
            <span>落札価格</span>
            <strong>{formatYen(currentPrice)}</strong>
            <em>
              落札者：
              {highestBidder ? highestBidder.name : 'なし'}
            </em>
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={showResult}
          >
            本当の価値を見る
          </button>
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    return (
      <div className="nice-auction-game game-stack">
        <section className="screen-card nice-auction-card">
          <p className="eyebrow">RESULT</p>
          <h2>価値発表</h2>

          <div className="nice-auction-item-box">
            <span>商品</span>
            <strong>{roundResult?.item?.name}</strong>
          </div>

          <div className="nice-auction-result-box">
            <div>
              <span>本当の価値</span>
              <strong>{formatYen(roundResult?.item?.value)}</strong>
            </div>

            <div>
              <span>ハンマープライス</span>
              <strong>{formatYen(roundResult?.price)}</strong>
            </div>

            <div className={roundResult?.isOver ? 'over' : 'safe'}>
              <span>{roundResult?.isOver ? '価値超え' : '差額'}</span>
              <strong>{formatYen(roundResult?.difference)}</strong>
            </div>
          </div>

          <div
            className={[
              'nice-auction-round-point',
              roundResult?.point < 0 ? 'minus' : 'plus',
            ].join(' ')}
          >
            <span>{roundResult?.bidder?.name || '落札者なし'}</span>
            <strong>
              {roundResult?.point > 0 ? '+' : ''}
              {Number(roundResult?.point || 0).toLocaleString('ja-JP')}点
            </strong>
            <p>{roundResult?.text}</p>
          </div>

          <div className="nice-auction-score-list">
            {getRanking(players).map((player, index) => (
              <div key={player.id} className="nice-auction-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score.toLocaleString('ja-JP')}点</em>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={nextRound}
          >
            {roundIndex + 1 >= items.length ? '最終結果へ' : '次の商品へ'}
          </button>
        </section>
      </div>
    );
  }

  if (phase === 'final') {
    const ranking = getRanking(players);
    const topScore = ranking[0]?.score ?? 0;
    const winners = ranking.filter((player) => player.score === topScore);

    return (
      <div className="nice-auction-game game-stack">
        <section className="screen-card nice-auction-card nice-auction-final-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="nice-auction-winner-box">
            <span>勝者</span>
            <strong>{winners.map((player) => player.name).join('、')}</strong>
            <p>{topScore.toLocaleString('ja-JP')}点</p>
          </div>

          <div className="nice-auction-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="nice-auction-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score.toLocaleString('ja-JP')}点</em>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button type="button" className="primary-btn" onClick={startGame}>
              もう一度遊ぶ
            </button>

            <button type="button" className="secondary-btn" onClick={resetToSetup}>
              設定へ戻る
            </button>
          </div>
        </section>
      </div>
    );
  }

  return null;
}

export default NiceAuctionGame;

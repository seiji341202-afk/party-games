import { useEffect, useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import {
  NICE_AUCTION_MIN_ROUNDS,
  NICE_AUCTION_MAX_ROUNDS,
  NICE_AUCTION_TIMER_SECONDS,
  getRandomNiceAuctionItems,
} from './niceAuctionData';
import './OnlineNiceAuctionGame.css';

const RULE_IMAGE_PATH = '/rules/nice-auction-1.png';
const RANDOM_ROUND_VALUE = 'random';
const BID_STEP = 10;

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

function createInitialScores(players) {
  const scores = {};

  players.forEach((player) => {
    scores[player.id] = 0;
  });

  return scores;
}

function getRanking(players, scores) {
  return [...players]
    .map((player) => ({
      ...player,
      score: scores[player.id] || 0,
    }))
    .sort((a, b) => b.score - a.score);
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

function getPlayerName(players, playerId) {
  return players.find((player) => player.id === playerId)?.name || 'なし';
}

function getActiveBidderCount(players, droppedPlayerIds) {
  return players.filter((player) => !droppedPlayerIds.includes(player.id)).length;
}

export function OnlineNiceAuctionGame({
  room,
  roomId,
  playerId,
}) {
  const players = room?.players || [];
  const gameData = room?.niceAuction || {};

  const phase = gameData.phase || 'waiting';
  const roundCount = gameData.roundCount || 7;
  const isRandomRound = Boolean(gameData.isRandomRound);
  const roundIndex = gameData.roundIndex || 0;
  const items = gameData.items || [];
  const currentItem = gameData.currentItem || items[roundIndex] || null;

  const currentPrice = gameData.currentPrice || 0;
  const highestBidderId = gameData.highestBidderId || '';
  const lastBidderId = gameData.lastBidderId || '';
  const droppedPlayerIds = gameData.droppedPlayerIds || [];
  const scores = gameData.scores || {};
  const roundResult = gameData.roundResult || null;
  const lastMessage = gameData.lastMessage || 'ゲーム開始を待っています';
  const timerEndsAt = gameData.timerEndsAt || 0;

  const myPlayer = players.find((player) => player.id === playerId);
  const isHost = room?.hostId === playerId;

  const [setupRoundCount, setSetupRoundCount] = useState(roundCount);
  const [bidPrice, setBidPrice] = useState('');
  const [now, setNow] = useState(Date.now());

  const ranking = useMemo(
    () => getRanking(players, scores),
    [players, scores],
  );

  const timeLeft = Math.max(
    0,
    Math.ceil((timerEndsAt - now) / 1000),
  );

  const isDropped = droppedPlayerIds.includes(playerId);
  const isCurrentHighestBidder = highestBidderId === playerId;
  const activeBidderCount = getActiveBidderCount(players, droppedPlayerIds);

  const canBid =
    phase === 'auction' &&
    myPlayer &&
    !isDropped &&
    !isCurrentHighestBidder &&
    isValidBidPrice(bidPrice, currentPrice);

  useEffect(() => {
    if (phase !== 'auction') return undefined;

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 300);

    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'auction') return;
    if (!isHost) return;
    if (!timerEndsAt) return;
    if (timeLeft > 0) return;

    updateRoomState(roomId, {
      niceAuction: {
        ...gameData,
        phase: 'hammer',
        lastMessage: 'ハンマープライス！',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: 'ハンマープライス！',
        updatedAt: Date.now(),
      },
    });
  }, [phase, isHost, timerEndsAt, timeLeft, roomId]);

  useEffect(() => {
    if (phase !== 'auction') return;
    setBidPrice(String(getNextBidPrice(currentPrice)));
  }, [phase, currentPrice]);

  async function startGame() {
    if (!isHost || players.length < 2) return;

    const isRandom = setupRoundCount === RANDOM_ROUND_VALUE;
    const safeRoundCount = isRandom ? getRandomRoundCount() : clampRoundCount(setupRoundCount);
    const selectedItems = getRandomNiceAuctionItems(safeRoundCount);
    const firstItem = selectedItems[0];

    await updateRoomState(roomId, {
      status: 'playing',
      niceAuction: {
        phase: 'preview',
        roundCount: safeRoundCount,
        isRandomRound: isRandom,
        roundIndex: 0,
        items: selectedItems,
        currentItem: firstItem,
        currentPrice: 0,
        highestBidderId: '',
        lastBidderId: '',
        droppedPlayerIds: [],
        scores: createInitialScores(players),
        roundResult: null,
        timerEndsAt: Date.now() + NICE_AUCTION_TIMER_SECONDS * 1000,
        lastMessage: isRandom
          ? 'ランダムラウンドでオークション開始！'
          : 'オークション開始！',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        selectedGameTitle: 'NICEオークション！',
        text: 'NICEオークション！を開始しました',
        updatedAt: Date.now(),
      },
    });

    setBidPrice(String(BID_STEP));
  }

  async function startAuctionRound() {
    if (!isHost || phase !== 'preview') return;

    await updateRoomState(roomId, {
      niceAuction: {
        ...gameData,
        phase: 'auction',
        droppedPlayerIds: [],
        timerEndsAt: Date.now() + NICE_AUCTION_TIMER_SECONDS * 1000,
        lastMessage: 'オークション開始！',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: `第${roundIndex + 1}ラウンドのオークションを開始しました`,
        updatedAt: Date.now(),
      },
    });

    setBidPrice(String(getNextBidPrice(currentPrice)));
  }

  async function submitBid() {
    if (phase !== 'auction' || !myPlayer) return;
    if (isDropped) return;
    if (highestBidderId === myPlayer.id) return;

    const nextPrice = Number(bidPrice);

    if (!isValidBidPrice(nextPrice, currentPrice)) {
      return;
    }

    await updateRoomState(roomId, {
      niceAuction: {
        ...gameData,
        currentPrice: nextPrice,
        highestBidderId: myPlayer.id,
        lastBidderId: myPlayer.id,
        timerEndsAt: Date.now() + NICE_AUCTION_TIMER_SECONDS * 1000,
        lastMessage: `${myPlayer.name}さんが${formatYen(nextPrice)}で入札！`,
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name}さんが${formatYen(nextPrice)}で入札！`,
        updatedAt: Date.now(),
      },
    });

    setBidPrice(String(getNextBidPrice(nextPrice)));
  }

  async function dropOutAuction() {
    if (phase !== 'auction' || !myPlayer) return;
    if (isDropped) return;

    const nextDroppedPlayerIds = [...new Set([...droppedPlayerIds, myPlayer.id])];
    const nextActiveBidderCount = getActiveBidderCount(players, nextDroppedPlayerIds);

    const shouldHammer = highestBidderId
      ? nextActiveBidderCount <= 1
      : nextActiveBidderCount <= 0;

    await updateRoomState(roomId, {
      niceAuction: {
        ...gameData,
        phase: shouldHammer ? 'hammer' : 'auction',
        droppedPlayerIds: nextDroppedPlayerIds,
        lastMessage: shouldHammer
          ? `${myPlayer.name}さんが降りました。ハンマープライス！`
          : `${myPlayer.name}さんがこのラウンドを降りました。`,
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: shouldHammer
          ? 'ハンマープライス！'
          : `${myPlayer.name}さんがこのラウンドを降りました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function showResult() {
    if (!isHost || phase !== 'hammer') return;

    const result = calculateResult(currentItem, currentPrice);
    const nextScores = { ...scores };

    if (highestBidderId) {
      nextScores[highestBidderId] = (nextScores[highestBidderId] || 0) + result.point;
    }

    await updateRoomState(roomId, {
      niceAuction: {
        ...gameData,
        phase: 'result',
        scores: nextScores,
        roundResult: {
          ...result,
          item: currentItem,
          price: currentPrice,
          bidderId: highestBidderId,
        },
        lastMessage: '本当の価値を公開しました',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: '本当の価値を公開しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function nextRound() {
    if (!isHost) return;

    const nextIndex = roundIndex + 1;

    if (nextIndex >= items.length) {
      await updateRoomState(roomId, {
        niceAuction: {
          ...gameData,
          phase: 'final',
          lastMessage: '最終結果を表示しました',
          updatedAt: Date.now(),
        },
        state: {
          ...(room?.state || {}),
          text: '最終結果を表示しました',
          updatedAt: Date.now(),
        },
      });

      return;
    }

    await updateRoomState(roomId, {
      niceAuction: {
        ...gameData,
        phase: 'preview',
        roundIndex: nextIndex,
        currentItem: items[nextIndex],
        currentPrice: 0,
        highestBidderId: '',
        lastBidderId: '',
        droppedPlayerIds: [],
        roundResult: null,
        timerEndsAt: Date.now() + NICE_AUCTION_TIMER_SECONDS * 1000,
        lastMessage: '次の商品です。オークション開始！',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: `第${nextIndex + 1}ラウンドを開始しました`,
        updatedAt: Date.now(),
      },
    });

    setBidPrice(String(BID_STEP));
  }

  async function restartGame() {
    if (!isHost) return;

    await updateRoomState(roomId, {
      status: 'game-selected',
      niceAuction: {
        phase: 'waiting',
        roundCount: 7,
        isRandomRound: false,
        roundIndex: 0,
        items: [],
        currentItem: null,
        currentPrice: 0,
        highestBidderId: '',
        lastBidderId: '',
        droppedPlayerIds: [],
        scores: {},
        roundResult: null,
        timerEndsAt: 0,
        lastMessage: 'ゲーム開始を待っています',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: 'NICEオークション！の設定画面に戻りました',
        updatedAt: Date.now(),
      },
    });

    setSetupRoundCount(7);
    setBidPrice('');
  }

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'final',
    onEnd: () => updateRoomState(roomId, { niceAuction: { ...gameData, phase: 'final' } }),
    onReplaySame: startGame,
    onReplaySettings: restartGame,
  });

  if (!myPlayer) {
    return null;
  }

  if (phase === 'waiting') {
    return (
      <div className="online-nice-auction-game">
        <section className="screen-card online-nice-auction-card">
          <p className="eyebrow">NICE AUCTION</p>
          <h2>NICEオークション！</h2>

          <p className="online-nice-auction-lead">
            本当の価値を超えないギリギリを狙う、自由入札オークションゲームです。
          </p>

          <div className="online-nice-auction-status-grid">
            <div>
              <span>参加人数</span>
              <strong>{players.length}人</strong>
            </div>

            <div>
              <span>ラウンド</span>
              <strong>
                {setupRoundCount === RANDOM_ROUND_VALUE
                  ? 'ランダム'
                  : `${setupRoundCount}回`}
              </strong>
            </div>
          </div>

          {isHost ? (
            <label className="online-nice-auction-select-label">
              <span>ラウンド数</span>
              <select
                value={setupRoundCount}
                onChange={(event) => {
                  const value = event.target.value;
                  setSetupRoundCount(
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
          ) : null}

          <div className="ae-online-rule-box">
            <img src={RULE_IMAGE_PATH} alt="NICEオークション！ ルール" />
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startGame}
              disabled={players.length < 2}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="online-nice-auction-message">
              ホストの開始を待っています。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'preview') {
    return (
      <div className="online-nice-auction-game">
        <section className="screen-card online-nice-auction-card online-nice-auction-preview-card">
          <p className="eyebrow">
            ITEM PREVIEW
            {isRandomRound ? '' : ` ${roundIndex + 1} / ${roundCount}`}
          </p>
          <h2>出品物 {roundIndex + 1}</h2>

          {isRandomRound ? (
            <p className="online-nice-auction-message">
              ランダムラウンド中です。いつ最終商品になるかは分かりません。
            </p>
          ) : null}

          <div className="online-nice-auction-item-box">
            <span>商品</span>
            <strong>{currentItem?.name}</strong>
          </div>

          <div className="online-nice-auction-review-list">
            {currentItem?.reviews?.map((review, index) => (
              <div key={review} className="online-nice-auction-review">
                <span>評判 {index + 1}</span>
                <p>{review}</p>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startAuctionRound}
            >
              オークションを始める
            </button>
          ) : (
            <p className="online-nice-auction-message">
              ホストがオークションを開始します。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'auction') {
    return (
      <div className="online-nice-auction-game">
        <section className="screen-card online-nice-auction-card">
          <p className="eyebrow">
            ROUND {roundIndex + 1}
            {isRandomRound ? '' : ` / ${items.length}`}
          </p>
          <h2>NICEオークション！</h2>

          {isRandomRound ? (
            <p className="online-nice-auction-message">
              ランダムラウンド中。突然これが最終オークションになるかもしれません。
            </p>
          ) : null}

          <div className="online-nice-auction-item-box">
            <span>商品</span>
            <strong>{currentItem?.name}</strong>
          </div>

          <div className="online-nice-auction-review-list">
            {currentItem?.reviews?.map((review, index) => (
              <div key={review} className="online-nice-auction-review">
                <span>評判 {index + 1}</span>
                <p>{review}</p>
              </div>
            ))}
          </div>

          <div className="online-nice-auction-price-panel">
            <span>現在価格</span>
            <strong>{formatYen(currentPrice)}</strong>
            <em>最高入札者：{getPlayerName(players, highestBidderId)}</em>
          </div>

          <div className="online-nice-auction-timer">
            <div>
              <span>残り時間</span>
              <strong>{timeLeft}秒</strong>
            </div>

            <div className="online-nice-auction-timer-track">
              <div
                className="online-nice-auction-timer-fill"
                style={{
                  width: `${(timeLeft / NICE_AUCTION_TIMER_SECONDS) * 100}%`,
                }}
              />
            </div>
          </div>

          <p className="online-nice-auction-message">{lastMessage}</p>

          <div className="online-nice-auction-bid-panel">
            <label>
              <span>あなたの入札額</span>
              <input
                type="number"
                min={getNextBidPrice(currentPrice)}
                step={BID_STEP}
                value={bidPrice}
                onChange={(event) => setBidPrice(event.target.value)}
                disabled={isDropped || isCurrentHighestBidder}
              />
            </label>

            <button
              type="button"
              className="primary-btn large-btn"
              onClick={submitBid}
              disabled={!canBid}
            >
              {isCurrentHighestBidder
                ? '現在あなたが最高入札者です'
                : isDropped
                  ? 'このラウンドは降りました'
                  : '入札する'}
            </button>

            <button
              type="button"
              className="secondary-btn large-btn"
              onClick={dropOutAuction}
              disabled={isDropped || isCurrentHighestBidder}
            >
              {isDropped ? 'このラウンドは降りました' : 'このオークションを降りる'}
            </button>
          </div>

          <div className="online-nice-auction-status-grid">
            <div>
              <span>参加中</span>
              <strong>{activeBidderCount}人</strong>
            </div>

            <div>
              <span>降りた人数</span>
              <strong>{droppedPlayerIds.length}人</strong>
            </div>
          </div>

          <div className="online-nice-auction-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="online-nice-auction-score-row">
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
      <div className="online-nice-auction-game">
        <section className="screen-card online-nice-auction-card online-nice-auction-hammer-card">
          <p className="eyebrow">HAMMER PRICE</p>
          <h2>ハンマープライス！</h2>

          <div className="online-nice-auction-hammer-icon">🔨</div>

          <div className="online-nice-auction-price-panel">
            <span>落札価格</span>
            <strong>{formatYen(currentPrice)}</strong>
            <em>落札者：{getPlayerName(players, highestBidderId)}</em>
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={showResult}
            >
              本当の価値を見る
            </button>
          ) : (
            <p className="online-nice-auction-message">
              ホストが価値を公開します。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    return (
      <div className="online-nice-auction-game">
        <section className="screen-card online-nice-auction-card">
          <p className="eyebrow">RESULT</p>
          <h2>価値発表</h2>

          <div className="online-nice-auction-item-box">
            <span>商品</span>
            <strong>{roundResult?.item?.name}</strong>
          </div>

          <div className="online-nice-auction-result-box">
            <div>
              <span>本当の価値</span>
              <strong>{formatYen(roundResult?.item?.value)}</strong>
            </div>

            <div>
              <span>落札額</span>
              <strong>{formatYen(roundResult?.price)}</strong>
            </div>

            <div className={roundResult?.isOver ? 'over' : 'safe'}>
              <span>{roundResult?.isOver ? '価値超え' : '差額'}</span>
              <strong>{formatYen(roundResult?.difference)}</strong>
            </div>
          </div>

          <div
            className={[
              'online-nice-auction-round-point',
              roundResult?.point < 0 ? 'minus' : 'plus',
            ].join(' ')}
          >
            <span>{getPlayerName(players, roundResult?.bidderId)}</span>
            <strong>
              {roundResult?.point > 0 ? '+' : ''}
              {Number(roundResult?.point || 0).toLocaleString('ja-JP')}点
            </strong>
            <p>{roundResult?.text}</p>
          </div>

          <div className="online-nice-auction-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="online-nice-auction-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score.toLocaleString('ja-JP')}点</em>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={nextRound}
            >
              {isRandomRound
                ? '次へ'
                : roundIndex + 1 >= items.length
                  ? '最終結果へ'
                  : '次の商品へ'}
            </button>
          ) : (
            <p className="online-nice-auction-message">
              ホストの操作を待っています。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'final') {
    const topScore = ranking[0]?.score || 0;
    const winners = ranking.filter((player) => player.score === topScore);

    return (
      <div className="online-nice-auction-game">
        <section className="screen-card online-nice-auction-card online-nice-auction-final-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="online-nice-auction-winner-box">
            <span>勝者</span>
            <strong>{winners.map((player) => player.name).join('、')}</strong>
            <p>{topScore.toLocaleString('ja-JP')}点</p>
          </div>

          <div className="online-nice-auction-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="online-nice-auction-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score.toLocaleString('ja-JP')}点</em>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={restartGame}
            >
              もう一度遊ぶ
            </button>
          ) : (
            <p className="online-nice-auction-message">
              ホストの操作を待っています。
            </p>
          )}
        </section>
      </div>
    );
  }

  return null;
}

export default OnlineNiceAuctionGame;

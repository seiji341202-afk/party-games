import { useEffect, useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import { majorityJackTopics } from './majorityJackTopics';
import './MajorityJackGame.css';

const RULE_IMAGE_PATH = '/rules/majority-jack-1.png';

const TALK_TIME = 90;
const TOTAL_ROUNDS = 5;

function shuffle(array) {
  const copied = [...array];

  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }

  return copied;
}

function getMyPlayer(room, playerId) {
  return (room?.players || []).find((player) => player.id === playerId) || null;
}

function getMajorityOptions(votes) {
  const values = Object.values(votes);

  if (values.length === 0) {
    return [];
  }

  const countMap = {};

  values.forEach((option) => {
    countMap[option] = (countMap[option] || 0) + 1;
  });

  const max = Math.max(...Object.values(countMap));

  return Object.entries(countMap)
    .filter(([, count]) => count === max)
    .map(([option]) => option);
}

function calculateMajorityResult({ players, firstVotes, secondVotes }) {
  const majorityOptions = getMajorityOptions(secondVotes);
  const singleMajority = majorityOptions.length === 1;

  const playerResults = players.map((player) => {
    const before = firstVotes[player.id];
    const after = secondVotes[player.id];

    const changed = before !== after;
    const inMajority = majorityOptions.includes(after);

    let gained = 0;
    let label = '孤立';

    if (inMajority) {
      gained += singleMajority ? 2 : 1;

      if (changed) {
        gained += 1;
        label = 'ジャック成功';
      } else {
        label = '維持成功';
      }
    } else {
      gained -= 1;
    }

    return {
      playerId: player.id,
      playerName: player.name,
      before,
      after,
      gained,
      label,
    };
  });

  return {
    majorityOptions,
    playerResults,
  };
}

export function OnlineMajorityJackGame({
  roomId,
  room,
  playerId,
}) {
  const players = room?.players || [];
  const gameData = room?.majorityJack || {};

  const phase = gameData.phase || 'waiting';
  const round = gameData.round || 1;
  const scores = gameData.scores || {};
  const topic = gameData.topic || null;

  const firstVotes = gameData.firstVotes || {};
  const secondVotes = gameData.secondVotes || {};
  const talkEndAt = gameData.talkEndAt || null;

  const myPlayer = getMyPlayer(room, playerId);
  const isHost = room?.hostId === playerId;

  const [timeLeft, setTimeLeft] = useState(TALK_TIME);

  useEffect(() => {
    if (phase !== 'talk' || !talkEndAt) return undefined;

    const timer = window.setInterval(() => {
      const remain = Math.max(
        0,
        Math.ceil((talkEndAt - Date.now()) / 1000),
      );

      setTimeLeft(remain);
    }, 250);

    return () => window.clearInterval(timer);
  }, [phase, talkEndAt]);

  const hasFirstAnswered = Boolean(
    myPlayer && firstVotes[myPlayer.id],
  );

  const hasSecondAnswered = Boolean(
    myPlayer && secondVotes[myPlayer.id],
  );

  const firstAnswerCount = Object.keys(firstVotes).length;
  const secondAnswerCount = Object.keys(secondVotes).length;

  const allFirstAnswered =
    players.length > 0 &&
    firstAnswerCount >= players.length;

  const allSecondAnswered =
    players.length > 0 &&
    secondAnswerCount >= players.length;

  const resultData = useMemo(() => {
    if (Object.keys(secondVotes).length === 0) {
      return null;
    }

    return calculateMajorityResult({
      players,
      firstVotes,
      secondVotes,
    });
  }, [players, firstVotes, secondVotes]);

  async function startGame() {
    if (!isHost) return;

    const nextTopic = shuffle(majorityJackTopics)[0];

    const initialScores = {};

    players.forEach((player) => {
      initialScores[player.id] = 0;
    });

    await updateRoomState(roomId, {
      status: 'playing',

      majorityJack: {
        phase: 'firstVote',
        round: 1,
        topic: nextTopic,
        scores: initialScores,
        firstVotes: {},
        secondVotes: {},
      },

      state: {
        ...(room?.state || {}),
        text: 'マジョリティジャックを開始しました',
        selectedGameTitle: 'マジョリティジャック',
        updatedAt: Date.now(),
      },
    });
  }

  async function submitFirstVote(option) {
    if (!myPlayer || hasFirstAnswered) return;

    await updateRoomState(roomId, {
      majorityJack: {
        ...gameData,
        firstVotes: {
          ...firstVotes,
          [myPlayer.id]: option,
        },
      },

      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} が1回目回答しました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function startTalkPhase() {
    if (!isHost || !allFirstAnswered) return;

    await updateRoomState(roomId, {
      majorityJack: {
        ...gameData,
        phase: 'talk',
        talkEndAt: Date.now() + TALK_TIME * 1000,
      },

      state: {
        ...(room?.state || {}),
        text: '会話タイム開始',
        updatedAt: Date.now(),
      },
    });
  }

  async function startSecondVote() {
    if (!isHost) return;

    await updateRoomState(roomId, {
      majorityJack: {
        ...gameData,
        phase: 'secondVote',
      },

      state: {
        ...(room?.state || {}),
        text: '2回目回答開始',
        updatedAt: Date.now(),
      },
    });
  }

  async function submitSecondVote(option) {
    if (!myPlayer || hasSecondAnswered) return;

    await updateRoomState(roomId, {
      majorityJack: {
        ...gameData,
        secondVotes: {
          ...secondVotes,
          [myPlayer.id]: option,
        },
      },

      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} が2回目回答しました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function revealResult() {
    if (!isHost || !allSecondAnswered || !resultData) return;

    const nextScores = { ...scores };

    resultData.playerResults.forEach((result) => {
      nextScores[result.playerId] =
        (nextScores[result.playerId] || 0) + result.gained;
    });

    await updateRoomState(roomId, {
      majorityJack: {
        ...gameData,
        phase: 'result',
        scores: nextScores,
      },

      state: {
        ...(room?.state || {}),
        text: '結果を表示しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function nextRound() {
    if (!isHost) return;

    if (round >= TOTAL_ROUNDS) {
      await updateRoomState(roomId, {
        majorityJack: {
          ...gameData,
          phase: 'final',
        },

        state: {
          ...(room?.state || {}),
          text: '最終結果を表示しました',
          updatedAt: Date.now(),
        },
      });

      return;
    }

    const nextTopic = shuffle(majorityJackTopics)[0];

    await updateRoomState(roomId, {
      majorityJack: {
        ...gameData,
        phase: 'firstVote',
        round: round + 1,
        topic: nextTopic,
        firstVotes: {},
        secondVotes: {},
      },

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
    majorityJack: { ...gameData, phase: 'waiting' },
  });

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'final',
    onEnd: () => updateRoomState(roomId, { majorityJack: { ...gameData, phase: 'final' } }),
    onReplaySame: startGame,
    onReplaySettings: returnToSettings,
  });

  if (phase === 'waiting') {
    return (
      <div className="majority-jack-game">
        <section className="screen-card">
          <p className="eyebrow">ONLINE MAJORITY JACK</p>

          <h2>マジョリティジャック</h2>

          <div className="mj-score-row force-two-columns">
            <div className="mj-score-card">
              <span>参加人数</span>
              <strong>{players.length}</strong>
            </div>

            <div className="mj-score-card">
              <span>あなた</span>
              <strong>{myPlayer.name}</strong>
            </div>
          </div>

          <div className="ae-online-rule-box">
            <img
              src={RULE_IMAGE_PATH}
              alt="マジョリティジャック ルール"
            />
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startGame}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="mj-turn">
              ホストが開始するまで待ってください
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'firstVote') {
    return (
      <div className="majority-jack-game">
        <section className="screen-card">
          <p className="eyebrow">ROUND {round}</p>

          <h2>{topic?.question}</h2>

          <p className="mj-turn">1回目回答</p>

          <div className="mj-score-row force-two-columns">
            <div className="mj-score-card">
              <span>回答済み</span>
              <strong>
                {firstAnswerCount}/{players.length}
              </strong>
            </div>

            <div className="mj-score-card">
              <span>あなた</span>
              <strong>
                {hasFirstAnswered ? '回答済み' : '未回答'}
              </strong>
            </div>
          </div>

          {!hasFirstAnswered ? (
            <div className="mj-option-grid force-two-columns">
              {topic?.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="mj-option-card"
                  onClick={() => submitFirstVote(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : (
            <p className="mj-turn">回答を送信しました</p>
          )}

          {isHost && allFirstAnswered ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startTalkPhase}
            >
              会話タイム開始
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'talk') {
    return (
      <div className="majority-jack-game">
        <section className="screen-card">
          <p className="eyebrow">DISCUSSION</p>

          <h2>会話タイム</h2>

          <div className="mj-timer">{timeLeft}</div>

          <p className="mj-talk-text">
            本当と嘘を混ぜながら、多数派を探れ！
          </p>

          <div className="mj-option-grid force-two-columns">
            {topic?.options.map((option) => (
              <div key={option} className="mj-talk-card">
                {option}
              </div>
            ))}
          </div>

          {isHost && timeLeft <= 0 ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startSecondVote}
            >
              2回目回答へ
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'secondVote') {
    return (
      <div className="majority-jack-game">
        <section className="screen-card">
          <p className="eyebrow">ROUND {round}</p>

          <h2>{topic?.question}</h2>

          <p className="mj-turn">2回目回答</p>

          <div className="mj-score-row force-two-columns">
            <div className="mj-score-card">
              <span>回答済み</span>
              <strong>
                {secondAnswerCount}/{players.length}
              </strong>
            </div>

            <div className="mj-score-card">
              <span>あなた</span>
              <strong>
                {hasSecondAnswered ? '回答済み' : '未回答'}
              </strong>
            </div>
          </div>

          {!hasSecondAnswered ? (
            <div className="mj-option-grid force-two-columns">
              {topic?.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="mj-option-card"
                  onClick={() => submitSecondVote(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : (
            <p className="mj-turn">回答を送信しました</p>
          )}

          {isHost && allSecondAnswered ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={revealResult}
            >
              結果を表示
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    return (
      <div className="majority-jack-game">
        <section className="screen-card">
          <p className="eyebrow">RESULT</p>

          <h2>第{round}ラウンド結果</h2>

          <div className="mj-majority-box">
            <span>多数派</span>

            <strong>
              {resultData?.majorityOptions.join(' / ')}
            </strong>
          </div>

          <div className="mj-result-list">
            {resultData?.playerResults.map((result) => (
              <div
                key={result.playerId}
                className="mj-result-card"
              >
                <strong>{result.playerName}</strong>

                <span>
                  {result.before} → {result.after}
                </span>

                <span>{result.label}</span>

                <small>
                  {result.gained >= 0 ? `+${result.gained}` : result.gained}
                  点
                </small>

                <small>
                  合計：{scores[result.playerId] || 0}点
                </small>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={nextRound}
            >
              {round >= TOTAL_ROUNDS ? '最終結果へ' : '次ラウンド'}
            </button>
          ) : (
            <p className="mj-turn">
              ホストの操作を待っています
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'final') {
    const ranking = [...players]
      .map((player) => ({
        ...player,
        score: scores[player.id] || 0,
      }))
      .sort((a, b) => b.score - a.score);

    return (
      <div className="majority-jack-game">
        <section className="screen-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>

          <h2>最終順位</h2>

          <div className="mj-final-list">
            {ranking.map((player, index) => (
              <div
                key={player.id}
                className="mj-final-card"
              >
                <strong>{index + 1}位</strong>
                <span>{player.name}</span>
                <small>{player.score}点</small>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return null;
}

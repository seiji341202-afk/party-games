import { useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import {
  MATCHING_PAIRTRIS_ROUND_COUNT,
  matchingPairtrisTopics,
  getMatchingPairtrisScore,
} from './matchingPairtrisData';
import './OnlineMatchingPairtrisGame.css';

const RULE_IMAGE_PATH = '/rules/matching-pairtris-1.png';

function shuffle(array) {
  const copied = [...array];

  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }

  return copied;
}

function normalizeAnswer(answer) {
  return String(answer || '').trim().replace(/\s+/g, '').toLowerCase();
}

function pickTopics() {
  return shuffle(matchingPairtrisTopics).slice(0, MATCHING_PAIRTRIS_ROUND_COUNT);
}

function createInitialScores(players) {
  const scores = {};

  players.forEach((player) => {
    scores[player.id] = 0;
  });

  return scores;
}

function calculateRoundResult(players, answers) {
  const groups = {};

  players.forEach((player) => {
    const rawAnswer = answers[player.id] || '';
    const key = normalizeAnswer(rawAnswer) || `__empty_${player.id}`;

    if (!groups[key]) {
      groups[key] = {
        answer: rawAnswer.trim() || '未回答',
        players: [],
      };
    }

    groups[key].players.push(player);
  });

  const groupList = Object.values(groups).map((group) => {
    const matchCount = group.players.length;
    const point = getMatchingPairtrisScore(matchCount);

    return {
      ...group,
      matchCount,
      point,
    };
  });

  const playerResults = players.map((player) => {
    const group = groupList.find((item) =>
      item.players.some((groupPlayer) => groupPlayer.id === player.id),
    );

    return {
      playerId: player.id,
      name: player.name,
      answer: answers[player.id]?.trim() || '未回答',
      matchCount: group?.matchCount || 1,
      point: group?.point || -1,
    };
  });

  return {
    groups: groupList.sort((a, b) => b.matchCount - a.matchCount),
    playerResults,
  };
}

function getRanking(players, scores) {
  return [...players]
    .map((player) => ({
      ...player,
      score: scores[player.id] || 0,
    }))
    .sort((a, b) => b.score - a.score);
}

export function OnlineMatchingPairtrisGame({
  room,
  roomId,
  playerId,
}) {
  const players = room?.players || [];
  const gameData = room?.matchingPairtris || {};

  const phase = gameData.phase || 'waiting';
  const round = gameData.round || 1;
  const topics = gameData.topics || [];
  const currentTopic = gameData.currentTopic || topics[round - 1] || null;
  const answers = gameData.answers || {};
  const scores = gameData.scores || {};
  const roundResult = gameData.roundResult || null;

  const myPlayer = players.find((player) => player.id === playerId);
  const isHost = room?.hostId === playerId;

  const [myAnswer, setMyAnswer] = useState('');

  const hasAnswered = Boolean(myPlayer && answers[myPlayer.id] !== undefined);
  const answeredCount = Object.keys(answers).length;
  const allAnswered = players.length > 0 && answeredCount >= players.length;

  const ranking = useMemo(
    () => getRanking(players, scores),
    [players, scores],
  );

  async function startGame() {
    if (!isHost || players.length < 3) return;

    const selectedTopics = pickTopics();

    await updateRoomState(roomId, {
      status: 'playing',
      matchingPairtris: {
        phase: 'answering',
        round: 1,
        topics: selectedTopics,
        currentTopic: selectedTopics[0],
        answers: {},
        scores: createInitialScores(players),
        roundResult: null,
        message: '第1ラウンド開始！',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        selectedGameTitle: 'マッチングペアトリス',
        text: 'マッチングペアトリスを開始しました',
        updatedAt: Date.now(),
      },
    });

    setMyAnswer('');
  }

  async function submitAnswer() {
    if (!myPlayer || phase !== 'answering' || hasAnswered || !myAnswer) {
      return;
    }

    await updateRoomState(roomId, {
      matchingPairtris: {
        ...gameData,
        answers: {
          ...answers,
          [myPlayer.id]: myAnswer,
        },
        message: `${myPlayer.name} が回答しました`,
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} が回答しました`,
        updatedAt: Date.now(),
      },
    });

    setMyAnswer('');
  }

  async function revealResult() {
    if (!isHost || phase !== 'answering' || !allAnswered) return;

    const calculated = calculateRoundResult(players, answers);
    const nextScores = { ...scores };

    calculated.playerResults.forEach((item) => {
      nextScores[item.playerId] = (nextScores[item.playerId] || 0) + item.point;
    });

    await updateRoomState(roomId, {
      matchingPairtris: {
        ...gameData,
        phase: 'result',
        scores: nextScores,
        roundResult: calculated,
        message: '結果を公開しました',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: '結果を公開しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function nextRound() {
    if (!isHost) return;

    if (round >= MATCHING_PAIRTRIS_ROUND_COUNT) {
      await updateRoomState(roomId, {
        matchingPairtris: {
          ...gameData,
          phase: 'final',
          message: '最終結果を表示しました',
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

    const nextRoundNumber = round + 1;
    const nextTopic = topics[nextRoundNumber - 1] || shuffle(matchingPairtrisTopics)[0];

    await updateRoomState(roomId, {
      matchingPairtris: {
        ...gameData,
        phase: 'answering',
        round: nextRoundNumber,
        currentTopic: nextTopic,
        answers: {},
        roundResult: null,
        message: `第${nextRoundNumber}ラウンド開始！`,
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: `第${nextRoundNumber}ラウンドを開始しました`,
        updatedAt: Date.now(),
      },
    });

    setMyAnswer('');
  }

  async function restartGame() {
    if (!isHost) return;

    await updateRoomState(roomId, {
      status: 'game-selected',
      matchingPairtris: {
        phase: 'waiting',
        round: 1,
        topics: [],
        currentTopic: '',
        answers: {},
        scores: {},
        roundResult: null,
        message: 'ゲーム開始を待っています',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: 'マッチングペアトリスの設定画面に戻りました',
        updatedAt: Date.now(),
      },
    });
  }

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'final',
    onEnd: () => updateRoomState(roomId, { matchingPairtris: { ...gameData, phase: 'final' } }),
    onReplaySame: startGame,
    onReplaySettings: restartGame,
  });

  if (!myPlayer) {
    return null;
  }

  if (phase === 'waiting') {
    return (
      <div className="online-pairtris-game">
        <section className="screen-card online-pairtris-card">
          <p className="eyebrow">MATCHING PAIRTRIS</p>
          <h2>マッチングペアトリス</h2>

          <p className="online-pairtris-lead">
            みんなと被りすぎず、孤立もしない。ちょうどいい一致を狙うゲームです。
          </p>

          <div className="online-pairtris-status-grid">
            <div>
              <span>参加人数</span>
              <strong>{players.length}人</strong>
            </div>

            <div>
              <span>ラウンド</span>
              <strong>{MATCHING_PAIRTRIS_ROUND_COUNT}回</strong>
            </div>
          </div>

          <div className="ae-online-rule-box">
            <img
              src={RULE_IMAGE_PATH}
              alt="マッチングペアトリス ルール"
            />
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startGame}
              disabled={players.length < 3}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="online-pairtris-message">
              ホストの開始を待っています。
            </p>
          )}

          {players.length < 3 ? (
            <p className="online-pairtris-message">
              3人以上で開始できます。
            </p>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'answering') {
    return (
      <div className="online-pairtris-game">
        <section className="screen-card online-pairtris-card">
          <p className="eyebrow">ROUND {round}</p>
          <h2>{hasAnswered ? '回答済み' : '回答選択'}</h2>

          <div className="online-pairtris-topic-box">
            <span>お題</span>
            <strong>{currentTopic?.question}</strong>
          </div>

          <div className="online-pairtris-status-grid">
            <div>
              <span>回答済み</span>
              <strong>
                {answeredCount} / {players.length}
              </strong>
            </div>

            <div>
              <span>あなた</span>
              <strong>{myPlayer.name}</strong>
            </div>
          </div>

          {!hasAnswered ? (
            <>
              <div className="online-pairtris-option-grid">
                {currentTopic?.options?.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={[
                      'online-pairtris-option-card',
                      myAnswer === option ? 'selected' : '',
                    ].join(' ')}
                    onClick={() => setMyAnswer(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="primary-btn large-btn"
                onClick={submitAnswer}
                disabled={!myAnswer}
              >
                この回答で送信
              </button>
            </>
          ) : (
            <p className="online-pairtris-message">
              回答を送信しました。他の人を待っています。
            </p>
          )}

          {isHost && allAnswered ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={revealResult}
            >
              結果を公開
            </button>
          ) : null}

          {isHost && !allAnswered ? (
            <p className="online-pairtris-message">
              全員の回答が揃うと結果を公開できます。
            </p>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    return (
      <div className="online-pairtris-game">
        <section className="screen-card online-pairtris-card">
          <p className="eyebrow">ROUND RESULT</p>
          <h2>第{round}ラウンド結果</h2>

          <div className="online-pairtris-topic-box">
            <span>お題</span>
            <strong>{currentTopic?.question}</strong>
          </div>

          <div className="online-pairtris-group-list">
            {roundResult?.groups?.map((group) => (
              <div key={group.answer} className="online-pairtris-group-card">
                <div>
                  <strong>{group.answer}</strong>
                  <span>{group.matchCount}人一致</span>
                </div>

                <em>
                  {group.point > 0 ? '+' : ''}
                  {group.point}点
                </em>

                <small>
                  {group.players.map((player) => player.name).join('・')}
                </small>
              </div>
            ))}
          </div>

          <div className="online-pairtris-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="online-pairtris-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={nextRound}
            >
              {round >= MATCHING_PAIRTRIS_ROUND_COUNT
                ? '最終結果へ'
                : '次のラウンド'}
            </button>
          ) : (
            <p className="online-pairtris-message">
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
      <div className="online-pairtris-game">
        <section className="screen-card online-pairtris-card online-pairtris-final-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="online-pairtris-winner-box">
            <span>優勝</span>
            <strong>{winners.map((player) => player.name).join('、')}</strong>
            <p>{topScore}点</p>
          </div>

          <div className="online-pairtris-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="online-pairtris-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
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
            <p className="online-pairtris-message">
              ホストの操作を待っています。
            </p>
          )}
        </section>
      </div>
    );
  }

  return null;
}

export default OnlineMatchingPairtrisGame;

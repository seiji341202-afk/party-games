import { useEffect, useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import {
  SHITTAKA_KING_PRESENTATION_SECONDS,
  SHITTAKA_KING_QUESTION_TIMINGS,
  shittakaKingFollowUpQuestions,
  shittakaKingTopics,
} from './shittakaKingData';
import './OnlineShittakaKingGame.css';

const RULE_IMAGE_PATH = '/rules/shittaka-king-1.png';

function shuffleArray(array) {
  return [...array].sort(() => Math.random() - 0.5);
}

function formatStatus(status) {
  return status === 'know' ? '知ってる' : '知らない';
}

function getPresenterScore(actualStatus, groupJudgement) {
  if (groupJudgement === 'tie') return 0;
  if (actualStatus === 'know' && groupJudgement === 'know') return 1;
  if (actualStatus === 'know' && groupJudgement === 'unknown') return 3;
  if (actualStatus === 'unknown' && groupJudgement === 'know') return 2;
  return 0;
}

function getResultLabel(actualStatus, groupJudgement) {
  if (groupJudgement === 'tie') return '同数のため失敗扱い';
  if (actualStatus === 'know' && groupJudgement === 'know') return '普通に伝わった！';
  if (actualStatus === 'know' && groupJudgement === 'unknown') return '知ってるのに疑わせた！';
  if (actualStatus === 'unknown' && groupJudgement === 'know') return '知ったか成功！';
  return '知ったか失敗！';
}

function createInitialGame(players) {
  const topicDeck = shuffleArray(shittakaKingTopics);
  const questionDeck = shuffleArray(shittakaKingFollowUpQuestions);

  return {
    phase: 'presenter',
    round: 0,
    topicDeck,
    currentTopic: topicDeck[0],
    presenterId: players[0]?.id || '',
    actualStatus: '',
    startedAt: null,
    followUpQuestions: questionDeck.slice(0, 4),
    votes: {},
    scores: players.map((player) => ({
      id: player.id,
      name: player.name,
      score: 0,
    })),
    result: null,
  };
}

export function OnlineShittakaKingGame({ roomId, room, playerId }) {
  const [now, setNow] = useState(Date.now());
  const game = room?.shittakaKing || null;
  const players = room?.players || [];
  const me = players.find((player) => player.id === playerId);
  const isHost = room?.hostId === playerId;

  const presenter = players.find((player) => player.id === game?.presenterId);
  const presenterIndex = players.findIndex((player) => player.id === game?.presenterId);
  const isPresenter = game?.presenterId === playerId;
  const listeners = players.filter((player) => player.id !== game?.presenterId);

  const elapsedSeconds = game?.startedAt
    ? Math.floor((now - game.startedAt) / 1000)
    : 0;

  const timeLeft = Math.max(
    0,
    SHITTAKA_KING_PRESENTATION_SECONDS - elapsedSeconds
  );

  const currentFollowUp = useMemo(() => {
    if (!game?.startedAt) return '';

    let activeQuestion = '';

    SHITTAKA_KING_QUESTION_TIMINGS.forEach((timing, index) => {
      if (elapsedSeconds >= timing) {
        activeQuestion = game.followUpQuestions?.[index] || '';
      }
    });

    return activeQuestion;
  }, [elapsedSeconds, game]);

  useEffect(() => {
    if (game?.phase !== 'presentation') return undefined;

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 500);

    return () => window.clearInterval(timer);
  }, [game?.phase]);

  useEffect(() => {
    if (!isHost || game?.phase !== 'presentation') return;

    if (timeLeft <= 0) {
      updateRoomState(roomId, {
        shittakaKing: {
          ...game,
          phase: 'voting',
        },
      });
    }
  }, [timeLeft, isHost, game, roomId]);

  async function updateGame(nextGame) {
    await updateRoomState(roomId, {
      shittakaKing: nextGame,
    });
  }

  async function handleStartGame() {
    if (players.length < 3) return;
    await updateGame(createInitialGame(players.slice(0, 8)));
  }

  async function handleSelectActualStatus(status) {
    if (!isPresenter || !game) return;

    await updateGame({
      ...game,
      actualStatus: status,
      phase: 'ready',
    });
  }

  async function handleStartPresentation() {
    if (!isHost || !game) return;

    await updateGame({
      ...game,
      phase: 'presentation',
      startedAt: Date.now(),
    });
  }

  async function handleFinishPresentation() {
    if (!isHost || !game) return;

    await updateGame({
      ...game,
      phase: 'voting',
    });
  }

  async function handleVote(vote) {
    if (!game || isPresenter) return;

    await updateGame({
      ...game,
      votes: {
        ...(game.votes || {}),
        [playerId]: vote,
      },
    });
  }

  async function handleShowResult() {
    if (!isHost || !game) return;

    const voteList = listeners.map((player) => ({
      playerId: player.id,
      playerName: player.name,
      vote: game.votes?.[player.id] || '',
      isCorrect: game.votes?.[player.id] === game.actualStatus,
    }));

    const knowVotes = voteList.filter((vote) => vote.vote === 'know').length;
    const unknownVotes = voteList.filter((vote) => vote.vote === 'unknown').length;

    let groupJudgement = 'tie';

    if (knowVotes > unknownVotes) groupJudgement = 'know';
    if (unknownVotes > knowVotes) groupJudgement = 'unknown';

    const presenterPoint = getPresenterScore(game.actualStatus, groupJudgement);

    const nextScores = game.scores.map((scorePlayer) => {
      if (scorePlayer.id === game.presenterId) {
        return {
          ...scorePlayer,
          score: scorePlayer.score + presenterPoint,
        };
      }

      const playerVote = voteList.find((vote) => vote.playerId === scorePlayer.id);

      if (playerVote?.isCorrect) {
        return {
          ...scorePlayer,
          score: scorePlayer.score + 1,
        };
      }

      return scorePlayer;
    });

    await updateGame({
      ...game,
      phase: 'result',
      scores: nextScores,
      result: {
        presenterName: presenter?.name || 'プレゼン者',
        topic: game.currentTopic,
        actualStatus: game.actualStatus,
        groupJudgement,
        knowVotes,
        unknownVotes,
        presenterPoint,
        resultLabel: getResultLabel(game.actualStatus, groupJudgement),
        votes: voteList,
      },
    });
  }

  async function handleNextRound() {
    if (!isHost || !game) return;

    const nextRound = game.round + 1;

    if (nextRound >= players.length) {
      await updateGame({
        ...game,
        phase: 'final',
      });
      return;
    }

    const nextTopicDeck =
      game.topicDeck?.length > nextRound
        ? game.topicDeck
        : shuffleArray(shittakaKingTopics);

    const questionDeck = shuffleArray(shittakaKingFollowUpQuestions);

    await updateGame({
      ...game,
      phase: 'presenter',
      round: nextRound,
      currentTopic: nextTopicDeck[nextRound],
      presenterId: players[nextRound].id,
      actualStatus: '',
      startedAt: null,
      followUpQuestions: questionDeck.slice(0, 4),
      votes: {},
      result: null,
    });
  }

  async function handleResetGame() {
    await updateGame(null);
  }

  useGameSession({
    isSetup: !game,
    isResult: game?.phase === 'final',
    onEnd: () => updateGame({ ...game, phase: 'final' }),
    onReplaySame: handleStartGame,
    onReplaySettings: handleResetGame,
  });

  if (!game) {
    return (
      <div className="online-shittaka-game">
        <section className="online-shittaka-card">
          <p className="online-shittaka-eyebrow">SHITTAKA KING</p>
          <h2>知ったか王</h2>
          <p>
            お題を知っているのか、知らないのに話しているのかを見抜くゲームです。
          </p>
          <div className="online-shittaka-rule-box">
            <span>ルール確認</span>
            <img
              src={RULE_IMAGE_PATH}
              alt="知ったか王 ルール"
            />
          </div>

          <div className="online-shittaka-player-list">
            {players.map((player) => (
              <div key={player.id} className="online-shittaka-player">
                <span>{player.name}</span>
                <small>{player.isHost ? 'ホスト' : 'ゲスト'}</small>
              </div>
            ))}
          </div>

          {players.length < 3 ? (
            <p className="online-shittaka-message">
              3人以上で遊べます。あと{3 - players.length}人必要です。
            </p>
          ) : null}

          {isHost ? (
            <button
              type="button"
              className="online-shittaka-primary-btn"
              onClick={handleStartGame}
              disabled={players.length < 3}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="online-shittaka-message">
              ホストがゲームを開始するまで待ってください。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (game.phase === 'presenter') {
    return (
      <div className="online-shittaka-game">
        <section className="online-shittaka-card">
          <p className="online-shittaka-eyebrow">
            ROUND {game.round + 1} / {players.length}
          </p>
          <h2>次のプレゼン者</h2>

          <div className="online-shittaka-presenter">{presenter?.name}</div>

          <div className="online-shittaka-topic-box">
            <span>お題</span>
            <strong>{game.currentTopic}</strong>
          </div>

          {isPresenter ? (
            <>
              <p>あなたはこのお題を知っていますか？</p>

              <div className="online-shittaka-two-buttons">
                <button
                  type="button"
                  className="online-shittaka-primary-btn"
                  onClick={() => handleSelectActualStatus('know')}
                >
                  知ってる
                </button>

                <button
                  type="button"
                  className="online-shittaka-secondary-btn"
                  onClick={() => handleSelectActualStatus('unknown')}
                >
                  知らない
                </button>
              </div>
            </>
          ) : (
            <p className="online-shittaka-message">
              プレゼン者が「知ってる / 知らない」を選ぶまで待ってください。
              トランプの裏面を見るみたいに、この選択は結果まで非公開です。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (game.phase === 'ready') {
    return (
      <div className="online-shittaka-game">
        <section className="online-shittaka-card">
          <p className="online-shittaka-eyebrow">READY</p>
          <h2>プレゼン準備完了</h2>

          <div className="online-shittaka-topic-box">
            <span>お題</span>
            <strong>{game.currentTopic}</strong>
          </div>

          <p>
            {presenter?.name}さんが90秒間プレゼンします。
            途中で追加質問が表示されます。
          </p>

          {isHost ? (
            <button
              type="button"
              className="online-shittaka-primary-btn"
              onClick={handleStartPresentation}
            >
              プレゼン開始
            </button>
          ) : (
            <p className="online-shittaka-message">
              ホストが開始するまで待ってください。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (game.phase === 'presentation') {
    return (
      <div className="online-shittaka-game">
        <section className="online-shittaka-card presentation">
          <p className="online-shittaka-eyebrow">NOW PRESENTING</p>

          <div className="online-shittaka-topic-box">
            <span>お題</span>
            <strong>{game.currentTopic}</strong>
          </div>

          <div className="online-shittaka-timer">{timeLeft}</div>
          <p className="online-shittaka-timer-label">秒</p>

          <div className={`online-shittaka-question-box ${currentFollowUp ? 'active' : ''}`}>
            <span>追加質問</span>
            <strong>{currentFollowUp || '追加質問は途中で表示されます'}</strong>
          </div>

          {isHost ? (
            <button
              type="button"
              className="online-shittaka-secondary-btn"
              onClick={handleFinishPresentation}
            >
              プレゼンを終了する
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (game.phase === 'voting') {
    const myVote = game.votes?.[playerId];
    const voteCount = Object.keys(game.votes || {}).length;
    const allVoted = voteCount >= listeners.length;

    return (
      <div className="online-shittaka-game">
        <section className="online-shittaka-card">
          <p className="online-shittaka-eyebrow">VOTE TIME</p>
          <h2>投票</h2>

          <div className="online-shittaka-topic-box small">
            <span>お題</span>
            <strong>{game.currentTopic}</strong>
          </div>

          {isPresenter ? (
            <p className="online-shittaka-message">
              聞き手の投票を待っています。
            </p>
          ) : myVote ? (
            <p className="online-shittaka-message">
              投票済み：{formatStatus(myVote)}
            </p>
          ) : (
            <>
              <p>
                {presenter?.name}さんは、このお題を本当に知っていたと思いますか？
              </p>

              <div className="online-shittaka-two-buttons">
                <button
                  type="button"
                  className="online-shittaka-primary-btn"
                  onClick={() => handleVote('know')}
                >
                  知ってる
                </button>

                <button
                  type="button"
                  className="online-shittaka-secondary-btn"
                  onClick={() => handleVote('unknown')}
                >
                  知らない
                </button>
              </div>
            </>
          )}

          <div className="online-shittaka-state-box">
            <span>投票状況</span>
            <strong>
              {voteCount} / {listeners.length}
            </strong>
          </div>

          {isHost && allVoted ? (
            <button
              type="button"
              className="online-shittaka-primary-btn"
              onClick={handleShowResult}
            >
              結果発表へ
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (game.phase === 'result') {
    return (
      <div className="online-shittaka-game">
        <section className="online-shittaka-card">
          <p className="online-shittaka-eyebrow">RESULT</p>
          <h2>{game.result?.resultLabel}</h2>

          <div className="online-shittaka-result-grid">
            <div>
              <span>プレゼン者の選択</span>
              <strong>{formatStatus(game.result?.actualStatus)}</strong>
            </div>
            <div>
              <span>全体判定</span>
              <strong>
                {game.result?.groupJudgement === 'tie'
                  ? '同数'
                  : formatStatus(game.result?.groupJudgement)}
              </strong>
            </div>
            <div>
              <span>知ってる票</span>
              <strong>{game.result?.knowVotes}票</strong>
            </div>
            <div>
              <span>知らない票</span>
              <strong>{game.result?.unknownVotes}票</strong>
            </div>
          </div>

          <div className="online-shittaka-presenter-point">
            {game.result?.presenterName}さん +{game.result?.presenterPoint}点
          </div>

          <div className="online-shittaka-vote-list">
            {(game.result?.votes || []).map((vote) => (
              <div key={vote.playerId} className="online-shittaka-vote-row">
                <span>{vote.playerName}</span>
                <small>
                  {formatStatus(vote.vote)} → {vote.isCorrect ? '正解 +1点' : '不正解 0点'}
                </small>
              </div>
            ))}
          </div>

          <div className="online-shittaka-score-list">
            {(game.scores || []).map((scorePlayer) => (
              <div key={scorePlayer.id} className="online-shittaka-score-row">
                <span>{scorePlayer.name}</span>
                <strong>{scorePlayer.score}点</strong>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="online-shittaka-primary-btn"
              onClick={handleNextRound}
            >
              {game.round + 1 >= players.length ? '最終結果へ' : '次のラウンドへ'}
            </button>
          ) : (
            <p className="online-shittaka-message">
              ホストが次へ進めるまで待ってください。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (game.phase === 'final') {
    const sortedScores = [...(game.scores || [])].sort((a, b) => b.score - a.score);
    const topScore = sortedScores[0]?.score ?? 0;
    const winners = sortedScores.filter((player) => player.score === topScore);

    return (
      <div className="online-shittaka-game">
        <section className="online-shittaka-card game-result-screen">
          <p className="online-shittaka-eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="online-shittaka-winner-box">
            <span>勝者</span>
            <strong>{winners.map((player) => player.name).join('・')}</strong>
          </div>

          <div className="online-shittaka-score-list">
            {sortedScores.map((scorePlayer, index) => (
              <div key={scorePlayer.id} className="online-shittaka-score-row">
                <span>
                  {index + 1}位　{scorePlayer.name}
                </span>
                <strong>{scorePlayer.score}点</strong>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="online-shittaka-primary-btn"
              onClick={handleResetGame}
            >
              もう一度遊ぶ
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  return null;
}

export default OnlineShittakaKingGame;

import { useMemo, useState } from 'react';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import {
  SHITTAKA_KING_PRESENTATION_SECONDS,
  SHITTAKA_KING_QUESTION_TIMINGS,
  shittakaKingFollowUpQuestions,
  shittakaKingTopics,
} from './shittakaKingData';
import './ShittakaKingGame.css';

function shuffleArray(array) {
  return [...array].sort(() => Math.random() - 0.5);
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

function formatStatus(status) {
  return status === 'know' ? '知ってる' : '知らない';
}

function createDefaultNames() {
  return ['プレイヤー1', 'プレイヤー2', 'プレイヤー3'];
}

export function ShittakaKingGame({ players = [] }) {
  const incomingNames = useMemo(() => {
    const names =
      players.length > 0
        ? players.map((player, index) => player?.name?.trim() || `プレイヤー${index + 1}`)
        : createDefaultNames();

    return names.slice(0, 8);
  }, [players]);

  const [screen, setScreen] = useState('setup');
  const [setupPlayerNames, setSetupPlayerNames] = useState(() =>
    incomingNames.length >= 3 ? incomingNames : createDefaultNames()
  );
  const [setupError, setSetupError] = useState('');

  const [gamePlayers, setGamePlayers] = useState([]);
  const [scores, setScores] = useState([]);
  const [presenterIndex, setPresenterIndex] = useState(0);
  const [topicDeck, setTopicDeck] = useState([]);
  const [currentTopic, setCurrentTopic] = useState('');
  const [actualStatus, setActualStatus] = useState('');
  const [timeLeft, setTimeLeft] = useState(SHITTAKA_KING_PRESENTATION_SECONDS);
  const [timerId, setTimerId] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [shownQuestionTimes, setShownQuestionTimes] = useState([]);
  const [votes, setVotes] = useState([]);
  const [voterIndex, setVoterIndex] = useState(0);
  const [roundResult, setRoundResult] = useState(null);

  const presenter = gamePlayers[presenterIndex];
  const listeners = useMemo(
    () => gamePlayers.filter((_, index) => index !== presenterIndex),
    [gamePlayers, presenterIndex]
  );
  const currentVoter = listeners[voterIndex];

  function clearPresentationTimer() {
    if (timerId) {
      window.clearInterval(timerId);
      setTimerId(null);
    }
  }

  function startGame() {
    const names = setupPlayerNames
      .map((name, index) => name.trim() || `プレイヤー${index + 1}`)
      .slice(0, 8);

    if (names.length < 3 || names.length > 8) {
      setSetupError('知ったか王は3〜8人で遊べます。');
      return;
    }

    const nextPlayers = names.map((name, index) => ({
      id: index + 1,
      name,
    }));

    const nextScores = nextPlayers.map((player) => ({
      id: player.id,
      name: player.name,
      score: 0,
    }));

    const nextDeck = shuffleArray(shittakaKingTopics);

    clearPresentationTimer();
    setGamePlayers(nextPlayers);
    setScores(nextScores);
    setPresenterIndex(0);
    setTopicDeck(nextDeck.slice(1));
    setCurrentTopic(nextDeck[0]);
    setActualStatus('');
    setTimeLeft(SHITTAKA_KING_PRESENTATION_SECONDS);
    setCurrentQuestion('');
    setShownQuestionTimes([]);
    setVotes([]);
    setVoterIndex(0);
    setRoundResult(null);
    setSetupError('');
    setScreen('presenter');
  }

  function resetGame() {
    clearPresentationTimer();
    setScreen('setup');
    setSetupError('');
    setGamePlayers([]);
    setScores([]);
    setPresenterIndex(0);
    setTopicDeck([]);
    setCurrentTopic('');
    setActualStatus('');
    setTimeLeft(SHITTAKA_KING_PRESENTATION_SECONDS);
    setCurrentQuestion('');
    setShownQuestionTimes([]);
    setVotes([]);
    setVoterIndex(0);
    setRoundResult(null);
  }

  useGameSession({
    isSetup: screen === 'setup',
    isResult: screen === 'final',
    onEnd: () => setScreen('final'),
    onReplaySame: startGame,
    onReplaySettings: resetGame,
  });

  function handleSelectActualStatus(status) {
    setActualStatus(status);
    setScreen('ready');
  }

  function startPresentation() {
    clearPresentationTimer();

    setTimeLeft(SHITTAKA_KING_PRESENTATION_SECONDS);
    setCurrentQuestion('');
    setShownQuestionTimes([]);
    setScreen('presentation');

    const shownTimes = new Set();

    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = prev - 1;
        const elapsed = SHITTAKA_KING_PRESENTATION_SECONDS - next;

        if (
          SHITTAKA_KING_QUESTION_TIMINGS.includes(elapsed) &&
          !shownTimes.has(elapsed)
        ) {
          shownTimes.add(elapsed);
          setShownQuestionTimes((times) => [...times, elapsed]);

          const question =
            shittakaKingFollowUpQuestions[
              Math.floor(Math.random() * shittakaKingFollowUpQuestions.length)
            ];

          setCurrentQuestion(question);
        }

        if (next <= 0) {
          window.clearInterval(id);
          setTimerId(null);
          setScreen('voteIntro');
          return 0;
        }

        return next;
      });
    }, 1000);

    setTimerId(id);
  }

  function finishPresentationNow() {
    clearPresentationTimer();
    setTimeLeft(0);
    setScreen('voteIntro');
  }

  function startVoting() {
    setVotes([]);
    setVoterIndex(0);
    setScreen('vote');
  }

  function submitVote(vote) {
    if (!currentVoter || !presenter) return;

    const nextVotes = [
      ...votes,
      {
        playerId: currentVoter.id,
        playerName: currentVoter.name,
        vote,
        isCorrect: vote === actualStatus,
      },
    ];

    setVotes(nextVotes);

    if (voterIndex + 1 < listeners.length) {
      setVoterIndex((prev) => prev + 1);
      return;
    }

    const knowVotes = nextVotes.filter((item) => item.vote === 'know').length;
    const unknownVotes = nextVotes.filter((item) => item.vote === 'unknown').length;

    let groupJudgement = 'tie';

    if (knowVotes > unknownVotes) {
      groupJudgement = 'know';
    } else if (unknownVotes > knowVotes) {
      groupJudgement = 'unknown';
    }

    const presenterPoint = getPresenterScore(actualStatus, groupJudgement);

    const nextScores = scores.map((scorePlayer) => {
      if (scorePlayer.id === presenter.id) {
        return {
          ...scorePlayer,
          score: scorePlayer.score + presenterPoint,
        };
      }

      const playerVote = nextVotes.find((item) => item.playerId === scorePlayer.id);

      if (playerVote?.isCorrect) {
        return {
          ...scorePlayer,
          score: scorePlayer.score + 1,
        };
      }

      return scorePlayer;
    });

    setScores(nextScores);
    setRoundResult({
      presenterName: presenter.name,
      topic: currentTopic,
      actualStatus,
      groupJudgement,
      knowVotes,
      unknownVotes,
      presenterPoint,
      resultLabel: getResultLabel(actualStatus, groupJudgement),
      votes: nextVotes,
      scores: nextScores,
    });
    setScreen('result');
  }

  function goNextRound() {
    const nextPresenterIndex = presenterIndex + 1;

    setCurrentQuestion('');
    setActualStatus('');
    setVotes([]);
    setVoterIndex(0);
    setRoundResult(null);
    setTimeLeft(SHITTAKA_KING_PRESENTATION_SECONDS);
    setShownQuestionTimes([]);

    if (nextPresenterIndex >= gamePlayers.length) {
      setScreen('final');
      return;
    }

    const nextDeck = topicDeck.length > 0 ? topicDeck : shuffleArray(shittakaKingTopics);

    setPresenterIndex(nextPresenterIndex);
    setCurrentTopic(nextDeck[0]);
    setTopicDeck(nextDeck.slice(1));
    setScreen('presenter');
  }

  if (screen === 'setup') {
    return (
      <GameSetup
        title="知ったか王"
        eyebrow="SHITTAKA KING"
        description="プレゼン者が本当に知っているのか、知らないのに話しているのかを見抜くゲームです。"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={3}
        maxPlayers={8}
        errorMessage={setupError}
        onStart={startGame}
        startLabel="ゲーム開始"
      />
    );
  }

  if (!presenter) {
    return (
      <div className="shittaka-game">
        <section className="shittaka-card">
          <p className="shittaka-eyebrow">ERROR</p>
          <h2>プレイヤー情報がありません</h2>
          <button type="button" className="shittaka-primary-btn" onClick={resetGame}>
            設定へ戻る
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'presenter') {
    return (
      <div className="shittaka-game">
        <section className="shittaka-card">
          <p className="shittaka-eyebrow">
            ROUND {presenterIndex + 1} / {gamePlayers.length}
          </p>
          <h2>次のプレゼン者</h2>

          <div className="shittaka-presenter-name">{presenter.name}</div>

          <div className="shittaka-topic-box">
            <span>お題</span>
            <strong>{currentTopic}</strong>
          </div>

          <p className="shittaka-note">
            次の画面はプレゼン者だけが操作してください。
          </p>

          <div className="button-row">
            <button
              type="button"
              className="shittaka-primary-btn"
              onClick={() => setScreen('secretSelect')}
            >
              知ってる / 知らない を選ぶ
            </button>

            <button type="button" className="shittaka-secondary-btn" onClick={resetGame}>
              設定へ戻る
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (screen === 'secretSelect') {
    return (
      <div className="shittaka-game">
        <section className="shittaka-card secret">
          <p className="shittaka-eyebrow">SECRET SELECT</p>
          <h2>{presenter.name}さんだけ見てください</h2>

          <div className="shittaka-topic-box">
            <span>お題</span>
            <strong>{currentTopic}</strong>
          </div>

          <p>あなたはこのお題を知っていますか？</p>

          <div className="shittaka-two-buttons">
            <button
              type="button"
              className="shittaka-primary-btn"
              onClick={() => handleSelectActualStatus('know')}
            >
              知ってる
            </button>

            <button
              type="button"
              className="shittaka-secondary-btn"
              onClick={() => handleSelectActualStatus('unknown')}
            >
              知らない
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (screen === 'ready') {
    return (
      <div className="shittaka-game">
        <section className="shittaka-card">
          <p className="shittaka-eyebrow">PRESENTATION READY</p>
          <h2>スマホを全員が見える位置へ</h2>

          <div className="shittaka-topic-box">
            <span>お題</span>
            <strong>{currentTopic}</strong>
          </div>

          <p>90秒間プレゼンします。途中で追加質問が出ます。</p>

          <button
            type="button"
            className="shittaka-primary-btn"
            onClick={startPresentation}
          >
            プレゼン開始
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'presentation') {
    return (
      <div className="shittaka-game">
        <section className="shittaka-card presentation">
          <p className="shittaka-eyebrow">NOW PRESENTING</p>

          <div className="shittaka-topic-box">
            <span>お題</span>
            <strong>{currentTopic}</strong>
          </div>

          <div className="shittaka-timer">{timeLeft}</div>
          <p className="shittaka-timer-label">秒</p>

          <div className={`shittaka-question-box ${currentQuestion ? 'active' : ''}`}>
            <span>追加質問</span>
            <strong>{currentQuestion || '追加質問は途中で表示されます'}</strong>
          </div>

          <button
            type="button"
            className="shittaka-secondary-btn"
            onClick={finishPresentationNow}
          >
            プレゼンを終了する
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'voteIntro') {
    return (
      <div className="shittaka-game">
        <section className="shittaka-card">
          <p className="shittaka-eyebrow">VOTE TIME</p>
          <h2>プレゼン終了！</h2>
          <p>
            聞き手は1人ずつ端末を回して、プレゼン者が本当に知っていたかを投票します。
          </p>

          <button type="button" className="shittaka-primary-btn" onClick={startVoting}>
            投票開始
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'vote') {
    return (
      <div className="shittaka-game">
        <section className="shittaka-card vote">
          <p className="shittaka-eyebrow">
            VOTE {voterIndex + 1} / {listeners.length}
          </p>

          <h2>{currentVoter?.name}さんの投票です</h2>

          <p>{presenter.name}さんは、このお題を本当に知っていたと思いますか？</p>

          <div className="shittaka-topic-box small">
            <span>お題</span>
            <strong>{currentTopic}</strong>
          </div>

          <div className="shittaka-two-buttons">
            <button
              type="button"
              className="shittaka-primary-btn"
              onClick={() => submitVote('know')}
            >
              知ってる
            </button>

            <button
              type="button"
              className="shittaka-secondary-btn"
              onClick={() => submitVote('unknown')}
            >
              知らない
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (screen === 'result' && roundResult) {
    return (
      <div className="shittaka-game">
        <section className="shittaka-card result">
          <p className="shittaka-eyebrow">RESULT</p>
          <h2>{roundResult.resultLabel}</h2>

          <div className="shittaka-result-grid">
            <div>
              <span>プレゼン者の選択</span>
              <strong>{formatStatus(roundResult.actualStatus)}</strong>
            </div>

            <div>
              <span>全体判定</span>
              <strong>
                {roundResult.groupJudgement === 'tie'
                  ? '同数'
                  : formatStatus(roundResult.groupJudgement)}
              </strong>
            </div>

            <div>
              <span>知ってる票</span>
              <strong>{roundResult.knowVotes}票</strong>
            </div>

            <div>
              <span>知らない票</span>
              <strong>{roundResult.unknownVotes}票</strong>
            </div>
          </div>

          <div className="shittaka-presenter-point">
            {roundResult.presenterName}さん +{roundResult.presenterPoint}点
          </div>

          <div className="shittaka-vote-list">
            {roundResult.votes.map((vote) => (
              <div key={vote.playerId} className="shittaka-vote-row">
                <span>{vote.playerName}</span>
                <small>
                  {formatStatus(vote.vote)} → {vote.isCorrect ? '正解 +1点' : '不正解 0点'}
                </small>
              </div>
            ))}
          </div>

          <div className="shittaka-score-list">
            {roundResult.scores.map((player) => (
              <div key={player.id} className="shittaka-score-row">
                <span>{player.name}</span>
                <strong>{player.score}点</strong>
              </div>
            ))}
          </div>

          <button type="button" className="shittaka-primary-btn" onClick={goNextRound}>
            {presenterIndex + 1 >= gamePlayers.length ? '最終結果へ' : '次のラウンドへ'}
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'final') {
    const sortedScores = [...scores].sort((a, b) => b.score - a.score);
    const topScore = sortedScores[0]?.score ?? 0;
    const winners = sortedScores.filter((player) => player.score === topScore);

    return (
      <div className="shittaka-game">
        <section className="shittaka-card final game-result-screen">
          <p className="shittaka-eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="shittaka-winner-box">
            <span>勝者</span>
            <strong>{winners.map((player) => player.name).join('・')}</strong>
          </div>

          <div className="shittaka-score-list">
            {sortedScores.map((player, index) => (
              <div key={player.id} className="shittaka-score-row">
                <span>
                  {index + 1}位　{player.name}
                </span>
                <strong>{player.score}点</strong>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button type="button" className="shittaka-primary-btn" onClick={resetGame}>
              もう一度遊ぶ
            </button>
          </div>
        </section>
      </div>
    );
  }

  return null;
}

export default ShittakaKingGame;

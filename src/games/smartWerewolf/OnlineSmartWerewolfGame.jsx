import { useEffect, useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import {
  getRandomSmartWerewolfQuestion,
  smartWerewolfQuestionSetsWithMix,
} from './smartWerewolfQuestions';
import './SmartWerewolfGame.css';

const RULE_IMAGE_PATH = '/rules/smart-werewolf-1.png';
const ANSWER_TIME = 20;
const DISCUSSION_TIME = 180;

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function getMyPlayer(room, playerId) {
  return (room?.players || []).find((player) => player.id === playerId) || null;
}

function getAnswerSideLabel(side) {
  return side === 'correct' ? '正解派' : '不正解派';
}

function normalizeAnswerText(text = '') {
  return String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ん]/g, (char) =>
      String.fromCharCode(char.charCodeAt(0) + 0x60)
    )
    .replace(/[・･\s　。、，,.!?！？ー\-‐-–—―~〜]/g, '')
    .trim();
}

function getCorrectAnswerTexts(question) {
  if (!question) return [];

  if (Array.isArray(question.answerTexts) && question.answerTexts.length > 0) {
    return question.answerTexts;
  }

  if (Array.isArray(question.answers) && question.answers.length > 0) {
    return question.answers;
  }

  if (question.answerText) {
    return [question.answerText];
  }

  if (
    Array.isArray(question.choices) &&
    Number.isInteger(question.answerIndex)
  ) {
    return [question.choices[question.answerIndex]];
  }

  return [];
}

function getCorrectAnswerLabel(question) {
  return getCorrectAnswerTexts(question)[0] || '不明';
}

function isCorrectInputAnswer(inputText, question) {
  const normalizedInput = normalizeAnswerText(inputText);

  if (!normalizedInput) return false;

  return getCorrectAnswerTexts(question).some(
    (answer) => normalizeAnswerText(answer) === normalizedInput
  );
}

function getNoMinorityReason(correctCount, incorrectCount) {
  if (correctCount === incorrectCount) return '同数派でした。';
  if (correctCount === 0 || incorrectCount === 0) return '全員の回答が一致していました。';
  return '少数派が成立しませんでした。';
}

function getVoteResultWithTie({ players, votesByPlayer, requiredCount }) {
  const countMap = {};

  players.forEach((player) => {
    countMap[player.id] = 0;
  });

  Object.values(votesByPlayer).forEach((votes) => {
    votes.forEach((playerId) => {
      countMap[playerId] = (countMap[playerId] || 0) + 1;
    });
  });

  const ranked = [...players]
    .map((player) => ({
      playerId: player.id,
      playerName: player.name,
      count: countMap[player.id] || 0,
    }))
    .sort((a, b) => b.count - a.count);

  const borderCount = ranked[requiredCount - 1]?.count ?? 0;

  const selected = ranked.filter((item) => item.count > borderCount);
  const tied = ranked.filter((item) => item.count === borderCount);

  if (selected.length < requiredCount && tied.length > 1) {
    return {
      hasTie: true,
      selectedIds: selected.map((item) => item.playerId),
      tiedIds: tied.map((item) => item.playerId),
      countMap,
    };
  }

  return {
    hasTie: false,
    selectedIds: ranked.slice(0, requiredCount).map((item) => item.playerId),
    tiedIds: [],
    countMap,
  };
}

export function OnlineSmartWerewolfGame({ room, roomId, playerId }) {
  const players = room?.players || [];
  const gameData = room?.smartWerewolf || {};

  const phase = gameData.phase || 'waiting';
  const question = gameData.question || null;
  const answers = gameData.answers || {};
  const minorityIds = gameData.minorityIds || [];
  const minoritySide = gameData.minoritySide || '';
  const answerEndAt = gameData.answerEndAt || null;
  const discussionEndAt = gameData.discussionEndAt || null;
  const votesByPlayer = gameData.votesByPlayer || {};
  const result = gameData.result || null;
  const noMinorityResult = gameData.noMinorityResult || null;
  const selectedCategory = gameData.selectedCategory || 'mix';
  const usedQuestionIds = gameData.usedQuestionIds || [];
  const revoteTargets = gameData.revoteTargets || [];
  const revoteVotesByPlayer = gameData.revoteVotesByPlayer || {};
  const revoteFixedIds = gameData.revoteFixedIds || [];

  const myPlayer = getMyPlayer(room, playerId);
  const isHost = room?.hostId === playerId;

  const [localSelectedCategory, setLocalSelectedCategory] = useState(selectedCategory);
  const [inputAnswer, setInputAnswer] = useState('');
  const [selectedSuspects, setSelectedSuspects] = useState([]);
  const [selectedRevoteTarget, setSelectedRevoteTarget] = useState(null);
  const [answerTimeLeft, setAnswerTimeLeft] = useState(ANSWER_TIME);
  const [discussionTimeLeft, setDiscussionTimeLeft] = useState(DISCUSSION_TIME);

  const hasAnswered = Boolean(myPlayer && answers[myPlayer.id]);
  const answeredCount = Object.keys(answers).length;
  const allAnswered = players.length > 0 && answeredCount >= players.length;

  const myVotes = myPlayer ? votesByPlayer[myPlayer.id] || [] : [];
  const hasVoted = myPlayer ? Boolean(votesByPlayer[myPlayer.id]) : false;
  const voteCount = Object.keys(votesByPlayer).length;
  const allVoted = players.length > 0 && voteCount >= players.length;

  const myRevote = myPlayer ? revoteVotesByPlayer[myPlayer.id] || [] : [];
  const hasRevoted = myPlayer ? Boolean(revoteVotesByPlayer[myPlayer.id]) : false;
  const revoteCount = Object.keys(revoteVotesByPlayer).length;
  const allRevoted = players.length > 0 && revoteCount >= players.length;
  const remainingPickCount = Math.max(1, minorityIds.length - revoteFixedIds.length);

  const correctCount = useMemo(() => {
    return players.filter((player) => answers[player.id]?.isCorrect).length;
  }, [players, answers]);

  const incorrectCount = useMemo(() => {
    return players.filter(
      (player) => answers[player.id] && !answers[player.id]?.isCorrect
    ).length;
  }, [players, answers]);

  useEffect(() => {
    if (phase !== 'answering' || !answerEndAt) return undefined;

    const timer = window.setInterval(() => {
      const remain = Math.max(0, Math.ceil((answerEndAt - Date.now()) / 1000));
      setAnswerTimeLeft(remain);

      if (isHost && remain <= 0) {
        window.clearInterval(timer);
        judgeAnswers();
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [phase, answerEndAt, isHost, answers, players, question]);

  useEffect(() => {
    if (phase !== 'discussion' || !discussionEndAt) return undefined;

    const timer = window.setInterval(() => {
      const remain = Math.max(0, Math.ceil((discussionEndAt - Date.now()) / 1000));
      setDiscussionTimeLeft(remain);

      if (isHost && remain <= 0) {
        window.clearInterval(timer);
        startVote();
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [phase, discussionEndAt, isHost]);

  useEffect(() => {
    if (phase === 'answering') setInputAnswer('');
    if (phase === 'vote') setSelectedSuspects(myVotes);
    if (phase === 'revote') setSelectedRevoteTarget(myRevote[0] || null);
  }, [phase]);

  async function startGame() {
    if (!isHost) return;

    const nextQuestion = getRandomSmartWerewolfQuestion({
      excludeIds: [],
      category: localSelectedCategory,
    });

    await updateRoomState(roomId, {
      status: 'playing',
      smartWerewolf: {
        phase: 'answering',
        selectedCategory: localSelectedCategory,
        usedQuestionIds: [nextQuestion.id],
        question: nextQuestion,
        answers: {},
        minorityIds: [],
        minoritySide: '',
        answerEndAt: Date.now() + ANSWER_TIME * 1000,
        discussionEndAt: null,
        votesByPlayer: {},
        revoteTargets: [],
        revoteVotesByPlayer: {},
        revoteFixedIds: [],
        result: null,
        noMinorityResult: null,
      },
      state: {
        ...(room?.state || {}),
        selectedGameTitle: 'スマート人狼',
        text: 'スマート人狼を開始しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function startNextQuestion() {
    if (!isHost) return;

    const nextQuestion = getRandomSmartWerewolfQuestion({
      excludeIds: usedQuestionIds,
      category: selectedCategory,
    });

    await updateRoomState(roomId, {
      smartWerewolf: {
        phase: 'answering',
        selectedCategory,
        usedQuestionIds: [...usedQuestionIds, nextQuestion.id],
        question: nextQuestion,
        answers: {},
        minorityIds: [],
        minoritySide: '',
        answerEndAt: Date.now() + ANSWER_TIME * 1000,
        discussionEndAt: null,
        votesByPlayer: {},
        revoteTargets: [],
        revoteVotesByPlayer: {},
        revoteFixedIds: [],
        result: null,
        noMinorityResult: null,
      },
      state: {
        ...(room?.state || {}),
        text: '新しい問題を出題しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function submitAnswer() {
    if (!myPlayer || hasAnswered || !question) return;
    if (phase !== 'answering') return;
    if (answerEndAt && Date.now() > answerEndAt) return;

    const trimmedAnswer = inputAnswer.trim();
    if (!trimmedAnswer) return;

    await updateRoomState(roomId, {
      smartWerewolf: {
        ...gameData,
        answers: {
          ...answers,
          [myPlayer.id]: {
            inputText: trimmedAnswer,
            isCorrect: isCorrectInputAnswer(trimmedAnswer, question),
            timedOut: false,
          },
        },
      },
      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} が回答しました`,
        updatedAt: Date.now(),
      },
    });
  }

  function buildFilledAnswers() {
    const nextAnswers = { ...answers };

    players.forEach((player) => {
      if (!nextAnswers[player.id]) {
        nextAnswers[player.id] = {
          inputText: '',
          isCorrect: false,
          timedOut: true,
        };
      }
    });

    return nextAnswers;
  }

  async function judgeAnswers() {
    if (!isHost || !question || phase !== 'answering') return;

    const finalAnswers = buildFilledAnswers();

    const correctPlayers = players.filter((player) => finalAnswers[player.id]?.isCorrect);
    const incorrectPlayers = players.filter((player) => !finalAnswers[player.id]?.isCorrect);

    const noMinority =
      correctPlayers.length === incorrectPlayers.length ||
      correctPlayers.length === 0 ||
      incorrectPlayers.length === 0 ||
      (correctPlayers.length >= 3 && correctPlayers.length < incorrectPlayers.length) ||
      (incorrectPlayers.length >= 3 && incorrectPlayers.length < correctPlayers.length);

    if (noMinority) {
      await updateRoomState(roomId, {
        smartWerewolf: {
          ...gameData,
          phase: 'noMinority',
          answers: finalAnswers,
          minorityIds: [],
          minoritySide: '',
          answerEndAt: null,
          discussionEndAt: null,
          votesByPlayer: {},
          revoteTargets: [],
          revoteVotesByPlayer: {},
          revoteFixedIds: [],
          result: null,
          noMinorityResult: {
            correctCount: correctPlayers.length,
            incorrectCount: incorrectPlayers.length,
            reason: getNoMinorityReason(correctPlayers.length, incorrectPlayers.length),
            answerText: getCorrectAnswerLabel(question),
          },
        },
        state: {
          ...(room?.state || {}),
          text: '少数派が成立しませんでした',
          updatedAt: Date.now(),
        },
      });

      return;
    }

    const minorityPlayers =
      correctPlayers.length < incorrectPlayers.length ? correctPlayers : incorrectPlayers;

    await updateRoomState(roomId, {
      smartWerewolf: {
        ...gameData,
        phase: 'discussion',
        answers: finalAnswers,
        minorityIds: minorityPlayers.map((player) => player.id),
        minoritySide: correctPlayers.length < incorrectPlayers.length ? 'correct' : 'incorrect',
        answerEndAt: null,
        discussionEndAt: Date.now() + DISCUSSION_TIME * 1000,
        votesByPlayer: {},
        revoteTargets: [],
        revoteVotesByPlayer: {},
        revoteFixedIds: [],
        result: null,
        noMinorityResult: null,
      },
      state: {
        ...(room?.state || {}),
        text: '話し合いタイムに入りました',
        updatedAt: Date.now(),
      },
    });
  }

  async function startVote() {
    if (!isHost) return;

    await updateRoomState(roomId, {
      smartWerewolf: {
        ...gameData,
        phase: 'vote',
        discussionEndAt: null,
      },
      state: {
        ...(room?.state || {}),
        text: '投票に入りました',
        updatedAt: Date.now(),
      },
    });
  }

  function toggleSuspect(targetId) {
    setSelectedSuspects((prev) => {
      if (prev.includes(targetId)) return prev.filter((id) => id !== targetId);
      if (prev.length >= minorityIds.length) return prev;
      return [...prev, targetId];
    });
  }

  async function submitVote() {
    if (!myPlayer || hasVoted || selectedSuspects.length !== minorityIds.length) return;

    await updateRoomState(roomId, {
      smartWerewolf: {
        ...gameData,
        votesByPlayer: {
          ...votesByPlayer,
          [myPlayer.id]: selectedSuspects,
        },
      },
      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} が投票しました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function revealResult() {
    if (!isHost) return;

    const voteResult = getVoteResultWithTie({
      players,
      votesByPlayer,
      requiredCount: minorityIds.length,
    });

    if (voteResult.hasTie) {
      await updateRoomState(roomId, {
        smartWerewolf: {
          ...gameData,
          phase: 'revote',
          revoteTargets: voteResult.tiedIds,
          revoteVotesByPlayer: {},
          revoteFixedIds: voteResult.selectedIds,
          result: null,
        },
        state: {
          ...(room?.state || {}),
          text: '同票のため決選投票に入りました',
          updatedAt: Date.now(),
        },
      });

      return;
    }

    const finalVotedIds = voteResult.selectedIds;
    const sortedVoted = [...finalVotedIds].sort((a, b) => a - b);
    const sortedMinority = [...minorityIds].sort((a, b) => a - b);

    const isMajorityWin =
      sortedVoted.length === sortedMinority.length &&
      sortedVoted.every((id, index) => id === sortedMinority[index]);

    await updateRoomState(roomId, {
      smartWerewolf: {
        ...gameData,
        phase: 'result',
        result: {
          isMajorityWin,
          votedIds: finalVotedIds,
        },
      },
      state: {
        ...(room?.state || {}),
        text: '結果を表示しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function submitRevote() {
    if (!myPlayer || hasRevoted || selectedRevoteTarget === null) return;

    await updateRoomState(roomId, {
      smartWerewolf: {
        ...gameData,
        revoteVotesByPlayer: {
          ...revoteVotesByPlayer,
          [myPlayer.id]: [selectedRevoteTarget],
        },
      },
      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} が決選投票しました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function revealRevoteResult() {
    if (!isHost) return;

    const targetPlayers = players.filter((player) =>
      revoteTargets.includes(player.id)
    );

    const voteResult = getVoteResultWithTie({
      players: targetPlayers,
      votesByPlayer: revoteVotesByPlayer,
      requiredCount: remainingPickCount,
    });

    if (voteResult.hasTie) {
      await updateRoomState(roomId, {
        smartWerewolf: {
          ...gameData,
          phase: 'revote',
          revoteTargets: voteResult.tiedIds,
          revoteVotesByPlayer: {},
          revoteFixedIds,
          result: null,
        },
        state: {
          ...(room?.state || {}),
          text: '再び同票のため、もう一度決選投票します',
          updatedAt: Date.now(),
        },
      });

      return;
    }

    const finalVotedIds = [...revoteFixedIds, ...voteResult.selectedIds];
    const sortedVoted = [...finalVotedIds].sort((a, b) => a - b);
    const sortedMinority = [...minorityIds].sort((a, b) => a - b);

    const isMajorityWin =
      sortedVoted.length === sortedMinority.length &&
      sortedVoted.every((id, index) => id === sortedMinority[index]);

    await updateRoomState(roomId, {
      smartWerewolf: {
        ...gameData,
        phase: 'result',
        result: {
          isMajorityWin,
          votedIds: finalVotedIds,
        },
      },
      state: {
        ...(room?.state || {}),
        text: '決選投票の結果を表示しました',
        updatedAt: Date.now(),
      },
    });
  }

  if (!myPlayer) return null;

  const endGameEarly = () => updateRoomState(roomId, {
    smartWerewolf: {
      ...gameData,
      result: gameData.result || {
        minorityIds,
        selectedIds: Object.values(votesByPlayer).flat(),
        isMajorityWin: false,
      },
      phase: 'result',
    },
  });

  const returnToSettings = () => updateRoomState(roomId, {
    smartWerewolf: { ...gameData, phase: 'waiting' },
  });

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'result',
    onEnd: endGameEarly,
    onReplaySame: startGame,
    onReplaySettings: returnToSettings,
  });

  if (phase === 'waiting') {
    return (
      <div className="smart-werewolf-game">
        <section className="screen-card smart-werewolf-card">
          <p className="eyebrow">ONLINE SMART WEREWOLF</p>
          <h2>スマート人狼</h2>

          <div className="smart-count-grid">
            <div>
              <span>参加人数</span>
              <strong>{players.length}</strong>
            </div>

            <div>
              <span>あなた</span>
              <strong>{myPlayer.name}</strong>
            </div>
          </div>

          <div className="ae-online-rule-box">
            <img src={RULE_IMAGE_PATH} alt="スマート人狼 ルール" />
          </div>

          {isHost ? (
            <>
              <div className="smart-category-select">
                <label>出題ジャンル</label>
                <select
                  value={localSelectedCategory}
                  onChange={(event) => setLocalSelectedCategory(event.target.value)}
                >
                  {Object.entries(smartWerewolfQuestionSetsWithMix).map(([key, value]) => (
                    <option key={key} value={key}>
                      {value.label}
                    </option>
                  ))}
                </select>
              </div>

              <button type="button" className="primary-btn large-btn" onClick={startGame}>
                ゲーム開始
              </button>
            </>
          ) : (
            <p className="smart-note">ホストの開始を待っています。</p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'answering') {
    return (
      <div className="smart-werewolf-game">
        <section className="screen-card smart-question-card">
          <div className="smart-answer-header">
            <div>
              <p className="eyebrow">QUESTION</p>
              <h2>全員回答</h2>
            </div>

            <div className={`smart-timer ${answerTimeLeft <= 5 ? 'danger' : ''}`}>
              {answerTimeLeft}
            </div>
          </div>

          <div className="smart-question-box">
            <p>{question?.question}</p>
          </div>

          <div className="smart-count-grid">
            <div>
              <span>回答済み</span>
              <strong>{answeredCount}/{players.length}</strong>
            </div>

            <div>
              <span>あなた</span>
              <strong>{hasAnswered ? '回答済み' : answerTimeLeft <= 0 ? '時間切れ' : '未回答'}</strong>
            </div>
          </div>

          {!hasAnswered && answerTimeLeft > 0 ? (
            <>
              <div className="smart-input-answer-box">
                <label htmlFor="online-smart-answer-input">答えを入力</label>

                <input
                  id="online-smart-answer-input"
                  type="text"
                  value={inputAnswer}
                  onChange={(event) => setInputAnswer(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      submitAnswer();
                    }
                  }}
                  placeholder="例：富士山 / ふじさん / フジサン"
                  autoComplete="off"
                  autoFocus
                />
              </div>

              <button
                type="button"
                className="primary-btn large-btn"
                onClick={submitAnswer}
                disabled={!inputAnswer.trim()}
              >
                この答えで送信
              </button>

              <p className="smart-note">
                ひらがな・カタカナ、全角・半角数字は同じ答えとして判定されます。
              </p>
            </>
          ) : (
            <p className="smart-note">
              {hasAnswered
                ? '回答を送信しました。他の人を待っています。'
                : '時間切れです。不正解扱いになります。'}
            </p>
          )}

          {isHost && allAnswered ? (
            <button type="button" className="primary-btn large-btn" onClick={judgeAnswers}>
              判定する
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'noMinority') {
    return (
      <div className="smart-werewolf-game">
        <section className="screen-card smart-result-card">
          <p className="eyebrow">NO MINORITY</p>
          <h2>少数派がいませんでした</h2>

          <div className="smart-result-summary">
            <p><strong>{noMinorityResult?.reason}</strong></p>
            <p>答えは「{noMinorityResult?.answerText}」でした。</p>
          </div>

          <div className="smart-count-grid">
            <div>
              <span>正解派</span>
              <strong>{noMinorityResult?.correctCount ?? correctCount}人</strong>
            </div>

            <div>
              <span>不正解派</span>
              <strong>{noMinorityResult?.incorrectCount ?? incorrectCount}人</strong>
            </div>
          </div>

          {isHost ? (
            <button type="button" className="primary-btn large-btn" onClick={startNextQuestion}>
              次の問題へ
            </button>
          ) : (
            <p className="smart-note">ホストが次の問題へ進めるまで待っています。</p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'discussion') {
    return (
      <div className="smart-werewolf-game">
        <section className="screen-card smart-discussion-card">
          <p className="eyebrow">DISCUSSION</p>
          <h2>話し合いタイム</h2>

          <div className="smart-big-timer">
            {formatTime(discussionTimeLeft)}
          </div>

          <div className="smart-question-box">
            <p>{question?.question}</p>
          </div>

          <div className="smart-secret-info">
            <p>少数派は {minorityIds.length} 人です。</p>
            <p>誰が少数派だったか話し合ってください。</p>
          </div>

          <div className="smart-count-grid">
            <div>
              <span>正解派</span>
              <strong>{correctCount}人</strong>
            </div>

            <div>
              <span>不正解派</span>
              <strong>{incorrectCount}人</strong>
            </div>
          </div>

          {isHost ? (
            <button type="button" className="primary-btn large-btn" onClick={startVote}>
              投票へ進む
            </button>
          ) : (
            <p className="smart-note">ホストが投票へ進めるまで待っています。</p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'vote') {
    return (
      <div className="smart-werewolf-game">
        <section className="screen-card smart-vote-card">
          <p className="eyebrow">VOTE</p>
          <h2>怪しい人を選ぶ</h2>

          <p>少数派だと思う人を {minorityIds.length} 人選んでください。</p>

          <div className="smart-count-grid">
            <div>
              <span>投票済み</span>
              <strong>{voteCount}/{players.length}</strong>
            </div>

            <div>
              <span>あなた</span>
              <strong>{hasVoted ? '投票済み' : `${selectedSuspects.length}/${minorityIds.length}`}</strong>
            </div>
          </div>

          {!hasVoted ? (
            <>
              <div className="smart-vote-grid">
                {players.map((player) => (
                  <button
                    key={`vote-${player.id}`}
                    type="button"
                    className={`smart-vote-player ${selectedSuspects.includes(player.id) ? 'selected' : ''}`}
                    onClick={() => toggleSuspect(player.id)}
                  >
                    <strong>{player.name}</strong>
                    <span>{selectedSuspects.includes(player.id) ? '選択中' : '未選択'}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="primary-btn large-btn"
                onClick={submitVote}
                disabled={selectedSuspects.length !== minorityIds.length}
              >
                投票を送信
              </button>
            </>
          ) : (
            <p className="smart-note">投票を送信しました。他の人を待っています。</p>
          )}

          {isHost && allVoted ? (
            <button type="button" className="primary-btn large-btn" onClick={revealResult}>
              結果を見る
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'revote') {
    const targetPlayers = players.filter((player) =>
      revoteTargets.includes(player.id)
    );

    return (
      <div className="smart-werewolf-game">
        <section className="screen-card smart-vote-card">
          <p className="eyebrow">REVOTE</p>
          <h2>決選投票</h2>

          <p>同票だった人の中から、もう一度選んでください。</p>

          <div className="smart-count-grid">
            <div>
              <span>再投票済み</span>
              <strong>{revoteCount}/{players.length}</strong>
            </div>

            <div>
              <span>あなた</span>
              <strong>{hasRevoted ? '投票済み' : '未投票'}</strong>
            </div>
          </div>

          {revoteFixedIds.length > 0 ? (
            <div className="smart-secret-info">
              <p>
                すでに確定している候補：
                {players
                  .filter((player) => revoteFixedIds.includes(player.id))
                  .map((player) => player.name)
                  .join('、')}
              </p>
            </div>
          ) : null}

          {!hasRevoted ? (
            <>
              <div className="smart-vote-grid">
                {targetPlayers.map((player) => (
                  <button
                    key={`revote-${player.id}`}
                    type="button"
                    className={`smart-vote-player ${
                      selectedRevoteTarget === player.id ? 'selected' : ''
                    }`}
                    onClick={() => setSelectedRevoteTarget(player.id)}
                  >
                    <strong>{player.name}</strong>
                    <span>
                      {selectedRevoteTarget === player.id ? '選択中' : '未選択'}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="primary-btn large-btn"
                onClick={submitRevote}
                disabled={selectedRevoteTarget === null}
              >
                決選投票を送信
              </button>
            </>
          ) : (
            <p className="smart-note">決選投票を送信しました。他の人を待っています。</p>
          )}

          {isHost && allRevoted ? (
            <button type="button" className="primary-btn large-btn" onClick={revealRevoteResult}>
              決選投票の結果を見る
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    const minorityPlayers = players.filter((player) => minorityIds.includes(player.id));
    const selectedPlayers = players.filter((player) => result?.votedIds?.includes(player.id));

    return (
      <div className="smart-werewolf-game">
        <section className={`screen-card smart-result-card ${result?.isMajorityWin ? 'majority' : 'minority'}`}>
          <p className="eyebrow">RESULT</p>

          <h2>{result?.isMajorityWin ? '多数派の勝利' : '少数派の勝利'}</h2>

          <div className="smart-result-summary">
            <p>
              少数派：<strong>{getAnswerSideLabel(minoritySide)}</strong>
            </p>

            <p>正解は「{getCorrectAnswerLabel(question)}」でした。</p>
          </div>

          <div className="smart-result-grid">
            <div>
              <span>実際の少数派</span>
              <strong>{minorityPlayers.map((player) => player.name).join('、')}</strong>
            </div>

            <div>
              <span>投票で選ばれた人</span>
              <strong>{selectedPlayers.map((player) => player.name).join('、')}</strong>
            </div>
          </div>

          {isHost ? (
            <button type="button" className="primary-btn large-btn" onClick={startNextQuestion}>
              もう一度遊ぶ
            </button>
          ) : (
            <p className="smart-note">ホストの操作を待っています。</p>
          )}
        </section>
      </div>
    );
  }

  return null;
}

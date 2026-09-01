import { useEffect, useMemo, useState } from 'react';
import './SmartWerewolfGame.css';
import {
  getRandomSmartWerewolfQuestion,
  smartWerewolfQuestionSetsWithMix,
} from './smartWerewolfQuestions';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

const minPlayers = 3;
const maxPlayers = 10;
const answerTimeLimit = 20;
const discussionTimeLimit = 180;

function normalizeIncomingPlayers(incomingPlayers = [], playerCount = 4) {
  const safeCount = Math.min(
    maxPlayers,
    Math.max(minPlayers, Number(playerCount) || incomingPlayers.length || 4)
  );

  return Array.from({ length: safeCount }, (_, index) => {
    const incoming = incomingPlayers[index];

    return {
      id: index + 1,
      name: incoming?.name?.trim() || `PLAYER ${index + 1}`,
    };
  });
}

function createDefaultPlayers() {
  return Array.from({ length: 4 }, (_, index) => ({
    id: index + 1,
    name: `PLAYER ${index + 1}`,
  }));
}

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function getAnswerSideLabel(isCorrect) {
  return isCorrect ? '正解派' : '不正解派';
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
  const answers = getCorrectAnswerTexts(question);
  return answers[0] || '不明';
}

function isCorrectInputAnswer(inputText, question) {
  const normalizedInput = normalizeAnswerText(inputText);

  if (!normalizedInput) return false;

  return getCorrectAnswerTexts(question).some(
    (answer) => normalizeAnswerText(answer) === normalizedInput
  );
}

function getVoteCounts(players, selectedSuspects) {
  const counts = {};

  players.forEach((player) => {
    counts[player.id] = 0;
  });

  selectedSuspects.forEach((id) => {
    counts[id] = (counts[id] || 0) + 1;
  });

  return counts;
}

function SmartWerewolfGame({ players: appPlayers = [], playerCount }) {
  const initialPlayers = useMemo(
    () => normalizeIncomingPlayers(appPlayers, playerCount),
    [appPlayers, playerCount]
  );

  const [screen, setScreen] = useState('setup');
  const [players, setPlayers] = useState(
    initialPlayers.length > 0 ? initialPlayers : createDefaultPlayers()
  );
  const [selectedCategory, setSelectedCategory] = useState('mix');
  const [question, setQuestion] = useState(null);
  const [usedQuestionIds, setUsedQuestionIds] = useState([]);
  const [answerOrder, setAnswerOrder] = useState([]);
  const [currentAnswerIndex, setCurrentAnswerIndex] = useState(0);
  const [answerTimeLeft, setAnswerTimeLeft] = useState(answerTimeLimit);
  const [answers, setAnswers] = useState({});
  const [inputAnswer, setInputAnswer] = useState('');
  const [minorityPlayerIds, setMinorityPlayerIds] = useState([]);
  const [minoritySide, setMinoritySide] = useState(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [discussionTimeLeft, setDiscussionTimeLeft] = useState(discussionTimeLimit);
  const [selectedSuspects, setSelectedSuspects] = useState([]);
  const [revoteTargets, setRevoteTargets] = useState([]);
  const [roundMessage, setRoundMessage] = useState('');
  const [result, setResult] = useState(null);

  const currentPlayer = answerOrder[currentAnswerIndex] ?? null;
  const answeredCount = Object.keys(answers).length;
  const requiredVoteCount = minorityPlayerIds.length;

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => a.id - b.id);
  }, [players]);

  useEffect(() => {
    if (screen !== 'setup') return;

    setPlayers(
      initialPlayers.length > 0
        ? initialPlayers
        : createDefaultPlayers()
    );
  }, [initialPlayers, screen]);

  useEffect(() => {
    if (screen !== 'answering') return undefined;
    if (!currentPlayer) return undefined;

    setAnswerTimeLeft(answerTimeLimit);
    setInputAnswer('');

    const timer = window.setInterval(() => {
      setAnswerTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          handleTimeoutAnswer();
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [screen, currentPlayer?.id]);

  useEffect(() => {
    if (screen !== 'discussion') return undefined;

    const timer = window.setInterval(() => {
      setDiscussionTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setScreen('vote');
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [screen]);

  function startNewRound(message = '') {
    const nextQuestion = getRandomSmartWerewolfQuestion({
      excludeIds: usedQuestionIds,
      category: selectedCategory,
    });

    const normalizedPlayers = players.map((player, index) => ({
      ...player,
      id: index + 1,
      name: player.name.trim() || `PLAYER ${index + 1}`,
    }));

    setPlayers(normalizedPlayers);
    setQuestion(nextQuestion);
    setUsedQuestionIds((prev) => [...prev, nextQuestion.id]);
    setAnswerOrder([...normalizedPlayers].sort((a, b) => a.id - b.id));
    setCurrentAnswerIndex(0);
    setAnswers({});
    setInputAnswer('');
    setMinorityPlayerIds([]);
    setMinoritySide(null);
    setCorrectCount(0);
    setIncorrectCount(0);
    setDiscussionTimeLeft(discussionTimeLimit);
    setSelectedSuspects([]);
    setRevoteTargets([]);
    setResult(null);
    setRoundMessage(message);
    setScreen('handoff');
  }

  function handleTimeoutAnswer() {
    if (!currentPlayer) return;

    const timeoutAnswer = {
      [currentPlayer.id]: {
        inputText: '',
        isCorrect: false,
        timedOut: true,
      },
    };

    setAnswers((prev) => {
      if (prev[currentPlayer.id]) return prev;

      return {
        ...prev,
        ...timeoutAnswer,
      };
    });

    window.setTimeout(() => {
      goNextAnswer(timeoutAnswer);
    }, 250);
  }

  function confirmAnswer() {
    if (!currentPlayer || !question) return;

    const trimmedAnswer = inputAnswer.trim();
    if (!trimmedAnswer) return;

    const nextAnswer = {
      [currentPlayer.id]: {
        inputText: trimmedAnswer,
        isCorrect: isCorrectInputAnswer(trimmedAnswer, question),
        timedOut: false,
      },
    };

    setAnswers((prev) => ({
      ...prev,
      ...nextAnswer,
    }));

    goNextAnswer(nextAnswer);
  }

  function goNextAnswer(extraAnswers = {}) {
    setCurrentAnswerIndex((prev) => {
      const nextIndex = prev + 1;

      if (nextIndex >= answerOrder.length) {
        window.setTimeout(() => {
          judgeMinority(extraAnswers);
        }, 0);

        return prev;
      }

      setInputAnswer('');
      setScreen('handoff');
      return nextIndex;
    });
  }

  function buildRetryMessage(reason) {
    return `${reason} 正解は「${getCorrectAnswerLabel(question)}」でした。新しい問題でやり直します。`;
  }

  function judgeMinority(extraAnswers = {}) {
    const mergedAnswers = {
      ...answers,
      ...extraAnswers,
    };

    const answerList = players.map((player) => ({
      player,
      answer: mergedAnswers[player.id] ?? {
        inputText: '',
        isCorrect: false,
        timedOut: true,
      },
    }));

    const correctPlayers = answerList
      .filter((item) => item.answer.isCorrect)
      .map((item) => item.player);

    const incorrectPlayers = answerList
      .filter((item) => !item.answer.isCorrect)
      .map((item) => item.player);

    const nextCorrectCount = correctPlayers.length;
    const nextIncorrectCount = incorrectPlayers.length;

    setCorrectCount(nextCorrectCount);
    setIncorrectCount(nextIncorrectCount);

    if (nextCorrectCount === nextIncorrectCount) {
      startNewRound(
        buildRetryMessage(
          '正解派と不正解派が同数だったため、少数派を作れませんでした。'
        )
      );
      return;
    }

    const minorityPlayers =
      nextCorrectCount < nextIncorrectCount
        ? correctPlayers
        : incorrectPlayers;

    const nextMinoritySide =
      nextCorrectCount < nextIncorrectCount
        ? 'correct'
        : 'incorrect';

    if (minorityPlayers.length >= 3 || minorityPlayers.length === 0) {
      startNewRound(
        buildRetryMessage(
          '少数派が3人以上、または0人だったため、少数派を作れませんでした。'
        )
      );
      return;
    }

    setMinorityPlayerIds(minorityPlayers.map((player) => player.id));
    setMinoritySide(nextMinoritySide);
    setDiscussionTimeLeft(discussionTimeLimit);
    setScreen('discussion');
  }

  function startAnswering() {
    setScreen('answering');
  }

  function toggleSuspect(playerId) {
    setSelectedSuspects((prev) => {
      if (prev.includes(playerId)) {
        return prev.filter((id) => id !== playerId);
      }

      if (prev.length >= requiredVoteCount) {
        return prev;
      }

      return [...prev, playerId];
    });
  }

  function revealResult() {
    const voteCounts = getVoteCounts(sortedPlayers, selectedSuspects);

    const rankedPlayers = sortedPlayers
      .map((player) => ({
        id: player.id,
        count: voteCounts[player.id] || 0,
      }))
      .sort((a, b) => b.count - a.count);

    const highestCount = rankedPlayers[0]?.count || 0;

    const tiedPlayers = rankedPlayers
      .filter((player) => player.count === highestCount)
      .map((player) => player.id);

    if (tiedPlayers.length > requiredVoteCount) {
      setRevoteTargets(tiedPlayers);
      setSelectedSuspects([]);
      setScreen('revote');
      return;
    }

    const sortedSelected = tiedPlayers.sort((a, b) => a - b);
    const sortedMinority = [...minorityPlayerIds].sort((a, b) => a - b);

    const isMajorityWin =
      sortedSelected.length === sortedMinority.length &&
      sortedSelected.every((id, index) => id === sortedMinority[index]);

    setResult({
      isMajorityWin,
      selectedIds: sortedSelected,
      minorityIds: sortedMinority,
    });

    setScreen('result');
  }

  function revealRevoteResult() {
    revealResult();
  }

  function resetGame() {
    setScreen('setup');
    setQuestion(null);
    setUsedQuestionIds([]);
    setAnswerOrder([]);
    setCurrentAnswerIndex(0);
    setAnswers({});
    setInputAnswer('');
    setMinorityPlayerIds([]);
    setMinoritySide(null);
    setCorrectCount(0);
    setIncorrectCount(0);
    setDiscussionTimeLeft(discussionTimeLimit);
    setSelectedSuspects([]);
    setRevoteTargets([]);
    setRoundMessage('');
    setResult(null);

    setPlayers(
      initialPlayers.length > 0
        ? initialPlayers
        : createDefaultPlayers()
    );
  }

  function endGameEarly() {
    setResult({
      minorityIds: minorityPlayerIds,
      selectedIds: selectedSuspects,
      isMajorityWin: false,
    });
    setRoundMessage('ゲームを途中終了しました。');
    setScreen('result');
  }

  useGameSession({
    isSetup: screen === 'setup',
    isResult: screen === 'result',
    onEnd: endGameEarly,
    onReplaySame: () => startNewRound(),
    onReplaySettings: resetGame,
  });

  if (screen === 'setup') {
    return (
      <GameSetup
        title="スマート人狼"
        eyebrow="SMART WEREWOLF"
        description="クイズに打ち込んで答えて、少数派を探し出す正体隠匿ゲームです。"
        playerNames={players.map((player) => player.name)}
        onPlayerNamesChange={(nextNames) => {
          setPlayers(
            nextNames.map((name, index) => ({
              id: index + 1,
              name,
            }))
          );
        }}
        minPlayers={minPlayers}
        maxPlayers={maxPlayers}
        onStart={() => startNewRound()}
        startLabel="ゲーム開始"
      >
        <label>
          <span>出題ジャンル</span>

          <select
            value={selectedCategory}
            onChange={(event) => setSelectedCategory(event.target.value)}
          >
            {Object.entries(smartWerewolfQuestionSetsWithMix).map(([key, value]) => (
              <option key={key} value={key}>
                {value.label}
              </option>
            ))}
          </select>
        </label>
      </GameSetup>
    );
  }

  if (screen === 'handoff') {
    return (
      <div className="game-stack smart-werewolf-game">
        <section className="screen-card smart-handoff-card">
          <p className="eyebrow">PASS THE PHONE</p>

          <h2>{currentPlayer?.name} の番</h2>

          {roundMessage ? (
            <p className="smart-alert-message">{roundMessage}</p>
          ) : (
            <p>
              他の人に画面を見られないようにしてから、
              回答画面へ進んでください。
            </p>
          )}

          <div className="smart-progress-bar">
            <span
              style={{
                width: `${(answeredCount / players.length) * 100}%`,
              }}
            />
          </div>

          <p className="smart-progress-text">
            回答済み：{answeredCount} / {players.length}
          </p>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={startAnswering}
          >
            回答する
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'answering') {
    return (
      <div className="game-stack smart-werewolf-game">
        <section className="screen-card smart-question-card">
          <div className="smart-answer-header">
            <div>
              <p className="eyebrow">QUESTION</p>
              <h2>{currentPlayer?.name}</h2>
            </div>

            <div className={`smart-timer ${answerTimeLeft <= 5 ? 'danger' : ''}`}>
              {answerTimeLeft}
            </div>
          </div>

          <div className="smart-question-box">
            <p>{question?.question}</p>
          </div>

          <div className="smart-input-answer-box">
            <label htmlFor="smart-answer-input">答えを入力</label>

            <input
              id="smart-answer-input"
              type="text"
              value={inputAnswer}
              onChange={(event) => setInputAnswer(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  confirmAnswer();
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
            onClick={confirmAnswer}
            disabled={!inputAnswer.trim()}
          >
            この答えで決定
          </button>

          <p className="smart-note">
            ひらがな・カタカナ、全角・半角数字は同じ答えとして判定されます。
            未回答のまま時間切れになると、不正解扱いになります。
          </p>
        </section>
      </div>
    );
  }

  if (screen === 'discussion') {
    return (
      <div className="game-stack smart-werewolf-game">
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
            <p>少数派は {minorityPlayerIds.length} 人です。</p>

            <p>
              誰が少数派だったか話し合ってください。
            </p>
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

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={() => setScreen('vote')}
          >
            投票へ進む
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'vote') {
    return (
      <div className="game-stack smart-werewolf-game">
        <section className="screen-card smart-vote-card">
          <p className="eyebrow">VOTE</p>

          <h2>怪しい人を選ぶ</h2>

          <p>
            少数派だと思う人を {requiredVoteCount} 人選んでください。
          </p>

          <div className="smart-vote-grid">
            {sortedPlayers.map((player) => (
              <button
                key={`vote-${player.id}`}
                type="button"
                className={`smart-vote-player ${
                  selectedSuspects.includes(player.id) ? 'selected' : ''
                }`}
                onClick={() => toggleSuspect(player.id)}
              >
                <strong>{player.name}</strong>

                <span>
                  {selectedSuspects.includes(player.id) ? '選択中' : '未選択'}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={revealResult}
            disabled={selectedSuspects.length !== requiredVoteCount}
          >
            結果を見る
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'revote') {
    return (
      <div className="game-stack smart-werewolf-game">
        <section className="screen-card smart-vote-card">
          <p className="eyebrow">REVOTE</p>

          <h2>決選投票</h2>

          <p>
            同票だった人の中からもう一度選んでください。
          </p>

          <div className="smart-vote-grid">
            {sortedPlayers
              .filter((player) => revoteTargets.includes(player.id))
              .map((player) => (
                <button
                  key={`revote-${player.id}`}
                  type="button"
                  className={`smart-vote-player ${
                    selectedSuspects.includes(player.id) ? 'selected' : ''
                  }`}
                  onClick={() => toggleSuspect(player.id)}
                >
                  <strong>{player.name}</strong>

                  <span>
                    {selectedSuspects.includes(player.id) ? '選択中' : '未選択'}
                  </span>
                </button>
              ))}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={revealRevoteResult}
            disabled={selectedSuspects.length !== requiredVoteCount}
          >
            決選投票の結果を見る
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'result') {
    const minorityPlayers = sortedPlayers.filter((player) =>
      result?.minorityIds.includes(player.id)
    );

    const selectedPlayers = sortedPlayers.filter((player) =>
      result?.selectedIds.includes(player.id)
    );

    return (
      <div className="game-stack smart-werewolf-game">
        <section
          className={`screen-card smart-result-card ${
            result?.isMajorityWin ? 'majority' : 'minority'
          }`}
        >
          <p className="eyebrow">RESULT</p>

          <h2>
            {result?.isMajorityWin ? '多数派の勝利' : '少数派の勝利'}
          </h2>

          <div className="smart-result-summary">
            <p>
              少数派：
              <strong>
                {getAnswerSideLabel(minoritySide === 'correct')}
              </strong>
            </p>

            <p>
              正解は「{getCorrectAnswerLabel(question)}」でした。
            </p>
          </div>

          <div className="smart-result-grid">
            <div>
              <span>実際の少数派</span>

              <strong>
                {minorityPlayers.map((player) => player.name).join('、')}
              </strong>
            </div>

            <div>
              <span>投票で選んだ人</span>

              <strong>
                {selectedPlayers.map((player) => player.name).join('、')}
              </strong>
            </div>
          </div>

          <div className="button-row">
            <button
              type="button"
              className="primary-btn"
              onClick={() => startNewRound()}
            >
              もう一度遊ぶ
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={resetGame}
            >
              設定に戻る
            </button>
          </div>
        </section>
      </div>
    );
  }

  return null;
}

export { SmartWerewolfGame };
export default SmartWerewolfGame;

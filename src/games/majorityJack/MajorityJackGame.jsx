import { useEffect, useMemo, useState } from 'react';
import './MajorityJackGame.css';
import { majorityJackTopics } from './majorityJackTopics';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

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

function getMajorityOptions(votes) {
  const countMap = {};

  Object.values(votes).forEach((option) => {
    countMap[option] = (countMap[option] || 0) + 1;
  });

  const max = Math.max(...Object.values(countMap));

  return Object.entries(countMap)
    .filter(([, count]) => count === max)
    .map(([option]) => option);
}

export function MajorityJackGame({
  players: appPlayers = [],
  playerCount,
}) {
  const [screen, setScreen] = useState('setup');

  const initialPlayerNames = useMemo(() => {
    const count = Math.min(
      8,
      Math.max(3, Number(playerCount) || appPlayers.length || 4),
    );

    return Array.from({ length: count }, (_, index) => {
      const player = appPlayers[index];

      return player?.name?.trim() || `プレイヤー${index + 1}`;
    });
  }, [appPlayers, playerCount]);

  const [playerNames, setPlayerNames] = useState(initialPlayerNames);

  useEffect(() => {
    setPlayerNames(initialPlayerNames);
  }, [initialPlayerNames]);

  const [scores, setScores] = useState([]);
  const [round, setRound] = useState(1);
  const [topic, setTopic] = useState(null);
  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [firstVotes, setFirstVotes] = useState({});
  const [secondVotes, setSecondVotes] = useState({});
  const [timeLeft, setTimeLeft] = useState(TALK_TIME);
  const [resultData, setResultData] = useState(null);
  const [nextScreen, setNextScreen] = useState('firstVote');
  const [handoffText, setHandoffText] = useState('');

  const activePlayerName = playerNames[currentPlayer] || '';

  useEffect(() => {
    if (screen !== 'talk') return undefined;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);

          setCurrentPlayer(0);
          setNextScreen('secondVote');
          setHandoffText(`会話終了。次は${playerNames[0]}さんの2回目回答です`);
          setScreen('handoff');

          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [screen, playerNames]);

  function startGame() {
    const fixedNames = playerNames.map(
      (name, index) => name.trim() || `プレイヤー${index + 1}`,
    );

    const initialScores = fixedNames.map(() => 0);

    setPlayerNames(fixedNames);
    setScores(initialScores);

    startRound(1, fixedNames, initialScores);
  }

  function startRound(nextRound, nextNames = playerNames, nextScores = scores) {
    const nextTopic = shuffle(majorityJackTopics)[0];

    setRound(nextRound);
    setTopic(nextTopic);
    setScores(nextScores);

    setCurrentPlayer(0);
    setFirstVotes({});
    setSecondVotes({});
    setResultData(null);
    setTimeLeft(TALK_TIME);

    setNextScreen('firstVote');
    setHandoffText(`次は${nextNames[0]}さんの1回目回答です`);
    setScreen('roundIntro');
  }

  function goToNextPlayer(nextPlayerIndex, targetScreen, phaseLabel) {
    setCurrentPlayer(nextPlayerIndex);
    setNextScreen(targetScreen);
    setHandoffText(`次は${playerNames[nextPlayerIndex]}さんの${phaseLabel}です`);
    setScreen('handoff');
  }

  function handleFirstVote(option) {
    const nextVotes = {
      ...firstVotes,
      [currentPlayer]: option,
    };

    setFirstVotes(nextVotes);

    if (currentPlayer < playerNames.length - 1) {
      goToNextPlayer(currentPlayer + 1, 'firstVote', '1回目回答');
      return;
    }

    setCurrentPlayer(0);
    setTimeLeft(TALK_TIME);
    setScreen('talkIntro');
  }

  function handleSecondVote(option) {
    const nextVotes = {
      ...secondVotes,
      [currentPlayer]: option,
    };

    setSecondVotes(nextVotes);

    if (currentPlayer < playerNames.length - 1) {
      goToNextPlayer(currentPlayer + 1, 'secondVote', '2回目回答');
      return;
    }

    finishRound(nextVotes);
  }

  function finishRound(finalVotes) {
    const majorityOptions = getMajorityOptions(finalVotes);
    const isSingleMajority = majorityOptions.length === 1;
    const nextScores = [...scores];

    const playerResults = playerNames.map((name, index) => {
      const before = firstVotes[index];
      const after = finalVotes[index];
      const changed = before !== after;
      const inMajority = majorityOptions.includes(after);

      let gained = 0;
      let label = '孤立';

      if (inMajority) {
        gained += isSingleMajority ? 2 : 1;

        if (changed) {
          gained += 1;
          label = 'ジャック成功';
        } else {
          label = '維持成功';
        }
      } else {
        gained -= 1;
      }

      nextScores[index] += gained;

      return {
        player: name,
        before,
        after,
        gained,
        label,
        total: nextScores[index],
      };
    });

    setScores(nextScores);

    setResultData({
      majorityOptions,
      playerResults,
      finalVotes,
      scores: nextScores,
    });

    setScreen('result');
  }

  function nextRound() {
    if (round >= TOTAL_ROUNDS) {
      setScreen('final');
      return;
    }

    startRound(round + 1, playerNames, scores);
  }

  useGameSession({
    isSetup: screen === 'setup',
    isResult: screen === 'final',
    onEnd: () => setScreen('final'),
    onReplaySame: startGame,
    onReplaySettings: () => setScreen('setup'),
  });

  return (
    <div className="majority-jack-game">
      {screen === 'setup' && (
        <GameSetup
          title="マジョリティジャック"
          eyebrow="MAJORITY JACK"
          description="1回目の回答と会話後の2回目回答で、多数派に入ることを目指すゲームです。"
          playerNames={playerNames}
          onPlayerNamesChange={setPlayerNames}
          minPlayers={3}
          maxPlayers={8}
          onStart={startGame}
          startLabel="ゲーム開始"
        />
      )}

      {screen === 'roundIntro' && (
        <div className="screen-card">
          <p className="eyebrow">ROUND {round}</p>

          <h2>第{round}ラウンド</h2>

          <div className="mj-topic-box">
            <span>お題</span>
            <strong>{topic?.question}</strong>
          </div>

          <p className="mj-turn">{handoffText}</p>

          <div className="mj-score-row force-two-columns">
            {playerNames.map((name, index) => (
              <div key={`${name}-${index}`} className="mj-score-card">
                <span>{name}</span>
                <strong>{scores[index] || 0}点</strong>
              </div>
            ))}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={() => setScreen(nextScreen)}>
            開始
          </button>
        </div>
      )}

      {screen === 'handoff' && (
        <div className="screen-card">
          <p className="eyebrow">PASS THE PHONE</p>

          <h2>{handoffText}</h2>

          <p className="mj-sub">
            端末を次のプレイヤーに渡してからボタンを押してください。
          </p>

          <button type="button" className="primary-btn large-btn" onClick={() => setScreen(nextScreen)}>
            はじめる
          </button>
        </div>
      )}

      {(screen === 'firstVote' || screen === 'secondVote') && (
        <div className="screen-card">
          <p className="eyebrow">ROUND {round}</p>

          <h2>{topic?.question}</h2>

          <p className="mj-turn">
            {activePlayerName}さんの
            {screen === 'firstVote' ? '1回目回答' : '2回目回答'}
          </p>

          <p className="mj-sub">
            {screen === 'firstVote'
              ? '最初の直感で選んでください。回答はまだ公開されません。'
              : '会話を踏まえて、多数派に入りそうな選択肢を選んでください。'}
          </p>

          <div className="mj-option-grid force-two-columns">
            {topic?.options.map((option) => (
              <button
                key={option}
                type="button"
                className="mj-option-card"
                onClick={() =>
                  screen === 'firstVote' ? handleFirstVote(option) : handleSecondVote(option)
                }
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      )}

      {screen === 'talkIntro' && (
        <div className="screen-card">
          <p className="eyebrow">DISCUSSION READY</p>

          <h2>会話タイムに入ります</h2>

          <div className="mj-topic-box">
            <span>お題</span>
            <strong>{topic?.question}</strong>
          </div>

          <p className="mj-sub">
            1回目の回答は非公開です。本当と嘘を混ぜながら、多数派を探ってください。
          </p>

          <button type="button" className="primary-btn large-btn" onClick={() => setScreen('talk')}>
            90秒会話を始める
          </button>
        </div>
      )}

      {screen === 'talk' && (
        <div className="screen-card">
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
        </div>
      )}

      {screen === 'result' && resultData && (
        <div className="screen-card">
          <p className="eyebrow">RESULT</p>

          <h2>第{round}ラウンド結果</h2>

          <div className="mj-majority-box">
            <span>多数派</span>
            <strong>{resultData.majorityOptions.join(' / ')}</strong>
          </div>

          <div className="mj-result-list">
            {resultData.playerResults.map((result) => (
              <div key={result.player} className="mj-result-card">
                <strong>{result.player}</strong>
                <span>
                  {result.before} → {result.after}
                </span>
                <span>{result.label}</span>
                <small>
                  {result.gained >= 0 ? `+${result.gained}` : result.gained}点
                </small>
                <small>合計：{result.total}点</small>
              </div>
            ))}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={nextRound}>
            {round >= TOTAL_ROUNDS ? '最終結果へ' : '次ラウンド'}
          </button>
        </div>
      )}

      {screen === 'final' && (
        <div className="screen-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>

          <h2>最終順位</h2>

          <div className="mj-final-list">
            {playerNames
              .map((name, index) => ({
                name,
                score: scores[index],
              }))
              .sort((a, b) => b.score - a.score)
              .map((player, index) => (
                <div key={player.name} className="mj-final-card">
                  <strong>{index + 1}位</strong>
                  <span>{player.name}</span>
                  <small>{player.score}点</small>
                </div>
              ))}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={() => setScreen('setup')}>
            最初に戻る
          </button>
        </div>
      )}
    </div>
  );
}

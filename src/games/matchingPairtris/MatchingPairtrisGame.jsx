import { useMemo, useState } from 'react';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import { normalizeNames } from '../../utils/normalize';
import {
  MATCHING_PAIRTRIS_ROUND_COUNT,
  matchingPairtrisTopics,
  getMatchingPairtrisScore,
} from './matchingPairtrisData';
import './MatchingPairtrisGame.css';

const MIN_PLAYERS = 3;
const MAX_PLAYERS = 8;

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

function pickTopics() {
  return shuffle(matchingPairtrisTopics).slice(0, MATCHING_PAIRTRIS_ROUND_COUNT);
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

    return { ...group, matchCount, point };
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

function getRanking(players) {
  return [...players].sort((a, b) => b.score - a.score);
}

export function MatchingPairtrisGame({
  players: appPlayers = [],
  playerCount,
}) {
  const incomingNames = useMemo(
    () => buildIncomingNames(appPlayers, playerCount),
    [appPlayers, playerCount],
  );

  const [screen, setScreen] = useState('setup');
  const [setupPlayerNames, setSetupPlayerNames] = useState(incomingNames);

  const [players, setPlayers] = useState([]);
  const [topics, setTopics] = useState([]);
  const [round, setRound] = useState(1);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [roundResult, setRoundResult] = useState(null);

  const currentPlayer = players[currentPlayerIndex];
  const currentTopic = topics[round - 1];

  function startGame() {
    const names = normalizeNames(setupPlayerNames, setupPlayerNames.length);

    setPlayers(buildPlayers(names));
    setTopics(pickTopics());
    setRound(1);
    setCurrentPlayerIndex(0);
    setAnswers({});
    setCurrentAnswer('');
    setRoundResult(null);
    setScreen('handoff');
  }

  function submitAnswer() {
    if (!currentPlayer || !currentAnswer) return;

    const nextAnswers = {
      ...answers,
      [currentPlayer.id]: currentAnswer,
    };

    setAnswers(nextAnswers);
    setCurrentAnswer('');

    if (currentPlayerIndex >= players.length - 1) {
      const result = calculateRoundResult(players, nextAnswers);

      const nextPlayers = players.map((player) => {
        const playerResult = result.playerResults.find(
          (item) => item.playerId === player.id,
        );

        return {
          ...player,
          score: player.score + (playerResult?.point || 0),
        };
      });

      setPlayers(nextPlayers);
      setRoundResult(result);
      setScreen('roundReady');
      return;
    }

    setCurrentPlayerIndex((prev) => prev + 1);
    setScreen('handoff');
  }

  function showRoundResult() {
    setScreen('result');
  }

  function nextRound() {
    if (round >= MATCHING_PAIRTRIS_ROUND_COUNT) {
      setScreen('final');
      return;
    }

    setRound((prev) => prev + 1);
    setCurrentPlayerIndex(0);
    setAnswers({});
    setCurrentAnswer('');
    setRoundResult(null);
    setScreen('handoff');
  }

  function resetGame() {
    setScreen('setup');
    setSetupPlayerNames(incomingNames);
    setPlayers([]);
    setTopics([]);
    setRound(1);
    setCurrentPlayerIndex(0);
    setAnswers({});
    setCurrentAnswer('');
    setRoundResult(null);
  }

  useGameSession({
    isSetup: screen === 'setup',
    isResult: screen === 'final',
    onEnd: () => setScreen('final'),
    onReplaySame: startGame,
    onReplaySettings: resetGame,
  });

  if (screen === 'setup') {
    return (
      <GameSetup
        title="マッチングペアトリス"
        eyebrow="MATCHING PAIRTRIS"
        description="多数派すぎず、孤立もしない。ちょうどいい人数で回答を被らせるゲームです。"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={MIN_PLAYERS}
        maxPlayers={MAX_PLAYERS}
        onStart={startGame}
        startLabel="ゲーム開始"
      />
    );
  }

  if (screen === 'handoff') {
    return (
      <div className="matching-pairtris-game game-stack">
        <section className="screen-card pairtris-card pairtris-handoff-card">
          <p className="eyebrow">PASS THE PHONE</p>
          <h2>{currentPlayer?.name}さんの回答です</h2>

          <p className="pairtris-lead">
            他の人に見られないようにしてから回答画面へ進んでください。
          </p>

          <div className="pairtris-status-grid">
            <div>
              <span>ラウンド</span>
              <strong>{round} / {MATCHING_PAIRTRIS_ROUND_COUNT}</strong>
            </div>

            <div>
              <span>回答済み</span>
              <strong>{Object.keys(answers).length} / {players.length}</strong>
            </div>
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={() => setScreen('answer')}
          >
            回答する
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'answer') {
    return (
      <div className="matching-pairtris-game game-stack">
        <section className="screen-card pairtris-card">
          <p className="eyebrow">ROUND {round}</p>
          <h2>{currentPlayer?.name}</h2>

          <div className="pairtris-topic-box">
            <span>お題</span>
            <strong>{currentTopic?.question}</strong>
          </div>

          <div className="pairtris-option-grid">
            {currentTopic?.options?.map((option) => (
              <button
                key={option}
                type="button"
                className={[
                  'pairtris-option-card',
                  currentAnswer === option ? 'selected' : '',
                ].join(' ')}
                onClick={() => setCurrentAnswer(option)}
              >
                {option}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={submitAnswer}
            disabled={!currentAnswer}
          >
            この回答で決定
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'roundReady') {
    return (
      <div className="matching-pairtris-game game-stack">
        <section className="screen-card pairtris-card pairtris-handoff-card">
          <p className="eyebrow">ALL ANSWERED</p>
          <h2>全員の回答が揃いました</h2>

          <p className="pairtris-lead">
            回答を公開します。端末を全員に見える位置に置いてください。
          </p>

          <div className="pairtris-topic-box">
            <span>お題</span>
            <strong>{currentTopic?.question}</strong>
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={showRoundResult}
          >
            結果を見る
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'result') {
    return (
      <div className="matching-pairtris-game game-stack">
        <section className="screen-card pairtris-card">
          <p className="eyebrow">ROUND RESULT</p>
          <h2>第{round}ラウンド結果</h2>

          <div className="pairtris-topic-box">
            <span>お題</span>
            <strong>{currentTopic?.question}</strong>
          </div>

          <div className="pairtris-group-list">
            {roundResult?.groups.map((group) => (
              <div key={group.answer} className="pairtris-group-card">
                <div>
                  <strong>{group.answer}</strong>
                  <span>{group.matchCount}人一致</span>
                </div>

                <em>
                  {group.point > 0 ? '+' : ''}
                  {group.point}点
                </em>

                <small>{group.players.map((player) => player.name).join('・')}</small>
              </div>
            ))}
          </div>

          <div className="pairtris-score-list">
            {getRanking(players).map((player, index) => (
              <div key={player.id} className="pairtris-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={nextRound}
          >
            {round >= MATCHING_PAIRTRIS_ROUND_COUNT ? '最終結果へ' : '次のラウンド'}
          </button>
        </section>
      </div>
    );
  }

  if (screen === 'final') {
    const ranking = getRanking(players);
    const topScore = ranking[0]?.score ?? 0;
    const winners = ranking.filter((player) => player.score === topScore);

    return (
      <div className="matching-pairtris-game game-stack">
        <section className="screen-card pairtris-card pairtris-final-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="pairtris-winner-box">
            <span>優勝</span>
            <strong>{winners.map((player) => player.name).join('、')}</strong>
            <p>{topScore}点</p>
          </div>

          <div className="pairtris-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="pairtris-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button type="button" className="primary-btn" onClick={startGame}>
              もう一度遊ぶ
            </button>

            <button type="button" className="secondary-btn" onClick={resetGame}>
              設定へ戻る
            </button>
          </div>
        </section>
      </div>
    );
  }

  return null;
}

export default MatchingPairtrisGame;

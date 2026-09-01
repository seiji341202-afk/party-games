import { useMemo, useState } from 'react';
import './RankingDraftGame.css';
import { rankingDraftTopics } from './rankingDraftTopics';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

const TOTAL_ROUNDS = 4;

const SCORE_TABLE = {
  1: 5,
  2: 3,
  3: 2,
};

function shuffle(array) {
  const copied = [...array];

  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }

  return copied;
}

function getOptionCount(playerCount) {
  return playerCount === 3 ? playerCount + 2 : playerCount + 3;
}

export function RankingDraftGame({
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

  const [round, setRound] = useState(1);
  const [topic, setTopic] = useState(null);
  const [options, setOptions] = useState([]);
  const [scores, setScores] = useState([]);

  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [draftSelections, setDraftSelections] = useState({});
  const [confirmedDrafts, setConfirmedDrafts] = useState({});
  const [draftQueue, setDraftQueue] = useState([]);
  const [draftNotice, setDraftNotice] = useState('');

  const [voteSelections, setVoteSelections] = useState({});
  const [voteQueue, setVoteQueue] = useState([]);

  const [nextScreen, setNextScreen] = useState('draft');
  const [handoffText, setHandoffText] = useState('');
  const [resultData, setResultData] = useState(null);

  const activePlayerIndex =
    screen === 'draft'
      ? draftQueue[currentPlayer]
      : screen === 'vote'
      ? voteQueue[currentPlayer]
      : currentPlayer;

  const activePlayerName = playerNames[activePlayerIndex] || '';

  const availableDraftOptions = useMemo(() => {
    const used = Object.values(confirmedDrafts);
    return options.filter((option) => !used.includes(option));
  }, [options, confirmedDrafts]);

  function startGame() {
    const trimmedNames = playerNames.map(
      (name, index) => name.trim() || `プレイヤー${index + 1}`,
    );

    const initialScores = trimmedNames.map(() => 0);

    setPlayerNames(trimmedNames);
    setScores(initialScores);
    startRound(1, trimmedNames, initialScores);
  }

  function startRound(nextRound, nextNames = playerNames, nextScores = scores) {
    const randomTopic = shuffle(rankingDraftTopics)[0];
    const optionCount = getOptionCount(nextNames.length);
    const selectedOptions = shuffle(randomTopic.options).slice(0, optionCount);

    setRound(nextRound);
    setTopic(randomTopic);
    setOptions(selectedOptions);
    setScores(nextScores);

    setCurrentPlayer(0);
    setDraftSelections({});
    setConfirmedDrafts({});
    setDraftQueue(nextNames.map((_, index) => index));
    setDraftNotice('');

    setVoteSelections({});
    setVoteQueue([]);
    setResultData(null);

    setNextScreen('draft');
    setHandoffText(`次は${nextNames[0]}さんの指名です`);
    setScreen('roundIntro');
  }

  function goToNextPlayer(nextPlayerPosition, queue, targetScreen, phaseLabel) {
    const nextPlayerIndex = queue[nextPlayerPosition];
    setCurrentPlayer(nextPlayerPosition);
    setNextScreen(targetScreen);
    setHandoffText(`次は${playerNames[nextPlayerIndex]}さんの${phaseLabel}です`);
    setScreen('handoff');
  }

  function handleDraftSelect(option) {
    const playerIndex = draftQueue[currentPlayer];

    const nextDrafts = {
      ...draftSelections,
      [playerIndex]: option,
    };

    setDraftSelections(nextDrafts);

    if (currentPlayer < draftQueue.length - 1) {
      goToNextPlayer(currentPlayer + 1, draftQueue, 'draft', '指名');
      return;
    }

    resolveDraft(nextDrafts);
  }

  function resolveDraft(allDrafts) {
    const groups = {};

    Object.entries(allDrafts).forEach(([playerIndex, option]) => {
      if (!groups[option]) {
        groups[option] = [];
      }

      groups[option].push(Number(playerIndex));
    });

    const nextConfirmed = {
      ...confirmedDrafts,
    };

    const retryPlayers = [];
    const conflictedTexts = [];

    Object.entries(groups).forEach(([option, players]) => {
      if (players.length === 1) {
        nextConfirmed[players[0]] = option;
      } else {
        retryPlayers.push(...players);
        conflictedTexts.push(
          `「${option}」で ${players.map((index) => playerNames[index]).join('・')} が被りました`,
        );
      }
    });

    setConfirmedDrafts(nextConfirmed);

    if (retryPlayers.length > 0) {
      const retryDrafts = { ...allDrafts };

      retryPlayers.forEach((player) => {
        delete retryDrafts[player];
      });

      setDraftSelections(retryDrafts);
      setDraftQueue(retryPlayers);
      setCurrentPlayer(0);

      setDraftNotice(
        `${conflictedTexts.join(' / ')}。被った人だけで、残り候補から再指名します。`,
      );

      setScreen('draftConflict');
      return;
    }

    const nextVoteQueue = playerNames.map((_, index) => index);

    setVoteQueue(nextVoteQueue);
    setCurrentPlayer(0);
    setNextScreen('vote');
    setHandoffText(`ドラフト完了。次は${playerNames[0]}さんの順位予想です`);
    setScreen('handoff');
  }

  function getPlayerVote(playerIndex) {
    return voteSelections[playerIndex] || [];
  }

  function handleVote(option) {
    const playerIndex = voteQueue[currentPlayer];
    const currentVotes = getPlayerVote(playerIndex);

    if (currentVotes.includes(option)) {
      const nextVotes = currentVotes.filter((vote) => vote !== option);

      setVoteSelections((prev) => ({
        ...prev,
        [playerIndex]: nextVotes,
      }));

      return;
    }

    if (currentVotes.length >= 3) {
      return;
    }

    if (currentVotes.length === 0 && confirmedDrafts[playerIndex] === option) {
      window.alert('自分の候補は1位にできません。2位・3位には選べます。');
      return;
    }

    const nextVotes = [...currentVotes, option];

    setVoteSelections((prev) => ({
      ...prev,
      [playerIndex]: nextVotes,
    }));
  }

  function confirmVote() {
    const playerIndex = voteQueue[currentPlayer];
    const currentVotes = getPlayerVote(playerIndex);

    if (currentVotes.length !== 3) {
      window.alert('1位・2位・3位をすべて選んでください');
      return;
    }

    if (currentPlayer < voteQueue.length - 1) {
      goToNextPlayer(currentPlayer + 1, voteQueue, 'vote', '順位予想');
      return;
    }

    finishVoting(voteSelections);
  }

  function getVoteLabel(option, playerIndex) {
    const votes = getPlayerVote(playerIndex);
    const index = votes.indexOf(option);

    if (index === -1) return null;
    if (index === 0) return '1st';
    if (index === 1) return '2nd';
    return '3rd';
  }

  function finishVoting(allVotes) {
    const pointMap = {};

    options.forEach((option) => {
      pointMap[option] = 0;
    });

    Object.values(allVotes).forEach((votes) => {
      votes.forEach((option, index) => {
        if (index === 0) pointMap[option] += 3;
        if (index === 1) pointMap[option] += 2;
        if (index === 2) pointMap[option] += 1;
      });
    });

    const sorted = [...options].sort((a, b) => pointMap[b] - pointMap[a]);
    const ranking = [];
    let currentRank = 1;

    sorted.forEach((option, index) => {
      if (index > 0 && pointMap[option] < pointMap[sorted[index - 1]]) {
        currentRank = index + 1;
      }

      ranking.push({
        option,
        points: pointMap[option],
        rank: currentRank,
        draftedBy: playerNames.filter((_, playerIndex) => confirmedDrafts[playerIndex] === option),
      });
    });

    const roundMultiplier = round === 4 ? 2 : 1;
    const nextScores = [...scores];

    const playerResults = playerNames.map((name, index) => {
      const drafted = confirmedDrafts[index];
      const result = ranking.find((item) => item.option === drafted);
      const baseScore = SCORE_TABLE[result?.rank] || 0;
      const gained = baseScore * roundMultiplier;

      nextScores[index] += gained;

      return {
        player: name,
        drafted,
        rank: result?.rank || '-',
        gained,
        total: nextScores[index],
      };
    });

    setScores(nextScores);

    setResultData({
      ranking,
      playerResults,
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
    <div className="ranking-draft-game">
      {screen === 'setup' && (
        <GameSetup
          title="ランキングドラフト"
          eyebrow="RANKING DRAFT"
          description="候補をドラフトして、全員の順位予想で得点を競うゲームです。"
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

          <div className="ranking-topic-box">
            <span>お題</span>
            <strong>{topic?.question}</strong>
          </div>

          <p className="ranking-turn">{handoffText}</p>

          <div className="ranking-score-row force-two-columns">
            {playerNames.map((name, index) => (
              <div key={`${name}-${index}`} className="ranking-score-card">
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

          <p className="ranking-sub">
            端末を次のプレイヤーに渡してからボタンを押してください。
          </p>

          <button type="button" className="primary-btn large-btn" onClick={() => setScreen(nextScreen)}>
            はじめる
          </button>
        </div>
      )}

      {screen === 'draftConflict' && (
        <div className="screen-card">
          <p className="eyebrow">DRAFT CONFLICT</p>
          <h2>指名が被りました</h2>

          <div className="ranking-topic-box">
            <span>状況</span>
            <strong>{draftNotice}</strong>
          </div>

          <div className="ranking-result-list">
            {Object.entries(confirmedDrafts).map(([playerIndex, option]) => (
              <div key={playerIndex} className="ranking-result-card">
                <strong>確定</strong>
                <span>{playerNames[Number(playerIndex)]}</span>
                <small>{option}</small>
              </div>
            ))}
          </div>

          <p className="ranking-turn">
            次は{playerNames[draftQueue[0]]}さんの再指名です
          </p>

          <button type="button" className="primary-btn large-btn" onClick={() => setScreen('draft')}>
            再指名へ
          </button>
        </div>
      )}

      {screen === 'draft' && (
        <div className="screen-card">
          <p className="eyebrow">ROUND {round}</p>
          <h2>{topic?.question}</h2>

          {draftNotice ? <p className="ranking-sub">{draftNotice}</p> : null}

          <p className="ranking-turn">{activePlayerName}さんの指名です</p>

          <div
            className="ranking-option-grid force-two-columns"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            }}
          >
            {availableDraftOptions.map((option) => (
              <button
                key={option}
                type="button"
                className="ranking-option-card"
                onClick={() => handleDraftSelect(option)}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      )}

      {screen === 'vote' && (
        <div className="screen-card">
          <p className="eyebrow">ROUND {round}</p>
          <h2>{topic?.question}</h2>

          <div className="ranking-score-row force-two-columns">
            {playerNames.map((name, index) => (
              <div
                key={`${name}-${index}`}
                className={[
                  'ranking-score-card',
                  activePlayerIndex === index ? 'active' : '',
                ].join(' ')}
              >
                <span>{name}</span>
                <strong>{scores[index] || 0}点</strong>
              </div>
            ))}
          </div>

          <p className="ranking-turn">{activePlayerName}さんの順位予想</p>

          <p className="ranking-sub">
            1位→2位→3位の順でタップ。同じ候補をもう一度タップすると解除できます。
          </p>

          <div
            className="ranking-option-grid force-two-columns"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            }}
          >
            {options.map((option) => {
              const label = getVoteLabel(option, activePlayerIndex);

              return (
                <button
                  key={option}
                  type="button"
                  className={['ranking-option-card', label ? 'selected' : ''].join(' ')}
                  onClick={() => handleVote(option)}
                >
                  {label ? <div className="ranking-rank-label">{label}</div> : null}
                  {option}
                </button>
              );
            })}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={confirmVote}>
            順位予想を確定させる
          </button>
        </div>
      )}

      {screen === 'result' && resultData && (
        <div className="screen-card">
          <p className="eyebrow">ROUND RESULT</p>
          <h2>第{round}ラウンド結果</h2>

          <div
            className="ranking-player-result"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '12px',
            }}
          >
            {resultData.ranking.map((item) => (
              <div key={item.option} className="ranking-result-card">
                <strong>{item.rank}位</strong>
                <span>{item.option}</span>
                <small>{item.points}票</small>
              </div>
            ))}
          </div>

          <div className="ranking-player-result">
            {resultData.playerResults.map((item) => (
              <div key={item.player} className="ranking-player-card">
                <strong>{item.player}</strong>
                <span>獲得：{item.drafted}</span>
                <span>順位：{item.rank}位</span>
                <small>+{item.gained}点</small>
                <small>合計：{item.total}点</small>
              </div>
            ))}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={nextRound}>
            {round >= 4 ? '最終結果へ' : '次のラウンド'}
          </button>
        </div>
      )}

      {screen === 'final' && (
        <div className="screen-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="ranking-final-list">
            {playerNames
              .map((name, index) => ({
                name,
                score: scores[index],
              }))
              .sort((a, b) => b.score - a.score)
              .map((player, index) => (
                <div key={player.name} className="ranking-final-card">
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

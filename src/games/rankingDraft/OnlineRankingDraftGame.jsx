import { useMemo } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import { rankingDraftTopics } from './rankingDraftTopics';
import './RankingDraftGame.css';

const RULE_IMAGE_PATH = '/rules/ranking-draft-1.png';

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

function getMyPlayer(room, playerId) {
  return (room?.players || []).find((player) => player.id === playerId);
}

function calculateRankingResult({ options, voteSelections }) {
  const pointMap = {};

  options.forEach((option) => {
    pointMap[option] = 0;
  });

  Object.values(voteSelections).forEach((votes) => {
    if (!Array.isArray(votes)) return;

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
    });
  });

  return ranking;
}

export function OnlineRankingDraftGame({
  roomId,
  room,
  playerId,
}) {
  const players = room?.players || [];
  const gameData = room?.rankingDraft || {};

  const phase = gameData.phase || 'waiting';
  const round = gameData.round || 1;
  const topic = gameData.topic || null;
  const options = gameData.options || [];
  const scores = gameData.scores || {};
  const confirmedDrafts = gameData.confirmedDrafts || {};
  const draftSelections = gameData.draftSelections || {};
  const voteSelections = gameData.voteSelections || {};

  const myPlayer = getMyPlayer(room, playerId);
  const isHost = room?.hostId === playerId;

  const myDraft = myPlayer && confirmedDrafts[myPlayer.id];
  const myVote = voteSelections[myPlayer?.id] || [];

  const availableDraftOptions = useMemo(() => {
    const used = Object.values(confirmedDrafts);

    return options.filter((option) => !used.includes(option));
  }, [options, confirmedDrafts]);

  const draftCount = Object.keys(confirmedDrafts).length;

  const completedVoteCount = players.filter((player) => {
    const votes = voteSelections[player.id];
    return Array.isArray(votes) && votes.length === 3;
  }).length;

  const allDrafted = players.length > 0 && draftCount >= players.length;
  const allVoted = players.length > 0 && completedVoteCount >= players.length;

  const rankingResult = useMemo(() => {
    if (options.length === 0) return [];

    return calculateRankingResult({
      options,
      voteSelections,
    });
  }, [options, voteSelections]);

  async function startGame() {
    if (!isHost) return;

    const randomTopic = shuffle(rankingDraftTopics)[0];
    const optionCount = getOptionCount(players.length);
    const selectedOptions = shuffle(randomTopic.options).slice(0, optionCount);

    const initialScores = {};

    players.forEach((player) => {
      initialScores[player.id] = 0;
    });

    await updateRoomState(roomId, {
      status: 'playing',

      rankingDraft: {
        phase: 'draft',
        round: 1,
        topic: randomTopic,
        options: selectedOptions,
        scores: initialScores,
        confirmedDrafts: {},
        draftSelections: {},
        voteSelections: {},
      },

      state: {
        ...(room?.state || {}),
        text: 'ランキングドラフト開始',
        selectedGameTitle: 'ランキングドラフト',
        updatedAt: Date.now(),
      },
    });
  }

  async function submitDraft(option) {
    if (!myPlayer || myDraft) return;

    const nextDrafts = {
      ...draftSelections,
      [myPlayer.id]: option,
    };

    const groups = {};

    Object.entries(nextDrafts).forEach(([player, selected]) => {
      if (!groups[selected]) {
        groups[selected] = [];
      }

      groups[selected].push(player);
    });

    const confirmed = {
      ...confirmedDrafts,
    };

    const retryPlayers = [];

    Object.entries(groups).forEach(([optionName, ids]) => {
      if (ids.length === 1) {
        confirmed[ids[0]] = optionName;
      } else {
        retryPlayers.push(...ids);
      }
    });

    retryPlayers.forEach((id) => {
      delete confirmed[id];
    });

    await updateRoomState(roomId, {
      rankingDraft: {
        ...gameData,
        draftSelections: nextDrafts,
        confirmedDrafts: confirmed,
      },

      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} が指名しました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function startVotePhase() {
    if (!isHost || !allDrafted) return;

    await updateRoomState(roomId, {
      rankingDraft: {
        ...gameData,
        phase: 'vote',
      },

      state: {
        ...(room?.state || {}),
        text: '順位予想開始',
        updatedAt: Date.now(),
      },
    });
  }

  async function toggleVote(option) {
    if (!myPlayer) return;

    const current = voteSelections[myPlayer.id] || [];

    if (current.includes(option)) {
      const next = current.filter((item) => item !== option);

      await updateRoomState(roomId, {
        rankingDraft: {
          ...gameData,
          voteSelections: {
            ...voteSelections,
            [myPlayer.id]: next,
          },
        },
      });

      return;
    }

    if (current.length >= 3) return;

    if (current.length === 0 && myDraft === option) {
      window.alert('自分の候補は1位にできません');
      return;
    }

    const next = [...current, option];

    await updateRoomState(roomId, {
      rankingDraft: {
        ...gameData,
        voteSelections: {
          ...voteSelections,
          [myPlayer.id]: next,
        },
      },
    });
  }

  async function revealResult() {
    if (!isHost || !allVoted || rankingResult.length === 0) return;

    const nextScores = { ...scores };

    players.forEach((player) => {
      const drafted = confirmedDrafts[player.id];

      const result = rankingResult.find((item) => item.option === drafted);

      const base = SCORE_TABLE[result?.rank] || 0;
      const gained = round === 4 ? base * 2 : base;

      nextScores[player.id] = (nextScores[player.id] || 0) + gained;
    });

    await updateRoomState(roomId, {
      rankingDraft: {
        ...gameData,
        phase: 'result',
        scores: nextScores,
      },

      state: {
        ...(room?.state || {}),
        text: '結果表示',
        updatedAt: Date.now(),
      },
    });
  }

  async function nextRound() {
    if (!isHost) return;

    if (round >= TOTAL_ROUNDS) {
      await updateRoomState(roomId, {
        rankingDraft: {
          ...gameData,
          phase: 'final',
        },
      });

      return;
    }

    const randomTopic = shuffle(rankingDraftTopics)[0];
    const optionCount = getOptionCount(players.length);
    const selectedOptions = shuffle(randomTopic.options).slice(0, optionCount);

    await updateRoomState(roomId, {
      rankingDraft: {
        ...gameData,
        phase: 'draft',
        round: round + 1,
        topic: randomTopic,
        options: selectedOptions,
        confirmedDrafts: {},
        draftSelections: {},
        voteSelections: {},
      },

      state: {
        ...(room?.state || {}),
        text: `第${round + 1}ラウンド開始`,
        updatedAt: Date.now(),
      },
    });
  }

  function getVoteLabel(option) {
    const index = myVote.indexOf(option);

    if (index === -1) return null;
    if (index === 0) return '1st';
    if (index === 1) return '2nd';

    return '3rd';
  }

  if (!myPlayer) {
    return null;
  }

  const returnToSettings = () => updateRoomState(roomId, {
    rankingDraft: { ...gameData, phase: 'waiting' },
  });

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'final',
    onEnd: () => updateRoomState(roomId, { rankingDraft: { ...gameData, phase: 'final' } }),
    onReplaySame: startGame,
    onReplaySettings: returnToSettings,
  });

  if (phase === 'waiting') {
    return (
      <div className="ranking-draft-game">
        <section className="screen-card">
          <p className="eyebrow">
            ONLINE RANKING DRAFT
          </p>

          <h2>
            ランキングドラフト
          </h2>

          <div className="ranking-score-row force-two-columns">
            <div className="ranking-score-card">
              <span>参加人数</span>

              <strong>
                {players.length}
              </strong>
            </div>

            <div className="ranking-score-card">
              <span>あなた</span>

              <strong>
                {myPlayer.name}
              </strong>
            </div>
          </div>

          <div className="ae-online-rule-box">
            <img
              src={RULE_IMAGE_PATH}
              alt="ランキングドラフト ルール"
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
            <p className="ranking-turn">
              ホストが開始するまで待ってください
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'draft') {
    return (
      <div className="ranking-draft-game">
        <section className="screen-card">
          <p className="eyebrow">
            ROUND {round}
          </p>

          <h2>
            {topic?.question}
          </h2>

          <div className="ranking-score-row force-two-columns">
            <div className="ranking-score-card">
              <span>指名済み</span>

              <strong>
                {draftCount}/{players.length}
              </strong>
            </div>

            <div className="ranking-score-card">
              <span>あなた</span>

              <strong>
                {myDraft ? '指名済み' : '未指名'}
              </strong>
            </div>
          </div>

          {myDraft ? (
            <div className="ranking-topic-box">
              <span>あなたの候補</span>

              <strong>{myDraft}</strong>
            </div>
          ) : (
            <div className="ranking-option-grid force-two-columns">
              {availableDraftOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="ranking-option-card"
                  onClick={() => submitDraft(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          {isHost && allDrafted ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startVotePhase}
            >
              順位予想へ
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'vote') {
    return (
      <div className="ranking-draft-game">
        <section className="screen-card">
          <p className="eyebrow">
            ROUND {round}
          </p>

          <h2>
            {topic?.question}
          </h2>

          <div className="ranking-score-row force-two-columns">
            <div className="ranking-score-card">
              <span>投票完了</span>

              <strong>
                {completedVoteCount}/{players.length}
              </strong>
            </div>

            <div className="ranking-score-card">
              <span>あなた</span>

              <strong>
                {myVote.length}/3
              </strong>
            </div>
          </div>

          <p className="ranking-sub">
            同じ候補を再タップすると解除されます。3つ選んだ時点で投票完了です。
          </p>

          <div className="ranking-option-grid force-two-columns">
            {options.map((option) => {
              const label = getVoteLabel(option);

              return (
                <button
                  key={option}
                  type="button"
                  className={[
                    'ranking-option-card',
                    label ? 'selected' : '',
                  ].join(' ')}
                  onClick={() => toggleVote(option)}
                >
                  {label ? (
                    <div className="ranking-rank-label">
                      {label}
                    </div>
                  ) : null}

                  {option}
                </button>
              );
            })}
          </div>

          {isHost && allVoted ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={revealResult}
            >
              結果表示
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    return (
      <div className="ranking-draft-game">
        <section className="screen-card">
          <p className="eyebrow">
            RESULT
          </p>

          <h2>
            第{round}ラウンド結果
          </h2>

          <div
            className="ranking-player-result"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '12px',
            }}
          >
            {rankingResult.map((item) => (
              <div
                key={item.option}
                className="ranking-result-card"
              >
                <strong>
                  {item.rank}位
                </strong>

                <span>
                  {item.option}
                </span>

                <small>
                  {item.points}票
                </small>
              </div>
            ))}
          </div>

          <div className="ranking-player-result">
            {players.map((player) => {
              const drafted = confirmedDrafts[player.id];

              const result = rankingResult.find(
                (item) => item.option === drafted,
              );

              const gained = SCORE_TABLE[result?.rank] || 0;

              return (
                <div
                  key={player.id}
                  className="ranking-player-card"
                >
                  <strong>
                    {player.name}
                  </strong>

                  <span>
                    獲得：{drafted}
                  </span>

                  <span>
                    順位：{result?.rank || '-'}位
                  </span>

                  <small>
                    +{round === 4 ? gained * 2 : gained}点
                  </small>

                  <small>
                    合計：{scores[player.id] || 0}点
                  </small>
                </div>
              );
            })}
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
            <p className="ranking-turn">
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
      <div className="ranking-draft-game">
        <section className="screen-card">
          <p className="eyebrow">
            FINAL RESULT
          </p>

          <h2>最終順位</h2>

          <div className="ranking-final-list">
            {ranking.map((player, index) => (
              <div
                key={player.id}
                className="ranking-final-card"
              >
                <strong>
                  {index + 1}位
                </strong>

                <span>
                  {player.name}
                </span>

                <small>
                  {player.score}点
                </small>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return null;
}

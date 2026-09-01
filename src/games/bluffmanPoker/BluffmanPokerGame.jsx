import { useEffect, useMemo, useState } from 'react';
import './BluffmanPokerGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import {
  normalizeNames,
  parseWholeNumber,
} from '../../utils/normalize';

const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function buildIncomingNames(appPlayers = [], playerCount) {
  const parsedCount = Number(playerCount);
  const fallbackCount = appPlayers.length || 4;
  const count = Math.min(
    6,
    Math.max(3, Number.isInteger(parsedCount) ? parsedCount : fallbackCount)
  );

  return Array.from({ length: count }, (_, index) => {
    const name = appPlayers[index]?.name?.trim();
    return name || `プレイヤー${index + 1}`;
  });
}

function rankToValue(rank) {
  if (rank === 'A') return 1;
  if (rank === 'J') return 11;
  if (rank === 'Q') return 12;
  if (rank === 'K') return 13;
  if (rank === 'JOKER') return 14;
  return Number(rank);
}

function isJoker(card) {
  return card?.rank === 'JOKER';
}

function getCardColor(card) {
  if (isJoker(card)) return 'joker';
  return ['♥', '♦'].includes(card.suit) ? 'red' : 'black';
}

function buildDeck() {
  const deck = [];

  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({
        id: `${suit}-${rank}-${Math.random().toString(36).slice(2, 8)}`,
        suit,
        rank,
        value: rankToValue(rank),
        isJoker: false,
      });
    }
  }

  deck.push(
    {
      id: `joker-red-${Math.random().toString(36).slice(2, 8)}`,
      suit: '★',
      rank: 'JOKER',
      value: rankToValue('JOKER'),
      isJoker: true,
      jokerColor: 'red',
    },
    {
      id: `joker-black-${Math.random().toString(36).slice(2, 8)}`,
      suit: '★',
      rank: 'JOKER',
      value: rankToValue('JOKER'),
      isJoker: true,
      jokerColor: 'black',
    }
  );

  return shuffle(deck);
}

function shuffle(array) {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function drawOne(deck) {
  let nextDeck = [...deck];

  if (nextDeck.length === 0) {
    nextDeck = buildDeck();
  }

  const [card, ...rest] = nextDeck;

  return {
    card,
    deck: rest,
  };
}

function validateSettings(playerCountText) {
  const playerCount = parseWholeNumber(playerCountText);

  if (playerCount === null) {
    return {
      ok: false,
      message: 'プレイヤー人数を入力してください。',
    };
  }

  if (playerCount < 3 || playerCount > 6) {
    return {
      ok: false,
      message: 'プレイヤー人数は3人以上6人以下で入力してください。',
    };
  }

  return {
    ok: true,
    playerCount,
    message: '',
  };
}

function buildPlayers(playerNames) {
  return playerNames.map((name, index) => ({
    id: index + 1,
    name,
    score: 0,
    card: null,
    changeLeft: 2,
    decision: 'playing',
    hasCheckedCard: false,
  }));
}

function freshRound(prev) {
  let deck = [...prev.deck];

  if (deck.length < prev.players.length) {
    deck = buildDeck();
  }

  const players = prev.players.map((player) => {
    const result = drawOne(deck);
    deck = result.deck;

    return {
      ...player,
      card: result.card,
      changeLeft: 2,
      decision: 'playing',
      hasCheckedCard: false,
    };
  });

  return {
    ...prev,
    players,
    deck,
    round: prev.round + 1,
    currentPlayerIndex: 0,
    selectedActionPlayerId: null,
    result: null,
    winners: [],
    phase: 'handoff',
  };
}

function buildInitialGame(playerNames) {
  const players = buildPlayers(playerNames);

  return freshRound({
    phase: 'handoff',
    players,
    deck: buildDeck(),
    round: 0,
    currentPlayerIndex: 0,
    selectedActionPlayerId: null,
    result: null,
    winners: [],
  });
}

function getNextCardCheckIndex(players, currentIndex) {
  for (let step = 1; step <= players.length; step += 1) {
    const index = (currentIndex + step) % players.length;

    if (players[index]?.card && !players[index].hasCheckedCard) {
      return index;
    }
  }

  return -1;
}

function getBattlePlayers(players) {
  return players.filter((player) => player.decision !== 'fold');
}

function getBattleStrength(card, hasJokerInBattle) {
  if (!card) return 0;

  if (isJoker(card)) return 14;

  if (card.rank === 'A') {
    return hasJokerInBattle ? 15 : 1;
  }

  return card.value;
}

function getStrengthLabel(card, hasJokerInBattle) {
  if (!card) return '';

  if (isJoker(card)) return 'JOKER';
  if (card.rank === 'A' && hasJokerInBattle) return 'A（対JOKER最強）';
  if (card.rank === 'A') return 'A（最弱）';

  return card.rank;
}

function applyScoreChanges(players, changes) {
  return players.map((player) => {
    const change = changes.find((item) => item.playerId === player.id);

    return {
      ...player,
      score: player.score + (change?.diff ?? 0),
    };
  });
}

function resolveRound(players) {
  const battlePlayers = getBattlePlayers(players);

  if (battlePlayers.length === 0) {
    return {
      title: '全員降りました',
      description: 'このラウンドは無効です。得点変動はありません。',
      winners: [],
      changes: players.map((player) => ({
        playerId: player.id,
        playerName: player.name,
        diff: 0,
        reason: '全員降りたため変動なし',
      })),
      updatedPlayers: players,
      hasJokerInBattle: false,
    };
  }

  if (battlePlayers.length === 1) {
    const winner = battlePlayers[0];

    const changes = players.map((player) => {
      if (player.id === winner.id) {
        return {
          playerId: player.id,
          playerName: player.name,
          diff: 1,
          reason: '不戦勝',
        };
      }

      return {
        playerId: player.id,
        playerName: player.name,
        diff: 0,
        reason: '降りたため変動なし',
      };
    });

    return {
      title: `不戦勝：${winner.name}`,
      description: '1人だけが勝負に残りました。',
      winners: [winner],
      changes,
      updatedPlayers: applyScoreChanges(players, changes),
      hasJokerInBattle: isJoker(winner.card),
    };
  }

  const hasJokerInBattle = battlePlayers.some((player) => isJoker(player.card));
  const maxStrength = Math.max(
    ...battlePlayers.map((player) => getBattleStrength(player.card, hasJokerInBattle))
  );

  const winners = battlePlayers.filter(
    (player) => getBattleStrength(player.card, hasJokerInBattle) === maxStrength
  );

  const changes = players.map((player) => {
    if (player.decision === 'fold') {
      return {
        playerId: player.id,
        playerName: player.name,
        diff: 0,
        reason: '降りたため変動なし',
      };
    }

    if (winners.some((winner) => winner.id === player.id)) {
      return {
        playerId: player.id,
        playerName: player.name,
        diff: 1,
        reason: getStrengthLabel(player.card, hasJokerInBattle),
      };
    }

    return {
      playerId: player.id,
      playerName: player.name,
      diff: -1,
      reason: '勝負に敗北',
    };
  });

  const description = hasJokerInBattle
    ? 'JOKERが場に出たため、Aは特別にJOKERより強い最強カードとして判定します。Aがない場合はJOKERが最強です。'
    : 'JOKERが場にないため、Aは通常通り最弱として判定します。';

  return {
    title:
      winners.length === 1
        ? `勝者：${winners[0].name}`
        : `同点勝者：${winners.map((player) => player.name).join('・')}`,
    description,
    winners,
    changes,
    updatedPlayers: applyScoreChanges(players, changes),
    hasJokerInBattle,
  };
}

function CardFace({ card, small = false }) {
  if (!card) return null;

  if (isJoker(card)) {
    return (
      <div className={`bluffman-card joker ${small ? 'small' : ''}`}>
        <span className="bluffman-card-corner top">
          <strong>J</strong>
          <span>★</span>
        </span>
        <strong className="bluffman-card-main joker-main">JOKER</strong>
        <span className="bluffman-card-suit">★</span>
        <span className="bluffman-card-corner bottom">
          <strong>J</strong>
          <span>★</span>
        </span>
      </div>
    );
  }

  return (
    <div className={`bluffman-card ${getCardColor(card)} ${small ? 'small' : ''}`}>
      <span className="bluffman-card-corner top">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </span>
      <strong className="bluffman-card-main">{card.rank}</strong>
      <span className="bluffman-card-suit">{card.suit}</span>
      <span className="bluffman-card-corner bottom">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </span>
    </div>
  );
}

function StatCard({ label, value, note }) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {note ? <span className="stat-note">{note}</span> : null}
    </div>
  );
}

function ScoreChangeText({ change }) {
  if (change.diff > 0) return `+${change.diff}`;
  if (change.diff < 0) return `${change.diff}`;
  return '±0';
}

function getPlayerChange(changes, playerId) {
  return changes.find((change) => change.playerId === playerId) ?? null;
}

export function BluffmanPokerGame({ players: appPlayers = [], playerCount }) {
  const incomingNames = useMemo(
    () => buildIncomingNames(appPlayers, playerCount),
    [appPlayers, playerCount]
  );

  const [setupPlayerNames, setSetupPlayerNames] = useState(incomingNames);
  const [setupError, setSetupError] = useState('');
  const [game, setGame] = useState({
    phase: 'setup',
    players: [],
    deck: [],
    round: 0,
    currentPlayerIndex: 0,
    selectedActionPlayerId: null,
    result: null,
    winners: [],
  });

  const currentPlayer = game.players[game.currentPlayerIndex] ?? null;
  const maxScore = 3;

  useEffect(() => {
    if (game.phase !== 'setup') return;

    setSetupPlayerNames(incomingNames);
  }, [incomingNames, game.phase]);

  const startGame = () => {
    const validation = validateSettings(String(setupPlayerNames.length));
    if (!validation.ok) {
      setSetupError(validation.message);
      return;
    }

    const playerNames = normalizeNames(setupPlayerNames, validation.playerCount);
    setSetupError('');
    setGame(buildInitialGame(playerNames));
  };

  const goToSetup = () => {
    setSetupError('');
    setGame((prev) => ({
      ...prev,
      phase: 'setup',
    }));
  };

  const restartGame = () => {
    const validation = validateSettings(String(setupPlayerNames.length));
    if (!validation.ok) {
      setSetupError(validation.message);
      setGame((prev) => ({
        ...prev,
        phase: 'setup',
      }));
      return;
    }

    const playerNames = normalizeNames(setupPlayerNames, validation.playerCount);
    setSetupError('');
    setGame(buildInitialGame(playerNames));
  };

  const revealCard = () => {
    setGame((prev) => ({
      ...prev,
      phase: 'cardView',
    }));
  };

  const finishCardView = () => {
    setGame((prev) => {
      const checkedPlayers = prev.players.map((player, index) =>
        index === prev.currentPlayerIndex
          ? {
              ...player,
              hasCheckedCard: true,
            }
          : player
      );

      const nextIndex = getNextCardCheckIndex(checkedPlayers, prev.currentPlayerIndex);

      if (nextIndex === -1) {
        return {
          ...prev,
          players: checkedPlayers,
          phase: 'table',
          currentPlayerIndex: 0,
        };
      }

      return {
        ...prev,
        players: checkedPlayers,
        currentPlayerIndex: nextIndex,
        phase: 'handoff',
      };
    });
  };

  const selectActionPlayer = (playerId) => {
    setGame((prev) => ({
      ...prev,
      selectedActionPlayerId: playerId,
    }));
  };

  const startChange = () => {
    setGame((prev) => {
      const player = prev.players.find((item) => item.id === prev.selectedActionPlayerId);

      if (!player || player.changeLeft <= 0 || player.decision === 'fold') return prev;

      return {
        ...prev,
        phase: 'changeConfirm',
      };
    });
  };

  const cancelChange = () => {
    setGame((prev) => ({
      ...prev,
      phase: 'table',
    }));
  };

  const confirmChange = () => {
    setGame((prev) => {
      const targetId = prev.selectedActionPlayerId;
      const target = prev.players.find((player) => player.id === targetId);

      if (!target || target.changeLeft <= 0 || target.decision === 'fold') return prev;

      const result = drawOne(prev.deck);

      const updatedPlayers = prev.players.map((player) => {
        if (player.id !== targetId) return player;

        return {
          ...player,
          card: result.card,
          changeLeft: player.changeLeft - 1,
        };
      });

      return {
        ...prev,
        players: updatedPlayers,
        deck: result.deck,
        phase: 'changeResult',
      };
    });
  };

  const finishChangeView = () => {
    setGame((prev) => ({
      ...prev,
      selectedActionPlayerId: null,
      phase: 'table',
    }));
  };

  const foldPlayer = (playerId) => {
    setGame((prev) => ({
      ...prev,
      players: prev.players.map((player) =>
        player.id === playerId
          ? {
              ...player,
              decision: 'fold',
            }
          : player
      ),
    }));
  };

  const revealBattle = () => {
    setGame((prev) => {
      const result = resolveRound(prev.players);
      const winners = result.updatedPlayers.filter((player) => player.score >= maxScore);

      return {
        ...prev,
        players: result.updatedPlayers,
        result,
        winners,
        phase: winners.length > 0 ? 'finalResult' : 'roundResult',
      };
    });
  };

  const nextRound = () => {
    setGame((prev) => freshRound(prev));
  };

  const endGameEarly = () => {
    setGame((prev) => {
      const topScore = Math.max(...prev.players.map((player) => player.score));
      return {
        ...prev,
        winners: prev.players.filter((player) => player.score === topScore),
        phase: 'finalResult',
      };
    });
  };

  useGameSession({
    isSetup: game.phase === 'setup',
    isResult: game.phase === 'finalResult',
    onEnd: endGameEarly,
    onReplaySame: restartGame,
    onReplaySettings: goToSetup,
  });

  if (game.phase === 'setup') {
    return (
      <GameSetup
        title="プレイヤー登録"
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={3}
        maxPlayers={6}
        errorMessage={setupError}
        onStart={startGame}
        startLabel="ゲーム開始"
      />
    );
  }

  if (game.phase === 'finalResult') {
    return (
      <div className="game-stack bluffman-poker-game">
        <div className="screen-card result-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h3>
            {game.winners.length === 1
              ? `勝者：${game.winners[0].name}`
              : `同点勝者：${game.winners.map((player) => player.name).join('・')}`}
          </h3>
          <p>3点に到達しました。最後まで卓に残った勝負師です。</p>

          <div className="bluffman-score-grid">
            {game.players.map((player) => (
              <div key={player.id} className="bluffman-score-card">
                <strong>{player.name}</strong>
                <span>{player.score}点</span>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button type="button" className="primary-btn" onClick={restartGame}>
              もう一度遊ぶ
            </button>
            <button type="button" className="secondary-btn" onClick={goToSetup}>
              設定画面へ戻る
            </button>
          </div>
        </div>
      </div>
    );
  }

  const selectedPlayer = game.players.find((player) => player.id === game.selectedActionPlayerId) ?? null;

  return (
    <div className="game-stack bluffman-poker-game">
      <div className="stats-grid bluffman-stats-grid">
        <StatCard label="ラウンド" value={game.round} />
        <StatCard label="勝利条件" value={`${maxScore}点`} />
        <StatCard label="山札" value={game.deck.length} />
      </div>

      {game.phase === 'handoff' && currentPlayer && (
        <div className="screen-card bluffman-handoff-card">
          <p className="eyebrow">CARD CHECK</p>
          <h3>次は「{currentPlayer.name}」さんのカード確認です</h3>
          <p>他の人に見られないようにして、準備ができたらカードを確認してください。</p>
          <button type="button" className="primary-btn large-btn" onClick={revealCard}>
            カードを見る
          </button>
        </div>
      )}

      {game.phase === 'cardView' && currentPlayer && (
        <div className="screen-card">
          <p className="eyebrow">YOUR CARD</p>
          <h3>{currentPlayer.name}さんのカード</h3>

          <div className="bluffman-card-wrap">
            <CardFace card={currentPlayer.card} />
          </div>

          <button type="button" className="primary-btn large-btn" onClick={finishCardView}>
            確認完了
          </button>
        </div>
      )}

      {game.phase === 'table' && (
        <div className="screen-card bluffman-table-card">
          <p className="eyebrow">TABLE TALK</p>
          <h3>会話・操作フェーズ</h3>
          <p>
            ここではカードは表示されません。自分のカードだけを知った状態で、会話・ハッタリ・チェンジ・降りる判断を行ってください。
          </p>

          <div className="bluffman-player-grid">
            {game.players.map((player) => (
              <button
                type="button"
                key={player.id}
                className={`bluffman-player-card ${game.selectedActionPlayerId === player.id ? 'selected' : ''}`}
                onClick={() => selectActionPlayer(player.id)}
              >
                <strong>{player.name}</strong>
                <span>{player.score}点</span>
                <span>チェンジ残り {player.changeLeft}回</span>
                <span>状態：{player.decision === 'fold' ? '降りた' : '参加中'}</span>
              </button>
            ))}
          </div>

          {selectedPlayer ? (
            <div className="bluffman-action-box">
              <h3>{selectedPlayer.name}さんを操作</h3>
              <div className="button-row">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={startChange}
                  disabled={selectedPlayer.changeLeft <= 0 || selectedPlayer.decision === 'fold'}
                >
                  チェンジ
                </button>
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => foldPlayer(selectedPlayer.id)}
                  disabled={selectedPlayer.decision === 'fold'}
                >
                  降りる
                </button>
              </div>
            </div>
          ) : (
            <p className="muted">操作するプレイヤーを選んでください。</p>
          )}

          <button type="button" className="primary-btn large-btn" onClick={revealBattle}>
            カード公開へ進む
          </button>
        </div>
      )}

      {game.phase === 'changeConfirm' && selectedPlayer && (
        <div className="screen-card bluffman-handoff-card">
          <p className="eyebrow">CHANGE</p>
          <h3>{selectedPlayer.name}さん、カードをチェンジしますか？</h3>
          <p>残りチェンジ回数：{selectedPlayer.changeLeft}回</p>
          <p>チェンジ後のカードも、本人だけが確認してください。</p>

          <div className="button-row">
            <button type="button" className="primary-btn" onClick={confirmChange}>
              チェンジする
            </button>
            <button type="button" className="secondary-btn" onClick={cancelChange}>
              キャンセル
            </button>
          </div>
        </div>
      )}

      {game.phase === 'changeResult' && selectedPlayer && (
        <div className="screen-card">
          <p className="eyebrow">NEW CARD</p>
          <h3>{selectedPlayer.name}さんの新しいカード</h3>

          <div className="bluffman-card-wrap">
            <CardFace card={selectedPlayer.card} />
          </div>

          <p>残りチェンジ回数：{selectedPlayer.changeLeft}回</p>

          <button type="button" className="primary-btn large-btn" onClick={finishChangeView}>
            確認完了
          </button>
        </div>
      )}

      {game.phase === 'roundResult' && game.result && (
        <div className="screen-card result-card bluffman-round-result-card">
          <p className="eyebrow">ROUND RESULT</p>
          <h3>{game.result.title}</h3>

          <div className="bluffman-result-list">
            {game.players.map((player) => {
              const change = getPlayerChange(game.result.changes, player.id);
              const isWinner = game.result.winners.some((winner) => winner.id === player.id);

              return (
                <div
                  key={player.id}
                  className={`bluffman-result-row ${isWinner ? 'winner' : ''} ${player.decision}`}
                >
                  <div className="bluffman-result-info">
                    <strong>{player.name}</strong>
                    <span>
                      <ScoreChangeText change={change} /> / {change?.reason ?? '変動なし'}
                    </span>
                    <span>累計 {player.score}点</span>
                  </div>

                  {player.decision === 'fold' ? (
                    <div className="bluffman-fold-label">降りた</div>
                  ) : (
                    <CardFace card={player.card} small />
                  )}
                </div>
              );
            })}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={nextRound}>
            次ラウンドへ
          </button>
        </div>
      )}
    </div>
  );
}

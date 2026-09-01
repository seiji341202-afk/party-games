import { useEffect, useMemo, useState } from 'react';
import './HiddenCardTrialGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';
import {
  buildDefaultNames,
  normalizeNames,
  parseWholeNumber,
} from '../../utils/normalize';

const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const baseTestimonies = [
  { id: 'red', text: '赤です', risk: 'low', bonus: 0 },
  { id: 'black', text: '黒です', risk: 'low', bonus: 0 },
  { id: 'even', text: '偶数です', risk: 'low', bonus: 0 },
  { id: 'odd', text: '奇数です', risk: 'low', bonus: 0 },
  { id: 'gte7', text: '7以上です', risk: 'middle', bonus: 1 },
  { id: 'lte7', text: '7以下です', risk: 'middle', bonus: 1 },
  { id: 'heart', text: 'ハートです', risk: 'middle', bonus: 1 },
  { id: 'diamond', text: 'ダイヤです', risk: 'middle', bonus: 1 },
  { id: 'spade', text: 'スペードです', risk: 'middle', bonus: 1 },
  { id: 'club', text: 'クラブです', risk: 'middle', bonus: 1 },
];

const evidenceTestimonies = [
  { id: 'greater-than-evidence', text: '証拠カードより大きいです', risk: 'high', bonus: 2 },
  { id: 'less-than-evidence', text: '証拠カードより小さいです', risk: 'high', bonus: 2 },
  { id: 'same-color-evidence', text: '証拠カードと同じ色です', risk: 'high', bonus: 2 },
  { id: 'different-color-evidence', text: '証拠カードと違う色です', risk: 'high', bonus: 2 },
  { id: 'same-suit-evidence', text: '証拠カードと同じマークです', risk: 'high', bonus: 2 },
  { id: 'different-suit-evidence', text: '証拠カードと違うマークです', risk: 'high', bonus: 2 },
];

const previousTestimonies = [
  { id: 'greater-than-previous', text: '前の人より大きいです', risk: 'high', bonus: 2 },
  { id: 'less-than-previous', text: '前の人より小さいです', risk: 'high', bonus: 2 },
  { id: 'same-color-previous', text: '前の人と同じ色です', risk: 'high', bonus: 2 },
  { id: 'different-color-previous', text: '前の人と違う色です', risk: 'high', bonus: 2 },
  { id: 'same-suit-previous', text: '前の人と同じマークです', risk: 'high', bonus: 2 },
  { id: 'different-suit-previous', text: '前の人と違うマークです', risk: 'high', bonus: 2 },
];

function buildIncomingNames(appPlayers = [], playerCount) {
  const parsedCount = Number(playerCount);
  const fallbackCount = appPlayers.length || 4;
  const count = Math.min(6, Math.max(3, Number.isInteger(parsedCount) ? parsedCount : fallbackCount));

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
  return Number(rank);
}

function getCardColor(card) {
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
        color: ['♥', '♦'].includes(suit) ? '赤' : '黒',
      });
    }
  }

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

function drawCards(deck, count) {
  return {
    drawn: deck.slice(0, count),
    rest: deck.slice(count),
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
    credit: 5,
    hand: [],
    submittedCard: null,
    testimony: null,
    comparisonCard: null,
    isOut: false,
  }));
}

function getAvailableTestimonies(useEvidenceCard, hasPreviousCard) {
  const testimonyList = [...baseTestimonies];

  if (useEvidenceCard) {
    testimonyList.push(...evidenceTestimonies);
  }

  if (hasPreviousCard) {
    testimonyList.push(...previousTestimonies);
  }

  return testimonyList;
}

function isTestimonyTrue(testimonyId, card, evidenceCard, comparisonCard) {
  switch (testimonyId) {
    case 'red':
      return getCardColor(card) === 'red';
    case 'black':
      return getCardColor(card) === 'black';
    case 'even':
      return card.value % 2 === 0;
    case 'odd':
      return card.value % 2 === 1;
    case 'gte7':
      return card.value >= 7;
    case 'lte7':
      return card.value <= 7;
    case 'heart':
      return card.suit === '♥';
    case 'diamond':
      return card.suit === '♦';
    case 'spade':
      return card.suit === '♠';
    case 'club':
      return card.suit === '♣';
    case 'greater-than-evidence':
      return evidenceCard ? card.value > evidenceCard.value : false;
    case 'less-than-evidence':
      return evidenceCard ? card.value < evidenceCard.value : false;
    case 'same-color-evidence':
      return evidenceCard ? getCardColor(card) === getCardColor(evidenceCard) : false;
    case 'different-color-evidence':
      return evidenceCard ? getCardColor(card) !== getCardColor(evidenceCard) : false;
    case 'same-suit-evidence':
      return evidenceCard ? card.suit === evidenceCard.suit : false;
    case 'different-suit-evidence':
      return evidenceCard ? card.suit !== evidenceCard.suit : false;
    case 'greater-than-previous':
      return comparisonCard ? card.value > comparisonCard.value : false;
    case 'less-than-previous':
      return comparisonCard ? card.value < comparisonCard.value : false;
    case 'same-color-previous':
      return comparisonCard ? getCardColor(card) === getCardColor(comparisonCard) : false;
    case 'different-color-previous':
      return comparisonCard ? getCardColor(card) !== getCardColor(comparisonCard) : false;
    case 'same-suit-previous':
      return comparisonCard ? card.suit === comparisonCard.suit : false;
    case 'different-suit-previous':
      return comparisonCard ? card.suit !== comparisonCard.suit : false;
    default:
      return false;
  }
}

function clampCredit(value) {
  return Math.min(5, Math.max(0, value));
}

function applyOutState(players) {
  return players.map((player) => ({
    ...player,
    isOut: player.isOut || player.credit <= 0,
  }));
}

function hasOutPlayer(players) {
  return players.some((player) => player.isOut || player.credit <= 0);
}

function getAlivePlayers(players) {
  return players.filter((player) => !player.isOut && player.credit > 0);
}

function getFinalWinners(players) {
  const alivePlayers = getAlivePlayers(players);

  if (alivePlayers.length === 0) return [];

  const topCredit = Math.max(...alivePlayers.map((player) => player.credit));
  return alivePlayers.filter((player) => player.credit === topCredit);
}

function buildFinalRanking(players) {
  return [...players]
    .sort((a, b) => {
      if (a.isOut !== b.isOut) return a.isOut ? 1 : -1;
      return b.credit - a.credit;
    })
    .map((player, index) => ({
      ...player,
      rank: index + 1,
    }));
}

function getNextActiveSubmitterIndex(players, currentIndex) {
  for (let step = 1; step <= players.length; step += 1) {
    const index = (currentIndex + step) % players.length;
    const player = players[index];

    if (!player.isOut && player.credit > 0 && !player.submittedCard) {
      return index;
    }
  }

  return -1;
}

function getSubmittedPlayers(players) {
  return players.filter((player) => !player.isOut && player.submittedCard && player.testimony);
}

function clearRoundPlayerState(players) {
  return players.map((player) => ({
    ...player,
    hand: [],
    submittedCard: null,
    testimony: null,
    comparisonCard: null,
  }));
}

function dealRound(prev) {
  let deck = [...prev.deck];
  const activePlayers = getAlivePlayers(prev.players);
  const cardsNeeded = activePlayers.length * 5 + (prev.useEvidenceCard ? 1 : 0);

  if (deck.length < cardsNeeded) {
    deck = buildDeck();
  }

  const playersWithoutRoundData = clearRoundPlayerState(prev.players);
  let nextDeck = deck;
  let evidenceCard = null;

  if (prev.useEvidenceCard) {
    const result = drawCards(nextDeck, 1);
    evidenceCard = result.drawn[0];
    nextDeck = result.rest;
  }

  const updatedPlayers = playersWithoutRoundData.map((player) => {
    if (player.isOut || player.credit <= 0) return player;

    const result = drawCards(nextDeck, 5);
    nextDeck = result.rest;

    return {
      ...player,
      hand: result.drawn,
    };
  });

  const firstActiveIndex = updatedPlayers.findIndex((player) => !player.isOut && player.credit > 0);

  return {
    ...prev,
    players: updatedPlayers,
    deck: nextDeck,
    evidenceCard,
    currentPlayerIndex: firstActiveIndex,
    selectedCardId: '',
    selectedTestimonyId: '',
    objectionTargetId: null,
    objectionPlayerId: null,
    objectionRecords: [],
    roundChanges: [],
    verdict: null,
    phase: 'handoff',
  };
}

function buildInitialGame(playerNames, useEvidenceCard) {
  const players = buildPlayers(playerNames);

  return dealRound({
    phase: 'handoff',
    players,
    deck: buildDeck(),
    round: 1,
    useEvidenceCard,
    evidenceCard: null,
    currentPlayerIndex: 0,
    selectedCardId: '',
    selectedTestimonyId: '',
    objectionTargetId: null,
    objectionPlayerId: null,
    objectionRecords: [],
    roundChanges: [],
    verdict: null,
    winner: null,
    finalWinners: [],
    finalRanking: [],
  });
}

function CardFace({ card, small = false }) {
  if (!card) return null;

  return (
    <div className={`trial-card ${getCardColor(card)} ${small ? 'small' : ''}`}>
      <span className="trial-card-corner top">
        <strong>{card.rank}</strong>
        <span>{card.suit}</span>
      </span>
      <strong className="trial-card-main">{card.rank}</strong>
      <span className="trial-card-suit">{card.suit}</span>
      <span className="trial-card-corner bottom">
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

function TestimonyLog({ players }) {
  const submittedPlayers = getSubmittedPlayers(players);

  return (
    <details className="trial-log-details">
      <summary>このラウンドの証言ログを見る</summary>

      {submittedPlayers.length === 0 ? (
        <p className="muted">まだ証言はありません。</p>
      ) : (
        <div className="trial-statement-list trial-log-list">
          {submittedPlayers.map((player) => (
            <div key={`log-${player.id}`} className="trial-statement-item">
              <strong>{player.name}</strong>
              <span>{player.testimony.text}</span>
            </div>
          ))}
        </div>
      )}
    </details>
  );
}

function TestimonyButtonList({ testimonies, selectedTestimonyId, onSelect }) {
  return (
    <div className="trial-testimony-grid">
      {testimonies.map((testimony) => (
        <button
          type="button"
          key={testimony.id}
          className={`trial-testimony-button ${selectedTestimonyId === testimony.id ? 'selected' : ''}`}
          onClick={() => onSelect(testimony.id)}
        >
          <strong>{testimony.text}</strong>
          {testimony.bonus > 0 ? <span>通れば+{testimony.bonus}</span> : null}
        </button>
      ))}
    </div>
  );
}

function TestimonySections({
  useEvidenceCard,
  hasPreviousCard,
  selectedTestimonyId,
  onSelect,
}) {
  return (
    <div className="trial-testimony-section-list">
      <details className="trial-testimony-section">
        <summary>色やマークについて</summary>
        <TestimonyButtonList
          testimonies={baseTestimonies}
          selectedTestimonyId={selectedTestimonyId}
          onSelect={onSelect}
        />
      </details>

      {useEvidenceCard ? (
        <details className="trial-testimony-section">
          <summary>証拠カードと比べて</summary>
          <TestimonyButtonList
            testimonies={evidenceTestimonies}
            selectedTestimonyId={selectedTestimonyId}
            onSelect={onSelect}
          />
        </details>
      ) : null}

      {hasPreviousCard ? (
        <details className="trial-testimony-section">
          <summary>前の人と比べて</summary>
          <TestimonyButtonList
            testimonies={previousTestimonies}
            selectedTestimonyId={selectedTestimonyId}
            onSelect={onSelect}
          />
        </details>
      ) : null}
    </div>
  );
}

export function HiddenCardTrialGame({ players: appPlayers = [], playerCount }) {
  const incomingNames = useMemo(
    () => buildIncomingNames(appPlayers, playerCount),
    [appPlayers, playerCount]
  );

  const [setupPlayerNames, setSetupPlayerNames] = useState(incomingNames);
  const [setupError, setSetupError] = useState('');
  const [useEvidenceCard, setUseEvidenceCard] = useState(true);
  const [game, setGame] = useState({
    phase: 'setup',
    players: [],
    deck: [],
    round: 1,
    useEvidenceCard: true,
    evidenceCard: null,
    currentPlayerIndex: 0,
    selectedCardId: '',
    selectedTestimonyId: '',
    objectionTargetId: null,
    objectionPlayerId: null,
    objectionRecords: [],
    roundChanges: [],
    verdict: null,
    winner: null,
    finalWinners: [],
    finalRanking: [],
  });

  const currentPlayer = game.players[game.currentPlayerIndex] ?? null;
  const previousSubmittedPlayer = useMemo(() => getSubmittedPlayers(game.players).at(-1) ?? null, [game.players]);
  const alivePlayers = useMemo(() => getAlivePlayers(game.players), [game.players]);
  const hasPreviousCard = Boolean(previousSubmittedPlayer?.submittedCard);
  const availableTestimonies = useMemo(
    () => getAvailableTestimonies(game.useEvidenceCard, hasPreviousCard),
    [game.useEvidenceCard, hasPreviousCard]
  );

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
    setGame(buildInitialGame(playerNames, useEvidenceCard));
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
    setGame(buildInitialGame(playerNames, useEvidenceCard));
  };

  const revealHand = () => {
    setGame((prev) => ({
      ...prev,
      phase: 'selectCard',
    }));
  };

  const selectTestimony = (testimonyId) => {
    setGame((prev) => ({
      ...prev,
      selectedTestimonyId: testimonyId,
    }));
  };

  const submitCardAndTestimony = () => {
    setGame((prev) => {
      const player = prev.players[prev.currentPlayerIndex];
      const selectedCard = player.hand.find((card) => card.id === prev.selectedCardId);
      const selectedTestimony = availableTestimonies.find((testimony) => testimony.id === prev.selectedTestimonyId);

      if (!selectedCard || !selectedTestimony) return prev;

      const previousPlayer = getSubmittedPlayers(prev.players).at(-1) ?? null;
      const comparisonCard = previousPlayer?.submittedCard ?? null;

      const updatedPlayers = prev.players.map((item, index) => {
        if (index !== prev.currentPlayerIndex) return item;

        return {
          ...item,
          hand: item.hand.filter((card) => card.id !== selectedCard.id),
          submittedCard: selectedCard,
          testimony: selectedTestimony,
          comparisonCard,
        };
      });

      const nextIndex = getNextActiveSubmitterIndex(updatedPlayers, prev.currentPlayerIndex);

      if (nextIndex === -1) {
        return {
          ...prev,
          players: updatedPlayers,
          selectedCardId: '',
          selectedTestimonyId: '',
          phase: 'testimonyList',
        };
      }

      return {
        ...prev,
        players: updatedPlayers,
        currentPlayerIndex: nextIndex,
        selectedCardId: '',
        selectedTestimonyId: '',
        phase: 'handoff',
      };
    });
  };

  const startObjectionPhase = () => {
    setGame((prev) => ({
      ...prev,
      objectionTargetId: null,
      objectionPlayerId: null,
      objectionRecords: [],
      roundChanges: [],
      verdict: null,
      phase: 'objectionSelect',
    }));
  };

  const resolveNoObjectionBonus = () => {
    setGame((prev) => {
      const changes = [];

      const updatedPlayers = prev.players.map((player) => {
        if (player.isOut || !player.submittedCard || !player.testimony) return player;

        const bonus = player.testimony.bonus;
        if (bonus <= 0) return player;

        const before = player.credit;
        const after = clampCredit(before + bonus);
        const diff = after - before;

        if (diff > 0) {
          changes.push({
            playerName: player.name,
            text: `異議なしボーナス +${diff}`,
          });
        }

        return {
          ...player,
          credit: after,
        };
      });

      const playersWithOut = applyOutState(updatedPlayers);
      const finalWinners = getFinalWinners(playersWithOut);
      const shouldEnd = hasOutPlayer(playersWithOut);

      return {
        ...prev,
        players: playersWithOut,
        winner: finalWinners.length === 1 ? finalWinners[0] : null,
        finalWinners,
        finalRanking: shouldEnd ? buildFinalRanking(playersWithOut) : [],
        roundChanges: [...prev.roundChanges, ...changes],
        verdict: {
          type: 'no-objection-bonus',
          title: '異議フェーズ終了',
          description: '証言ボーナスを反映しました。',
          changes,
        },
        phase: shouldEnd ? 'finalResult' : 'roundResult',
      };
    });
  };

  const resolveObjection = () => {
    setGame((prev) => {
      const objectorIndex = prev.players.findIndex((player) => player.id === prev.objectionPlayerId);
      const targetIndex = prev.players.findIndex((player) => player.id === prev.objectionTargetId);

      if (targetIndex === -1 || objectorIndex === -1 || targetIndex === objectorIndex) return prev;

      const target = prev.players[targetIndex];
      const objector = prev.players[objectorIndex];

      if (!target.submittedCard || !target.testimony) return prev;

      const truth = isTestimonyTrue(
        target.testimony.id,
        target.submittedCard,
        prev.evidenceCard,
        target.comparisonCard
      );

      const updatedPlayers = prev.players.map((player, index) => {
        if (truth) {
          if (index === targetIndex) {
            return {
              ...player,
              credit: clampCredit(player.credit + 1),
            };
          }

          if (index === objectorIndex) {
            return {
              ...player,
              credit: clampCredit(player.credit - 1),
            };
          }

          return player;
        }

        if (index === targetIndex) {
          return {
            ...player,
            credit: clampCredit(player.credit - 2),
          };
        }

        if (index === objectorIndex) {
          return {
            ...player,
            credit: clampCredit(player.credit + 1),
          };
        }

        return player;
      });

      const playersWithOut = applyOutState(updatedPlayers);
      const finalWinners = getFinalWinners(playersWithOut);
      const shouldEnd = hasOutPlayer(playersWithOut);

      const changes = truth
        ? [
            { playerName: target.name, text: '+1' },
            { playerName: objector.name, text: '-1' },
          ]
        : [
            { playerName: target.name, text: '-2' },
            { playerName: objector.name, text: '+1' },
          ];

      const verdict = {
        type: 'objection',
        title: truth ? '証言は真実' : '偽証',
        description: truth
          ? `${target.name}の証言は本当でした。${objector.name}の異議は失敗です。`
          : `${target.name}の証言は嘘でした。${objector.name}の異議は成功です。`,
        targetName: target.name,
        objectorName: objector.name,
        testimonyText: target.testimony.text,
        revealedCard: target.submittedCard,
        comparisonCard: target.comparisonCard,
        isTruth: truth,
        changes,
      };

      const nextRecords = [
        ...prev.objectionRecords,
        {
          type: 'objection',
          objectorName: objector.name,
          targetName: target.name,
          title: verdict.title,
          text: verdict.description,
          revealedCard: target.submittedCard,
        },
      ];

      return {
        ...prev,
        players: playersWithOut,
        objectionRecords: nextRecords,
        roundChanges: [...prev.roundChanges, ...changes],
        verdict,
        objectionTargetId: null,
        objectionPlayerId: null,
        winner: finalWinners.length === 1 ? finalWinners[0] : null,
        finalWinners,
        finalRanking: shouldEnd ? buildFinalRanking(playersWithOut) : [],
        phase: shouldEnd ? 'finalResult' : 'objectionSelect',
      };
    });
  };

  const nextRound = () => {
    setGame((prev) => {
      if (hasOutPlayer(prev.players)) {
        const finalWinners = getFinalWinners(prev.players);

        return {
          ...prev,
          winner: finalWinners.length === 1 ? finalWinners[0] : null,
          finalWinners,
          finalRanking: buildFinalRanking(prev.players),
          phase: 'finalResult',
        };
      }

      return dealRound({
        ...prev,
        round: prev.round + 1,
      });
    });
  };

  const endGameEarly = () => {
    setGame((prev) => {
      const finalWinners = getFinalWinners(prev.players);
      return {
        ...prev,
        winner: finalWinners.length === 1 ? finalWinners[0] : null,
        finalWinners,
        finalRanking: buildFinalRanking(prev.players),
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
        startLabel="開廷する"
      >
        <label className="trial-switch-label">
          <span>証拠カード</span>
          <button
            type="button"
            className={`trial-toggle ${useEvidenceCard ? 'active' : ''}`}
            onClick={() => setUseEvidenceCard((prev) => !prev)}
          >
            {useEvidenceCard ? 'ON' : 'OFF'}
          </button>
        </label>
      </GameSetup>
    );
  }

  if (game.phase === 'finalResult') {
    return (
      <div className="game-stack hidden-card-trial-game">
        <div className="screen-card result-card game-result-screen">
          <p className="eyebrow">FINAL VERDICT</p>
          <h3>
            {game.finalWinners.length === 1
              ? `勝者：${game.finalWinners[0].name}`
              : `同率勝利：${game.finalWinners.map((player) => player.name).join('・')}`}
          </h3>
          <p>脱落者が出たため、裁判は終了です。残った中で信用点が最も高い証人が勝者です。</p>

          <div className="trial-credit-list">
            {(game.finalRanking.length > 0 ? game.finalRanking : buildFinalRanking(game.players)).map((player) => (
              <div key={player.id} className={`trial-credit-item ${player.isOut ? 'out' : ''}`}>
                <strong>{player.rank}位：{player.name}</strong>
                <span>{player.isOut ? '脱落' : `信用点 ${player.credit}`}</span>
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

  return (
    <div className="game-stack hidden-card-trial-game">
      <div className="hidden-trial-sticky-wrap">
        <div className="stats-grid hidden-trial-stats-grid">
          <StatCard label="ラウンド" value={game.round} />
          <StatCard label="生存者" value={`${alivePlayers.length}人`} />
          <StatCard label="証拠カード" value={game.useEvidenceCard ? 'ON' : 'OFF'} />
        </div>
      </div>

      <TestimonyLog players={game.players} />

      {game.useEvidenceCard && game.evidenceCard ? (
        <div className="screen-card trial-evidence-card">
          <h3>証拠カード</h3>
          <CardFace card={game.evidenceCard} small />
        </div>
      ) : null}

      {game.phase === 'handoff' && currentPlayer && (
        <div className="screen-card trial-handoff-card">
          <p className="eyebrow">WITNESS STAND</p>
          <h3>次は「{currentPlayer.name}」さんの番です</h3>
          <p>他の人に画面を見られないようにして、準備ができたら手札を確認してください。</p>
          <button type="button" className="primary-btn large-btn" onClick={revealHand}>
            手札を見る
          </button>
        </div>
      )}

      {game.phase === 'selectCard' && currentPlayer && (
        <div className="screen-card trial-courtroom-card">
          <p className="eyebrow">TESTIMONY</p>
          <h3>提出する証拠を選択</h3>

          <p className="trial-subtitle">
          最も有利だと思うカードを提出してください
          </p>
          <div className="trial-hand-scroll-wrap">
            <div className="trial-hand-scroll-track">
              {currentPlayer.hand.map((card) => (
                <button
                  type="button"
                  key={card.id}
                  className={`trial-hand-card ${game.selectedCardId === card.id ? 'selected' : ''}`}
                  onClick={() =>
                    setGame((prev) => ({
                      ...prev,
                      selectedCardId: card.id,
                    }))
                  }
                >
                  <CardFace card={card} small />
                </button>
              ))}
            </div>
          </div>

          <h3>法廷での証言</h3>

          <p className="trial-subtitle">
          あなたはどの証言を行いますか？
          </p>

          <TestimonySections
            useEvidenceCard={game.useEvidenceCard}
            hasPreviousCard={hasPreviousCard}
            selectedTestimonyId={game.selectedTestimonyId}
            onSelect={selectTestimony}
          />

          <button
            type="button"
            className="primary-btn large-btn"
            onClick={submitCardAndTestimony}
            disabled={!game.selectedCardId || !game.selectedTestimonyId}
          >
            裏向きで出廷する
          </button>
        </div>
      )}

      {game.phase === 'testimonyList' && (
        <div className="screen-card">
          <p className="eyebrow">STATEMENTS</p>
          <h3>証言一覧</h3>

          <div className="trial-court-list">
            {getSubmittedPlayers(game.players).map((player, index) => (
              <div key={player.id} className="trial-court-card">
                <div className="trial-court-number">
                  証人 {index + 1}
                </div>

                <strong className="trial-court-name">
                  {player.name}
                </strong>

                <div className="trial-court-testimony">
                  「{player.testimony.text}」
                </div>
              </div>
            ))}
          </div>

          <div className="button-row">
            <button type="button" className="danger-btn" onClick={startObjectionPhase}>
              異議フェーズへ
            </button>
            <button type="button" className="primary-btn" onClick={resolveNoObjectionBonus}>
              全員異議なし
            </button>
          </div>
        </div>
      )}

      {game.phase === 'objectionSelect' && (
        <div className="screen-card">
          <p className="eyebrow">OBJECTION</p>
          <h3>異議申し立て</h3>

          <div className="trial-objection-flow">

            <div className="trial-objection-step">
              <span>異議を出す人</span>
            </div>

            <div className="trial-objection-arrow">
              ↓
            </div>

            <div className="trial-objection-step">
              <span>対象を選択</span>
            </div>

          </div>

          {game.verdict ? (
            <div className="trial-latest-verdict">
              <strong>直前の判決：{game.verdict.title}</strong>
              <span>{game.verdict.description}</span>
            </div>
          ) : null}

          <label>
            <span>異議を出す人</span>
            <select
              className="trial-select"
              value={game.objectionPlayerId ?? ''}
              onChange={(event) =>
                setGame((prev) => ({
                  ...prev,
                  objectionPlayerId: Number(event.target.value),
                  objectionTargetId: null,
                }))
              }
            >
              <option value="">選択してください</option>
              {getSubmittedPlayers(game.players).map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name}
                </option>
              ))}
            </select>
          </label>

          <div className="trial-objection-targets">
            {getSubmittedPlayers(game.players).map((player) => (
              <button
                type="button"
                key={player.id}
                className={`trial-objection-target ${game.objectionTargetId === player.id ? 'selected' : ''}`}
                onClick={() =>
                  setGame((prev) => ({
                    ...prev,
                    objectionTargetId: player.id,
                  }))
                }
                disabled={game.objectionPlayerId === player.id}
              >
                <strong>{player.name}</strong>
                <span>{player.testimony.text}</span>
              </button>
            ))}
          </div>

          <div className="button-row">
            <button
              type="button"
              className="trial-big-objection-btn"
              onClick={resolveObjection}
              disabled={!game.objectionTargetId || !game.objectionPlayerId}
            >
              ⚠ 異議あり！
            </button>
            <button type="button" className="primary-btn" onClick={resolveNoObjectionBonus}>
              異議フェーズを終了
            </button>
          </div>
        </div>
      )}

      {game.phase === 'roundResult' && (
        <div className="screen-card result-card">
          <p className="eyebrow">ROUND RESULT</p>
          <h3>ラウンド結果</h3>

          {game.verdict ? (
            <div className="trial-verdict-banner">

              <div
                className={`trial-verdict-title ${
                  game.verdict.isTruth
                    ? 'truth'
                    : 'lie'
                }`}
              >
                {game.verdict.isTruth
                  ? '真 実'
                  : '偽 証'}
              </div>

              <p>{game.verdict.description}</p>

            </div>
          ) : null}
          {game.verdict?.revealedCard ? (
            <div className="trial-verdict-reveal">
              <div>
                <strong>{game.verdict.targetName}の証言</strong>
                <span>{game.verdict.testimonyText}</span>
              </div>
              <CardFace card={game.verdict.revealedCard} />
            </div>
          ) : null}

          <div className="trial-change-list">
            {game.roundChanges.length === 0 ? (
              <p className="muted">信用点の変動はありません。</p>
            ) : (
              game.roundChanges.map((change, index) => (
                <div key={`${change.playerName}-${index}`} className="trial-change-item">
                  <strong>{change.playerName}</strong>
                  <span>{change.text}</span>
                </div>
              ))
            )}
          </div>

          <div className="trial-credit-list">
            {game.players.map((player) => (
              <div key={player.id} className={`trial-credit-item ${player.isOut ? 'out' : ''}`}>
                <strong>{player.name}</strong>
                <span>{player.isOut ? '脱落' : `信用点 ${player.credit}`}</span>
              </div>
            ))}
          </div>

          <button type="button" className="primary-btn large-btn" onClick={nextRound}>
            次ラウンドへ
          </button>
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import {
  BIBI_BINGO_MIN_PLAYERS,
  BIBI_BINGO_MAX_PLAYERS,
  BIBI_BINGO_PHASES,
  generateBingoCard,
  buildTopicChoices,
  normalizeInputNumber,
  openNumber,
  hasReach,
  hasBingo,
  getOpenedCount,
  canCreateFreeTopic,
} from './bibiBingoData';
import './OnlineBiBiBingoGame.css';

const RULE_IMAGE_PATH = '/rules/bibi-bingo-1.png';

function createInitialGame(players) {
  const gamePlayers = players.slice(0, BIBI_BINGO_MAX_PLAYERS).map((player) => ({
    id: player.id,
    name: player.name,
    card: generateBingoCard(),
    hasReach: false,
    hasBingo: false,
    openedCount: 1,
  }));

  const firstPlayer = gamePlayers[0];

  return {
    phase: BIBI_BINGO_PHASES.TOPIC_SELECT,
    turnIndex: 0,
    currentTurnPlayerId: firstPlayer?.id || '',
    topicChoices: buildTopicChoices(gamePlayers),
    selectedTopic: null,
    currentNumber: null,
    lastOpenedPlayerIds: [],
    reachPlayerIds: [],
    bingoPlayerIds: [],
    hasAnyReach: false,
    freeTopicEnabledPlayerIds: canCreateFreeTopic(gamePlayers),
    freeTopicEnabledForPlayerId: '',
    log: ['ゲーム開始！'],
    players: gamePlayers,
    winner: null,
  };
}

function getNextTurnIndex(players, currentIndex) {
  return (currentIndex + 1) % players.length;
}

function getInputPlayerName(game, players) {
  const inputPlayerId = game?.selectedTopic?.inputPlayerId;
  return players.find((player) => player.id === inputPlayerId)?.name || '入力担当';
}

function getFreeTopicEnabledPlayerIds(game, players) {
  if (Array.isArray(game?.freeTopicEnabledPlayerIds)) {
    return game.freeTopicEnabledPlayerIds;
  }

  if (game?.freeTopicEnabledForPlayerId) {
    return [game.freeTopicEnabledForPlayerId];
  }

  return canCreateFreeTopic(players);
}

export function OnlineBibiBingoGame({ roomId, room, playerId }) {
  const game = room?.bibiBingo || null;
  const roomPlayers = room?.players || [];
  const isHost = room?.hostId === playerId;

  const [numberInput, setNumberInput] = useState('');
  const [freeTopicText, setFreeTopicText] = useState('');

  const gamePlayers = game?.players || [];
  const me = gamePlayers.find((player) => player.id === playerId);

  const currentTurnPlayer = gamePlayers.find(
    (player) => player.id === game?.currentTurnPlayerId,
  );

  const isMyTurn = game?.currentTurnPlayerId === playerId;
  const isNumberInputPlayer = game?.selectedTopic?.inputPlayerId === playerId;

  const freeTopicEnabledPlayerIds = getFreeTopicEnabledPlayerIds(game, gamePlayers);
  const canUseFreeTopic = isMyTurn && freeTopicEnabledPlayerIds.includes(playerId);

  const sortedPlayers = useMemo(() => {
    return [...gamePlayers].sort((a, b) => {
      if (b.openedCount !== a.openedCount) return b.openedCount - a.openedCount;
      return a.name.localeCompare(b.name, 'ja');
    });
  }, [gamePlayers]);

  async function updateGame(nextGame) {
    await updateRoomState(roomId, {
      bibiBingo: nextGame,
    });
  }

  async function handleStartGame() {
    if (!isHost || roomPlayers.length < BIBI_BINGO_MIN_PLAYERS) return;
    await updateGame(createInitialGame(roomPlayers));
  }

  async function handleResetGame() {
    await updateGame(null);
  }

  async function applyNumberResult(baseGame, selectedTopic, rawNumber) {
    const normalizedNumber = normalizeInputNumber(rawNumber);
    if (!normalizedNumber) return;

    const basePlayers = baseGame.players || [];
    const openedPlayerIds = [];

    const nextPlayers = basePlayers.map((player) => {
      const nextCard = openNumber(player.card, normalizedNumber);
      const didOpen = JSON.stringify(nextCard) !== JSON.stringify(player.card);

      if (didOpen) {
        openedPlayerIds.push(player.id);
      }

      return {
        ...player,
        card: nextCard,
        openedCount: getOpenedCount(nextCard),
        hasReach: hasReach(nextCard),
        hasBingo: hasBingo(nextCard),
      };
    });

    const reachPlayerIds = nextPlayers
      .filter((player) => player.hasReach && !player.hasBingo)
      .map((player) => player.id);

    const bingoPlayers = nextPlayers.filter((player) => player.hasBingo);
    const bingoPlayerIds = bingoPlayers.map((player) => player.id);

    if (bingoPlayers.length > 0) {
      await updateGame({
        ...baseGame,
        phase: BIBI_BINGO_PHASES.FINAL,
        selectedTopic,
        players: nextPlayers,
        currentNumber: normalizedNumber,
        lastOpenedPlayerIds: openedPlayerIds,
        reachPlayerIds,
        bingoPlayerIds,
        winner: {
          winners: bingoPlayers,
        },
        log: [
          `お題：${selectedTopic.title}`,
          `今回の数字：${normalizedNumber}`,
          `${bingoPlayers.map((player) => player.name).join('・')}さんがビンゴ！`,
          ...(baseGame.log || []),
        ].slice(0, 10),
      });

      setNumberInput('');
      return;
    }

    const nextTurnIndex = getNextTurnIndex(nextPlayers, baseGame.turnIndex || 0);
    const nextTurnPlayer = nextPlayers[nextTurnIndex];
    const hasAnyReach = nextPlayers.some((player) => player.hasReach);
    const freeTopicEnabledPlayerIdsNext = canCreateFreeTopic(nextPlayers);

    await updateGame({
      ...baseGame,
      phase: BIBI_BINGO_PHASES.NUMBER_RESULT,
      selectedTopic,
      players: nextPlayers,
      currentNumber: normalizedNumber,
      lastOpenedPlayerIds: openedPlayerIds,
      reachPlayerIds,
      bingoPlayerIds: [],
      hasAnyReach,
      freeTopicEnabledPlayerIds: freeTopicEnabledPlayerIdsNext,
      freeTopicEnabledForPlayerId: '',
      nextTurnIndex,
      nextTurnPlayerId: nextTurnPlayer.id,
      log: [
        `お題：${selectedTopic.title}`,
        `今回の数字：${normalizedNumber}`,
        openedPlayerIds.length > 0
          ? `${openedPlayerIds.length}人のカードが開きました。`
          : '誰のカードにもありませんでした。',
        ...(reachPlayerIds.length > 0
          ? [
              `リーチ：${nextPlayers
                .filter((p) => reachPlayerIds.includes(p.id))
                .map((p) => p.name)
                .join('・')}`,
            ]
          : []),
        `自由記述可能：${nextPlayers
          .filter((p) => freeTopicEnabledPlayerIdsNext.includes(p.id))
          .map((p) => p.name)
          .join('・')}`,
        ...(baseGame.log || []),
      ].slice(0, 10),
    });

    setNumberInput('');
  }

  async function handleSelectTopic(topic) {
    if (!game || !isMyTurn || game.phase !== BIBI_BINGO_PHASES.TOPIC_SELECT) return;

    const isAutoTopic = topic.inputPlayer === 'auto' && typeof topic.answer === 'number';

    const selectedTopic = {
      ...topic,
      inputPlayerType: isAutoTopic ? 'auto' : 'turn',
      inputPlayerId: isAutoTopic ? '' : playerId,
      inputPlayerName: isAutoTopic ? '自動判定' : currentTurnPlayer?.name || '入力担当',
    };

    setNumberInput('');

    if (isAutoTopic) {
      await applyNumberResult(game, selectedTopic, topic.answer);
      return;
    }

    await updateGame({
      ...game,
      phase: BIBI_BINGO_PHASES.NUMBER_INPUT,
      selectedTopic,
      currentNumber: null,
      lastOpenedPlayerIds: [],
      log: [
        `お題：${selectedTopic.title}`,
        `${selectedTopic.inputPlayerName}さんが数字を入力します。`,
        ...(game.log || []),
      ].slice(0, 10),
    });
  }

  async function handleSelectFreeTopic() {
    if (!game || !canUseFreeTopic || !freeTopicText.trim()) return;

    const topic = {
      id: `free-${Date.now()}`,
      templateId: 'free',
      title: freeTopicText.trim(),
      inputPlayer: 'turn',
      inputPlayerType: 'turn',
      inputPlayerId: playerId,
      inputPlayerName: currentTurnPlayer?.name || '入力担当',
      targetPlayerId: '',
      targetPlayerName: '',
      isFreeTopic: true,
      rawId: `free-${freeTopicText.trim()}`,
    };

    setFreeTopicText('');
    await handleSelectTopic(topic);
  }

  async function handleSubmitNumber() {
    if (!game || !isNumberInputPlayer || game.phase !== BIBI_BINGO_PHASES.NUMBER_INPUT) return;
    await applyNumberResult(game, game.selectedTopic, numberInput);
  }

  async function handleNextTurn() {
    if (!game || game.phase !== BIBI_BINGO_PHASES.NUMBER_RESULT) return;

    const nextTurnIndex = game.nextTurnIndex ?? getNextTurnIndex(gamePlayers, game.turnIndex || 0);
    const nextTurnPlayer = gamePlayers[nextTurnIndex];
    const freeTopicEnabledPlayerIdsNext = canCreateFreeTopic(gamePlayers);

    await updateGame({
      ...game,
      phase: BIBI_BINGO_PHASES.TOPIC_SELECT,
      turnIndex: nextTurnIndex,
      currentTurnPlayerId: nextTurnPlayer.id,
      topicChoices: buildTopicChoices(gamePlayers),
      selectedTopic: null,
      currentNumber: null,
      freeTopicEnabledPlayerIds: freeTopicEnabledPlayerIdsNext,
      freeTopicEnabledForPlayerId: '',
      nextTurnIndex: null,
      nextTurnPlayerId: '',
      log: [`${nextTurnPlayer.name}さんのターンです。`, ...(game.log || [])].slice(0, 10),
    });
  }

  useGameSession({
    isSetup: !game,
    isResult: game?.phase === BIBI_BINGO_PHASES.FINAL,
    onEnd: () => updateGame({
      ...game,
      winner: game.winner || { winners: sortedPlayers.slice(0, 1) },
      phase: BIBI_BINGO_PHASES.FINAL,
    }),
    onReplaySame: handleStartGame,
    onReplaySettings: handleResetGame,
  });

  if (!game) {
    return (
      <div className="bibi-game">
        <section className="bibi-card">
          <p className="bibi-eyebrow">BI・BI・BINGO</p>
          <h2>BI・BI・ビンゴ‼</h2>
          <p>身の回りにある数字を使って穴を開ける、複数端末専用ビンゴゲームです。</p>

          <div className="bibi-rule-box">
            <span>ルール確認</span>
            <img src={RULE_IMAGE_PATH} alt="BI・BI・ビンゴ ルール" />
          </div>

          <div className="bibi-player-list">
            {roomPlayers.map((player) => (
              <div key={player.id} className="bibi-player-row">
                <span>{player.name}</span>
                <small>{player.isHost ? 'ホスト' : 'ゲスト'}</small>
              </div>
            ))}
          </div>

          {roomPlayers.length < BIBI_BINGO_MIN_PLAYERS ? (
            <p className="bibi-message">
              2人以上で遊べます。あと{BIBI_BINGO_MIN_PLAYERS - roomPlayers.length}人必要です。
            </p>
          ) : null}

          {isHost ? (
            <button
              type="button"
              className="bibi-primary-btn"
              onClick={handleStartGame}
              disabled={roomPlayers.length < BIBI_BINGO_MIN_PLAYERS}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="bibi-message">ホストがゲームを開始するまで待ってください。</p>
          )}
        </section>
      </div>
    );
  }

  if (game.phase === BIBI_BINGO_PHASES.FINAL) {
    const winners = game.winner?.winners || [];

    return (
      <div className="bibi-game">
        <section className="bibi-card game-result-screen">
          <p className="bibi-eyebrow">BINGO</p>
          <h2>ビンゴ！</h2>

          <div className="bibi-winner-box">
            <span>勝者</span>
            <strong>{winners.map((player) => player.name).join('・')}</strong>
          </div>

          <BingoCard card={me?.card || []} highlightNumber={game.currentNumber} />

          <ScoreBoard players={sortedPlayers} />

          {isHost ? (
            <button type="button" className="bibi-primary-btn" onClick={handleResetGame}>
              もう一度遊ぶ
            </button>
          ) : null}
        </section>
      </div>
    );
  }

  return (
    <div className="bibi-game">
      <section className="bibi-board-card">
        <div className="bibi-status-box">
          <p className="bibi-eyebrow">BI・BI・BINGO</p>
          <h2>{currentTurnPlayer?.name || '誰か'}さんのターン</h2>

          {game.selectedTopic ? (
            <div className="bibi-topic-box">
              <span>今回のお題</span>
              <strong>{game.selectedTopic.title}</strong>
            </div>
          ) : null}

          {game.currentNumber ? (
            <div className="bibi-number-box">
              <span>今回の数字</span>
              <strong>{game.currentNumber}</strong>
            </div>
          ) : null}
        </div>

        <BingoCard card={me?.card || []} highlightNumber={game.currentNumber} />

        {game.phase === BIBI_BINGO_PHASES.TOPIC_SELECT ? (
          <div className="bibi-action-box">
            {isMyTurn ? (
              <>
                <h3>お題を選んでください</h3>

                <div className="bibi-topic-choice-list">
                  {(game.topicChoices || []).map((topic) => (
                    <button key={topic.id} type="button" onClick={() => handleSelectTopic(topic)}>
                      {topic.title}
                    </button>
                  ))}
                </div>

                {canUseFreeTopic ? (
                  <div className="bibi-free-topic-box">
                    <h3>自由にお題を作る</h3>
                    <p className="bibi-message">
                      現在、一番穴が少ないため自由にお題を作れます。
                    </p>
                    <input
                      type="text"
                      value={freeTopicText}
                      onChange={(event) => setFreeTopicText(event.target.value)}
                      placeholder="自由にお題を入力"
                    />
                    <button
                      type="button"
                      className="bibi-primary-btn"
                      onClick={handleSelectFreeTopic}
                      disabled={!freeTopicText.trim()}
                    >
                      このお題にする
                    </button>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="bibi-message">{currentTurnPlayer?.name}さんがお題を選んでいます。</p>
            )}
          </div>
        ) : null}

        {game.phase === BIBI_BINGO_PHASES.NUMBER_INPUT ? (
          <div className="bibi-action-box">
            {isNumberInputPlayer ? (
              <>
                <h3>{getInputPlayerName(game, gamePlayers)}さん、数字を入力してください</h3>
                <input
                  type="number"
                  value={numberInput}
                  onChange={(event) => setNumberInput(event.target.value)}
                  placeholder="数字を入力"
                />
                <button
                  type="button"
                  className="bibi-primary-btn"
                  onClick={handleSubmitNumber}
                  disabled={!numberInput}
                >
                  決定
                </button>
              </>
            ) : (
              <p className="bibi-message">
                {getInputPlayerName(game, gamePlayers)}さんが数字を入力しています。
              </p>
            )}
          </div>
        ) : null}

        {game.phase === BIBI_BINGO_PHASES.NUMBER_RESULT ? (
          <div className="bibi-action-box">
            <h3>結果</h3>
            <p>
              {game.lastOpenedPlayerIds?.includes(playerId)
                ? 'あなたのカードが開きました！'
                : 'あなたのカードにはありませんでした。'}
            </p>

            {game.reachPlayerIds?.length > 0 ? (
              <p className="bibi-reach-message">
                リーチ：
                {gamePlayers
                  .filter((player) => game.reachPlayerIds.includes(player.id))
                  .map((player) => player.name)
                  .join('・')}
              </p>
            ) : null}

            {freeTopicEnabledPlayerIds.length > 0 ? (
              <p className="bibi-reach-message">
                自由記述可能：
                {gamePlayers
                  .filter((player) => freeTopicEnabledPlayerIds.includes(player.id))
                  .map((player) => player.name)
                  .join('・')}
              </p>
            ) : null}

            {isMyTurn ? (
              <button type="button" className="bibi-primary-btn" onClick={handleNextTurn}>
                次のターンへ
              </button>
            ) : (
              <p className="bibi-message">
                {currentTurnPlayer?.name}さんが次へ進めるまで待ってください。
              </p>
            )}
          </div>
        ) : null}

        <ScoreBoard players={sortedPlayers} />

        <div className="bibi-log">
          <h3>ログ</h3>
          {(game.log || []).map((log, index) => (
            <p key={`${log}-${index}`}>{log}</p>
          ))}
        </div>
      </section>
    </div>
  );
}

function BingoCard({ card, highlightNumber }) {
  return (
    <div className="bibi-bingo-card">
      {card.map((cell, index) => (
        <div
          key={`${cell.number}-${index}`}
          className={[
            'bibi-bingo-cell',
            cell.opened ? 'opened' : '',
            cell.free ? 'free' : '',
            cell.number === highlightNumber ? 'highlight' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {cell.number}
        </div>
      ))}
    </div>
  );
}

function ScoreBoard({ players }) {
  return (
    <div className="bibi-score-list">
      {players.map((player) => (
        <div key={player.id} className="bibi-score-row">
          <span>
            {player.name}
            {player.hasReach && !player.hasBingo ? ' / リーチ' : ''}
            {player.hasBingo ? ' / ビンゴ' : ''}
          </span>
          <strong>{player.openedCount || 0}穴</strong>
        </div>
      ))}
    </div>
  );
}

export default OnlineBibiBingoGame;

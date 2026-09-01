import { useEffect, useMemo, useState } from 'react';
import wordText from '../../data/words.txt?raw';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import './KansouGoiGame.css';

const RULE_IMAGE_PATH = '/rules/kansou-goi-1.png';

const NORMAL_LETTERS = [
  'あ','い','う','え','お',
  'か','き','く','け','こ',
  'さ','し','す','せ','そ',
  'た','ち','つ','て','と',
  'な','に','ぬ','ね','の',
  'は','ひ','ふ','へ','ほ',
  'ま','み','む','め','も',
  'や','ゆ','よ',
  'ら','り','る','れ','ろ',
  'わ','ん',
];

const SPECIAL_LETTERS = [
  'が','ぎ','ぐ','げ','ご',
  'ざ','じ','ず','ぜ','ぞ',
  'だ','ぢ','づ','で','ど',
  'ば','び','ぶ','べ','ぼ',
  'ぱ','ぴ','ぷ','ぺ','ぽ',
  'ー','ー',
];

const SMALL_LETTERS = [
  'ぁ','ぃ','ぅ','ぇ','ぉ',
  'っ',
  'ゃ','ゅ','ょ',
];

const BOARD_SIZE = 10;
const ONLINE_TURN_TIME_LIMIT = 45;

function shuffle(array) {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));

    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function pickRandom(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function pickSpecialCount() {
  const random = Math.random();

  if (random < 0.5) return 0;
  if (random < 0.8) return 1;
  if (random < 0.95) return 2;

  return 3;
}

function createBoard() {
  const specialCount = pickSpecialCount();
  const smallCount = Math.random() < 0.45 ? 1 : 0;
  const normalCount = BOARD_SIZE - specialCount - smallCount;

  return shuffle([
    ...Array.from({ length: normalCount }, () => pickRandom(NORMAL_LETTERS)),
    ...Array.from({ length: specialCount }, () => pickRandom(SPECIAL_LETTERS)),
    ...Array.from({ length: smallCount }, () => pickRandom(SMALL_LETTERS)),
  ]);
}

function calculateScore(length) {
  if (length === 2) return 2;
  if (length === 3) return 4;
  if (length === 4) return 7;
  if (length === 5) return 11;

  return 15;
}

function canMakeWord(word, board) {
  const counts = {};

  board.forEach((letter) => {
    counts[letter] = (counts[letter] || 0) + 1;
  });

  for (const char of word) {
    if (!counts[char]) return false;

    counts[char] -= 1;
  }

  return true;
}

function getNextActivePlayerIndex(players, currentPlayer, retiredPlayers) {
  const activeIndexes = players
    .map((_, index) => index)
    .filter((index) => !retiredPlayers.includes(index));

  if (activeIndexes.length <= 1) {
    return null;
  }

  let next = currentPlayer;

  for (let i = 0; i < players.length; i += 1) {
    next = (next + 1) % players.length;

    if (!retiredPlayers.includes(next)) {
      return next;
    }
  }

  return null;
}

function getRemainingPossibleWords(dictionaryArray, board, usedWords) {
  return dictionaryArray
    .filter((word) => word.length >= 2)
    .filter((word) => word.length <= board.length)
    .filter((word) => !usedWords.includes(word))
    .filter((word) => canMakeWord(word, board))
    .sort((a, b) => b.length - a.length || a.localeCompare(b, 'ja'));
}

export function OnlineKansouGoiGame({
  room,
  roomId,
  playerId,
}) {
  const players = room?.players || [];
  const gameData = room?.kansouGoi || {};

  const dictionaryArray = useMemo(() => {
    return wordText
      .split('\n')
      .map((word) => word.trim())
      .filter(Boolean);
  }, []);

  const dictionary = useMemo(() => {
    return new Set(dictionaryArray);
  }, [dictionaryArray]);

  const phase = gameData.phase || 'waiting';
  const board = gameData.board || [];
  const scores = gameData.scores || {};
  const usedWords = gameData.usedWords || [];
  const retiredPlayers = gameData.retiredPlayers || [];
  const currentPlayer = gameData.currentPlayer || 0;
  const selectedIndexes = gameData.selectedIndexes || {};
  const currentWords = gameData.currentWords || {};
  const remainingWords = gameData.remainingWords || [];
  const message = gameData.message || '単語を作ってください';
  const turnEndsAt = gameData.turnEndsAt || null;

  const isFinished = phase === 'result';

  const myPlayer = players.find((player) => player.id === playerId);
  const myIndex = players.findIndex((player) => player.id === playerId);

  const activePlayer = players[currentPlayer];
  const activePlayerId = activePlayer?.id;

  const mySelected = selectedIndexes[playerId] || [];
  const myCurrentWord = currentWords[playerId] || '';

  const activeSelected = activePlayerId ? selectedIndexes[activePlayerId] || [] : [];
  const activeCurrentWord = activePlayerId ? currentWords[activePlayerId] || '' : '';

  const isMyTurn = currentPlayer === myIndex;
  const isHost = room?.hostId === playerId;

  const [turnTimeLeft, setTurnTimeLeft] = useState(ONLINE_TURN_TIME_LIMIT);
  const [hasAutoRetired, setHasAutoRetired] = useState(false);

  useEffect(() => {
    setHasAutoRetired(false);
  }, [currentPlayer, turnEndsAt]);

  useEffect(() => {
    if (phase !== 'play' || !turnEndsAt || isFinished) return undefined;

    const timer = window.setInterval(() => {
      const remain = Math.max(0, Math.ceil((turnEndsAt - Date.now()) / 1000));
      setTurnTimeLeft(remain);

      if (isMyTurn && remain <= 0 && !hasAutoRetired) {
        setHasAutoRetired(true);
        window.clearInterval(timer);
        retirePlayer();
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [phase, turnEndsAt, isMyTurn, isFinished, hasAutoRetired]);

  function rebuildWord(indexes) {
    return indexes.map((index) => board[index]).join('');
  }

  async function startGame() {
    if (!isHost) return;

    const initialScores = {};

    players.forEach((player) => {
      initialScores[player.id] = 0;
    });

    await updateRoomState(roomId, {
      status: 'playing',

      kansouGoi: {
        phase: 'play',
        board: createBoard(),
        scores: initialScores,
        usedWords: [],
        retiredPlayers: [],
        currentPlayer: 0,
        selectedIndexes: {},
        currentWords: {},
        remainingWords: [],
        message: '単語を作ってください',
        turnEndsAt: Date.now() + ONLINE_TURN_TIME_LIMIT * 1000,
      },

      state: {
        ...(room?.state || {}),
        selectedGameTitle: '換装語彙',
        updatedAt: Date.now(),
      },
    });
  }

  async function finishGameWithData({
    nextUsedWords = usedWords,
    nextRetiredPlayers = retiredPlayers,
    nextScores = scores,
    nextMessage = message,
  } = {}) {
    const possibleWords = getRemainingPossibleWords(
      dictionaryArray,
      board,
      nextUsedWords,
    );

    await updateRoomState(roomId, {
      kansouGoi: {
        ...gameData,
        phase: 'result',
        scores: nextScores,
        usedWords: nextUsedWords,
        retiredPlayers: nextRetiredPlayers,
        selectedIndexes: {},
        currentWords: {},
        remainingWords: possibleWords,
        message: nextMessage,
        turnEndsAt: null,
      },
    });
  }

  async function toggleLetter(index) {
    if (!isMyTurn || isFinished) return;

    let nextIndexes = [];

    if (mySelected.includes(index)) {
      nextIndexes = mySelected.filter((item) => item !== index);
    } else {
      nextIndexes = [...mySelected, index];
    }

    const nextWord = rebuildWord(nextIndexes);

    await updateRoomState(roomId, {
      kansouGoi: {
        ...gameData,

        selectedIndexes: {
          ...selectedIndexes,
          [playerId]: nextIndexes,
        },

        currentWords: {
          ...currentWords,
          [playerId]: nextWord,
        },

        message: `${myPlayer.name}が「${nextWord || 'ことば'}」を作成中`,
      },
    });
  }

  async function clearSelection() {
    if (!isMyTurn || isFinished) return;

    await updateRoomState(roomId, {
      kansouGoi: {
        ...gameData,

        selectedIndexes: {
          ...selectedIndexes,
          [playerId]: [],
        },

        currentWords: {
          ...currentWords,
          [playerId]: '',
        },

        message: `${myPlayer.name}が選択を消しました`,
      },
    });
  }

  async function submitWord() {
    if (!isMyTurn || isFinished) return;

    const word = myCurrentWord.trim();

    if (word.length < 2) {
      window.alert('2文字以上必要です');
      return;
    }

    if (usedWords.includes(word)) {
      window.alert('その単語は使用済みです');
      return;
    }

    if (!dictionary.has(word)) {
      window.alert('辞書にない単語です');
      return;
    }

    const gained = calculateScore(word.length);

    const nextScores = {
      ...scores,
      [playerId]: (scores[playerId] || 0) + gained,
    };

    const nextUsedWords = [...usedWords, word];

    const nextSelectedIndexes = {
      ...selectedIndexes,
      [playerId]: [],
    };

    const nextCurrentWords = {
      ...currentWords,
      [playerId]: '',
    };

    const nextMessage = `${myPlayer.name} が「${word}」で +${gained}点`;

    const nextPlayer = getNextActivePlayerIndex(
      players,
      currentPlayer,
      retiredPlayers,
    );

    if (nextPlayer === null) {
      await finishGameWithData({
        nextUsedWords,
        nextRetiredPlayers: retiredPlayers,
        nextScores,
        nextMessage,
      });

      return;
    }

    await updateRoomState(roomId, {
      kansouGoi: {
        ...gameData,
        scores: nextScores,
        usedWords: nextUsedWords,
        selectedIndexes: nextSelectedIndexes,
        currentWords: nextCurrentWords,
        currentPlayer: nextPlayer,
        message: nextMessage,
        turnEndsAt: Date.now() + ONLINE_TURN_TIME_LIMIT * 1000,
      },
    });
  }

  async function retirePlayer() {
    if (!isMyTurn || isFinished) return;

    const nextRetiredPlayers = [
      ...new Set([...retiredPlayers, myIndex]),
    ];

    const nextSelectedIndexes = {
      ...selectedIndexes,
      [playerId]: [],
    };

    const nextCurrentWords = {
      ...currentWords,
      [playerId]: '',
    };

    const nextMessage = `${myPlayer.name} がリタイアしました`;

    const activeLeft = players.length - nextRetiredPlayers.length;

    if (activeLeft <= 1) {
      await finishGameWithData({
        nextUsedWords: usedWords,
        nextRetiredPlayers,
        nextScores: scores,
        nextMessage,
      });

      return;
    }

    const nextPlayer = getNextActivePlayerIndex(
      players,
      currentPlayer,
      nextRetiredPlayers,
    );

    await updateRoomState(roomId, {
      kansouGoi: {
        ...gameData,
        retiredPlayers: nextRetiredPlayers,
        selectedIndexes: nextSelectedIndexes,
        currentWords: nextCurrentWords,
        currentPlayer: nextPlayer ?? currentPlayer,
        message: nextMessage,
        turnEndsAt: Date.now() + ONLINE_TURN_TIME_LIMIT * 1000,
      },
    });
  }

  function getRanking() {
    return [...players]
      .map((player) => ({
        ...player,
        score: scores[player.id] || 0,
      }))
      .sort((a, b) => b.score - a.score);
  }

  if (!myPlayer) {
    return null;
  }

  const returnToSettings = () => updateRoomState(roomId, {
    kansouGoi: { ...gameData, phase: 'waiting' },
  });

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'result',
    onEnd: () => updateRoomState(roomId, { kansouGoi: { ...gameData, phase: 'result' } }),
    onReplaySame: startGame,
    onReplaySettings: returnToSettings,
  });

  if (phase === 'waiting') {
    return (
      <div className="goi-kasou-game">
        <section className="screen-card">
          <p className="eyebrow">ONLINE KANSOU GOI</p>

          <h2>換装語彙</h2>

          <div
            className="goi-player-row"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '10px',
            }}
          >
            <div className="goi-player-card">
              <span>参加人数</span>
              <strong>{players.length}</strong>
            </div>

            <div className="goi-player-card">
              <span>あなた</span>
              <strong>{myPlayer.name}</strong>
            </div>
          </div>

          <div className="ae-online-rule-box">
            <img
              src={RULE_IMAGE_PATH}
              alt="換装語彙 ルール"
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
            <p className="goi-message">
              ホストの開始を待っています
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'play') {
    return (
      <div className="goi-kasou-game">
        <section className="screen-card">
          <p className="eyebrow">ONLINE KANSOU GOI</p>

          <h2>換装語彙</h2>

          <div
            className="goi-player-row"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '10px',
            }}
          >
            {players.map((player, index) => (
              <div
                key={player.id}
                className={[
                  'goi-player-card',
                  currentPlayer === index ? 'active' : '',
                  retiredPlayers.includes(index) ? 'retired' : '',
                ].join(' ')}
              >
                <span>{player.name}</span>
                <strong>{scores[player.id] || 0}点</strong>

                {retiredPlayers.includes(index) ? (
                  <small>リタイア</small>
                ) : null}
              </div>
            ))}
          </div>

          <p className="goi-turn">
            現在：{activePlayer?.name}の番
          </p>

          {!isFinished ? (
            <div className={`goi-turn-timer ${turnTimeLeft <= 10 ? 'danger' : ''}`}>
              残り {turnTimeLeft} 秒
            </div>
          ) : null}

          {!isMyTurn ? (
            <p className="goi-message">
              観戦中：{activePlayer?.name}が操作しています
            </p>
          ) : (
            <p className="goi-message">{message}</p>
          )}

          <div
            style={{
              opacity: isMyTurn ? 1 : 0.55,
              filter: isMyTurn ? 'none' : 'brightness(0.75)',
              transition: '0.2s opacity, 0.2s filter',
            }}
          >
            <div className="goi-board">
              {board.map((letter, index) => (
                <button
                  key={`${letter}-${index}`}
                  type="button"
                  className={[
                    'goi-letter',
                    activeSelected.includes(index) ? 'selected' : '',
                    SMALL_LETTERS.includes(letter) ? 'small-letter' : '',
                  ].join(' ')}
                  onClick={() => toggleLetter(index)}
                  disabled={!isMyTurn}
                >
                  {letter}
                </button>
              ))}
            </div>

            <div className="goi-current-word">
              {activeCurrentWord || 'ことばをつくる'}
            </div>
          </div>

          <div className="button-row">
            <button
              type="button"
              className="primary-btn"
              onClick={submitWord}
              disabled={!isMyTurn}
            >
              決定
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={clearSelection}
              disabled={!isMyTurn}
            >
              消す
            </button>

            <button
              type="button"
              className="danger-btn"
              onClick={retirePlayer}
              disabled={!isMyTurn}
            >
              リタイア
            </button>
          </div>

          <div className="goi-used-words">
            <h3>使用済み単語</h3>

            <div className="goi-used-list">
              {usedWords.length > 0 ? (
                usedWords.map((word, index) => (
                  <span key={`${word}-${index}`}>{word}</span>
                ))
              ) : (
                <span>まだありません</span>
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="goi-kasou-game">
      <section className="screen-card game-result-screen">
        <p className="eyebrow">RESULT</p>

        <h2>最終結果</h2>

        <div className="ranking-final-list">
          {getRanking().map((player, index) => (
            <div
              key={player.id}
              className="ranking-final-card"
            >
              <strong>{index + 1}位</strong>
              <span>{player.name}</span>
              <small>{player.score}点</small>
            </div>
          ))}
        </div>

        <div className="goi-used-words">
          <h3>使用済み単語</h3>

          <div className="goi-used-list">
            {usedWords.length > 0 ? (
              usedWords.map((word, index) => (
                <span key={`${word}-result-${index}`}>{word}</span>
              ))
            ) : (
              <span>まだありません</span>
            )}
          </div>
        </div>

        <div className="goi-used-words">
          <h3>出てこなかった単語</h3>

          <div className="goi-used-list">
            {remainingWords.length > 0 ? (
              remainingWords.map((word) => (
                <span key={word}>{word}</span>
              ))
            ) : (
              <span>すべて出ました</span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

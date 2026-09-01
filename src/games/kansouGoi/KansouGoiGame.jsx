import { useEffect, useMemo, useState } from 'react';
import wordText from '../../data/words.txt?raw';
import './KansouGoiGame.css';
import { GameSetup } from '../../components/GameSetup';
import { useGameSession } from '../../components/GameSessionContext';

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
const SOLO_TIME_LIMIT = 180;
const MULTI_TURN_TIME_LIMIT = 60;
const SOLO_HISTORY_KEY = 'kansou-goi-solo-history';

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

function shuffle(array) {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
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

function getRemainingPossibleWords(dictionaryArray, board, usedWords) {
  const usedSet = new Set(usedWords);

  return dictionaryArray
    .filter((word) => word.length >= 2)
    .filter((word) => word.length <= board.length)
    .filter((word) => !usedSet.has(word))
    .filter((word) => canMakeWord(word, board))
    .sort((a, b) => b.length - a.length || a.localeCompare(b, 'ja'));
}

function readSoloHistory() {
  try {
    const raw = window.localStorage.getItem(SOLO_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item) => item && typeof item.name === 'string' && Number.isFinite(item.score))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  } catch {
    return [];
  }
}

function saveSoloHistory(history) {
  try {
    window.localStorage.setItem(SOLO_HISTORY_KEY, JSON.stringify(history.slice(0, 5)));
  } catch {
    // localStorage が使えない環境では何もしない
  }
}

export function KansouGoiGame({ players = [] }) {
  const incomingNames = useMemo(() => {
    const names =
      players.length > 0
        ? players.map((p, index) => p?.name?.trim() || `プレイヤー${index + 1}`)
        : ['プレイヤー1'];

    return names.slice(0, 6);
  }, [players]);

  const dictionaryArray = useMemo(() => {
    return wordText
      .split('\n')
      .map((word) => word.trim())
      .filter(Boolean);
  }, []);

  const dictionary = useMemo(() => new Set(dictionaryArray), [dictionaryArray]);

  const [screen, setScreen] = useState('mode');
  const [gameMode, setGameMode] = useState('solo');

  const [setupPlayerNames, setSetupPlayerNames] = useState(['プレイヤー1']);
  const [setupError, setSetupError] = useState('');

  const [soloHistory, setSoloHistory] = useState(() => readSoloHistory());
  const [isSoloHistoryOpen, setIsSoloHistoryOpen] = useState(false);

  const [board, setBoard] = useState(createBoard);
  const [selectedIndexes, setSelectedIndexes] = useState([]);
  const [currentWord, setCurrentWord] = useState('');
  const [playerNames, setPlayerNames] = useState(['プレイヤー1']);
  const [scores, setScores] = useState([0]);
  const [retiredPlayers, setRetiredPlayers] = useState([]);
  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [usedWords, setUsedWords] = useState([]);
  const [message, setMessage] = useState('単語を作ってください');
  const [isFinished, setIsFinished] = useState(false);
  const [remainingWords, setRemainingWords] = useState([]);
  const [timeLeft, setTimeLeft] = useState(SOLO_TIME_LIMIT);
  const [turnTimeLeft, setTurnTimeLeft] = useState(MULTI_TURN_TIME_LIMIT);
  const [hasRecordedSoloScore, setHasRecordedSoloScore] = useState(false);

  const playerCount = playerNames.length;
  const isSolo = playerCount === 1;

  useEffect(() => {
    if (screen !== 'play' || !isSolo || isFinished) return undefined;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finishGame(usedWords, retiredPlayers);
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [screen, isSolo, isFinished, usedWords, retiredPlayers]);

  useEffect(() => {
    if (
      screen !== 'play' ||
      isSolo ||
      isFinished ||
      retiredPlayers.includes(currentPlayer)
    ) {
      return undefined;
    }

    setTurnTimeLeft(MULTI_TURN_TIME_LIMIT);

    const timer = window.setInterval(() => {
      setTurnTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          retireCurrentPlayer();
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [screen, isSolo, isFinished, currentPlayer, retiredPlayers]);

  useEffect(() => {
    if (!isFinished || !isSolo || hasRecordedSoloScore) return;

    const record = {
      name: playerNames[0] || 'プレイヤー1',
      score: scores[0] || 0,
      usedCount: usedWords.length,
      createdAt: Date.now(),
    };

    setSoloHistory((prev) => {
      const nextHistory = [...prev, record]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);

      saveSoloHistory(nextHistory);
      return nextHistory;
    });

    setHasRecordedSoloScore(true);
  }, [isFinished, isSolo, hasRecordedSoloScore, playerNames, scores, usedWords.length]);

  function goToSetup(nextMode) {
    setGameMode(nextMode);
    setSetupError('');

    if (nextMode === 'solo') {
      setSetupPlayerNames([incomingNames[0] || 'プレイヤー1']);
    } else {
      const count = Math.min(Math.max(incomingNames.length, 2), 6);
      setSetupPlayerNames(
        Array.from({ length: count }, (_, index) => incomingNames[index] || `プレイヤー${index + 1}`)
      );
    }

    setScreen('setup');
  }

  function startGame() {
    const count = setupPlayerNames.length;
    const min = gameMode === 'solo' ? 1 : 2;

    if (count < min || count > 6) {
      setSetupError(
        gameMode === 'solo'
          ? '一人用は1人で開始してください。'
          : '2人以上用は2〜6人で開始してください。'
      );
      return;
    }

    const names = setupPlayerNames.map((name, index) =>
      name.trim() || `プレイヤー${index + 1}`
    );

    setBoard(createBoard());
    setSelectedIndexes([]);
    setCurrentWord('');
    setPlayerNames(names);
    setScores(Array(count).fill(0));
    setRetiredPlayers([]);
    setCurrentPlayer(0);
    setUsedWords([]);
    setMessage('単語を作ってください');
    setIsFinished(false);
    setRemainingWords([]);
    setTimeLeft(SOLO_TIME_LIMIT);
    setTurnTimeLeft(MULTI_TURN_TIME_LIMIT);
    setHasRecordedSoloScore(false);
    setSetupError('');
    setScreen('play');
  }

  function rebuildCurrentWord(indexes) {
    return indexes.map((i) => board[i]).join('');
  }

  function finishGame(nextUsedWords = usedWords, nextRetiredPlayers = retiredPlayers) {
    const possibleWords = getRemainingPossibleWords(dictionaryArray, board, nextUsedWords);
    const activeIndexes = playerNames
      .map((_, index) => index)
      .filter((index) => !nextRetiredPlayers.includes(index));

    setRemainingWords(possibleWords);
    setIsFinished(true);
    clearSelection();

    if (isSolo) {
      setMessage(`タイムアップ！ ${scores[0]}点`);
      return;
    }

    if (activeIndexes.length === 1) {
      setMessage(`${playerNames[activeIndexes[0]]}の勝利！`);
      return;
    }

    const maxScore = Math.max(...scores);
    const winners = playerNames.filter((_, index) => scores[index] === maxScore);
    setMessage(`勝者：${winners.join('・')}`);
  }

  function moveToNextActivePlayer(nextRetiredPlayers = retiredPlayers) {
    if (isSolo) return;

    const activeIndexes = playerNames
      .map((_, index) => index)
      .filter((index) => !nextRetiredPlayers.includes(index));

    if (activeIndexes.length <= 1) {
      finishGame(usedWords, nextRetiredPlayers);
      return;
    }

    let next = currentPlayer;

    for (let i = 0; i < playerCount; i += 1) {
      next = (next + 1) % playerCount;

      if (!nextRetiredPlayers.includes(next)) {
        setCurrentPlayer(next);
        setTurnTimeLeft(MULTI_TURN_TIME_LIMIT);
        return;
      }
    }
  }

  function toggleLetter(index) {
    if (isFinished || retiredPlayers.includes(currentPlayer)) return;

    if (selectedIndexes.includes(index)) {
      const nextIndexes = selectedIndexes.filter((i) => i !== index);
      setSelectedIndexes(nextIndexes);
      setCurrentWord(rebuildCurrentWord(nextIndexes));
      return;
    }

    const nextIndexes = [...selectedIndexes, index];
    setSelectedIndexes(nextIndexes);
    setCurrentWord(rebuildCurrentWord(nextIndexes));
  }

  function clearSelection() {
    setSelectedIndexes([]);
    setCurrentWord('');
  }

  function submitWord() {
    if (isFinished) return;

    const word = currentWord.trim();

    if (word.length < 2) {
      setMessage('2文字以上必要です');
      return;
    }

    if (usedWords.includes(word)) {
      setMessage('その単語は使用済みです');
      return;
    }

    if (!dictionary.has(word)) {
      setMessage('辞書にない単語です');
      return;
    }

    const gained = calculateScore(word.length);
    const nextScores = [...scores];
    const nextUsedWords = [...usedWords, word];

    nextScores[currentPlayer] += gained;

    setScores(nextScores);
    setUsedWords(nextUsedWords);
    clearSelection();
    setMessage(`${word} +${gained}点`);

    if (!isSolo) {
      moveToNextActivePlayer();
    }
  }

  function retireCurrentPlayer() {
    if (isFinished) return;

    if (isSolo) {
      finishGame(usedWords, [0]);
      return;
    }

    const nextRetiredPlayers = Array.from(new Set([...retiredPlayers, currentPlayer]));
    const activeLeft = playerCount - nextRetiredPlayers.length;

    setRetiredPlayers(nextRetiredPlayers);
    clearSelection();

    if (activeLeft <= 1) {
      finishGame(usedWords, nextRetiredPlayers);
      return;
    }

    setMessage(`${playerNames[currentPlayer]}がリタイアしました`);
    moveToNextActivePlayer(nextRetiredPlayers);
  }

  function resetGame() {
    startGame();
  }

  function backToSetup() {
    setScreen('setup');
    setSelectedIndexes([]);
    setCurrentWord('');
    setIsFinished(false);
    setRemainingWords([]);
    setMessage('単語を作ってください');
    setTurnTimeLeft(MULTI_TURN_TIME_LIMIT);
  }

  useGameSession({
    isSetup: screen === 'mode' || screen === 'setup',
    isResult: isFinished,
    onEnd: () => finishGame(usedWords, retiredPlayers),
    onReplaySame: resetGame,
    onReplaySettings: backToSetup,
  });

  if (screen === 'mode') {
    return (
      <div className="game-stack goi-kasou-game">
        <section className="screen-card">
          <p className="eyebrow">KANSOU GOI</p>
          <h2>換装語彙</h2>

          <p className="goi-message">
            遊び方を選んでください。
          </p>

          <div className="button-row">
            <button type="button" className="primary-btn" onClick={() => goToSetup('solo')}>
              一人用
            </button>

            <button type="button" className="secondary-btn" onClick={() => goToSetup('multi')}>
              2人以上用
            </button>
          </div>

          <div className="goi-used-words">
            <h3>一人用 上位5位</h3>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => setIsSoloHistoryOpen((prev) => !prev)}
            >
              {isSoloHistoryOpen ? 'ログを閉じる' : 'ログを見る'}
            </button>

            {isSoloHistoryOpen ? (
              <div className="goi-used-list goi-history-list">
                {soloHistory.length > 0 ? (
                  soloHistory.map((item, index) => (
                    <span key={`${item.name}-${item.score}-${item.createdAt}`}>
                      {index + 1}位：{item.name} / {item.score}点
                    </span>
                  ))
                ) : (
                  <span>まだ記録はありません</span>
                )}
              </div>
            ) : null}
          </div>
        </section>
      </div>
    );
  }

  if (screen === 'setup') {
    return (
      <GameSetup
        title="換装語彙"
        eyebrow="KANSOU GOI"
        description={
          gameMode === 'solo'
            ? '一人用：3分タイムアタック'
            : '2人以上用：1手番60秒・時間切れで自動リタイア'
        }
        playerNames={setupPlayerNames}
        onPlayerNamesChange={setSetupPlayerNames}
        minPlayers={gameMode === 'solo' ? 1 : 2}
        maxPlayers={gameMode === 'solo' ? 1 : 6}
        errorMessage={setupError}
        onStart={startGame}
        startLabel="ゲーム開始"
      >
        <button
          type="button"
          className="secondary-btn"
          onClick={() => setScreen('mode')}
        >
          遊び方選択へ戻る
        </button>
      </GameSetup>
    );
  }

  return (
    <div className="game-stack goi-kasou-game">
      <section className="screen-card">
        <p className="eyebrow">KANSOU GOI</p>

        <h2>換装語彙</h2>

        {isSolo ? (
          <div className="goi-top-info">
            <span>残り時間：{timeLeft}秒</span>
            <span>スコア：{scores[0]}点</span>
          </div>
        ) : (
          <>
            <div
              className="goi-player-row"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '10px',
              }}
            >
              {playerNames.map((name, index) => (
                <div
                  key={`${name}-${index}`}
                  className={[
                    'goi-player-card',
                    currentPlayer === index && !retiredPlayers.includes(index) ? 'active' : '',
                    retiredPlayers.includes(index) ? 'retired' : '',
                  ].join(' ')}
                >
                  <span>{name}</span>
                  <strong>{scores[index]}点</strong>
                  {retiredPlayers.includes(index) ? <small>リタイア</small> : null}
                </div>
              ))}
            </div>

            {!isFinished ? (
              <>
                <p className="goi-turn">
                  現在：{playerNames[currentPlayer]}の番
                </p>

                <div className={`goi-turn-timer ${turnTimeLeft <= 10 ? 'danger' : ''}`}>
                  残り {turnTimeLeft} 秒
                </div>
              </>
            ) : null}
          </>
        )}

        <p className="goi-message">{message}</p>

        <div className="goi-board">
          {board.map((letter, index) => (
            <button
              key={`${letter}-${index}`}
              type="button"
              className={[
                'goi-letter',
                selectedIndexes.includes(index) ? 'selected' : '',
                SMALL_LETTERS.includes(letter) ? 'small-letter' : '',
              ].join(' ')}
              onClick={() => toggleLetter(index)}
              disabled={isFinished}
            >
              {letter}
            </button>
          ))}
        </div>

        <div className="goi-current-word">
          {currentWord || 'ことばをつくる'}
        </div>

        <div className="button-row">
          <button
            type="button"
            className="primary-btn"
            onClick={submitWord}
            disabled={isFinished}
          >
            決定
          </button>

          <button
            type="button"
            className="secondary-btn"
            onClick={clearSelection}
            disabled={isFinished}
          >
            消す
          </button>

          <button
            type="button"
            className="danger-btn"
            onClick={retireCurrentPlayer}
            disabled={isFinished}
          >
            リタイア
          </button>
        </div>

        <div className="goi-used-words">
          <h3>使用済み単語</h3>

          <div className="goi-used-list">
            {usedWords.length > 0 ? (
              usedWords.map((word) => (
                <span key={word}>{word}</span>
              ))
            ) : (
              <span>まだありません</span>
            )}
          </div>
        </div>

        {isFinished ? (
          <div className="goi-finish">
            {isSolo ? (
              <div className="goi-used-words">
                <h3>一人用 上位5位</h3>
                <div className="goi-used-list goi-history-list">
                  {soloHistory.length > 0 ? (
                    soloHistory.map((item, index) => (
                      <span key={`${item.name}-${item.score}-${item.createdAt}`}>
                        {index + 1}位：{item.name} / {item.score}点
                      </span>
                    ))
                  ) : (
                    <span>まだ記録はありません</span>
                  )}
                </div>
              </div>
            ) : null}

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

            <div className="button-row">
              <button type="button" className="primary-btn" onClick={resetGame}>
                もう一度遊ぶ
              </button>

              <button type="button" className="secondary-btn" onClick={backToSetup}>
                設定へ戻る
              </button>
            </div>
          </div>
        ) : (
          <div></div>
        )}
      </section>
    </div>
  );
}

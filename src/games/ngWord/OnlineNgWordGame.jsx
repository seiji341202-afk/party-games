import { useEffect, useMemo, useState } from 'react';
import { updateRoomState } from '../../firebase/roomApi';
import { useGameSession } from '../../components/GameSessionContext';
import {
  ngWordThemes,
  ngWordCandidates,
  NG_WORD_ROUND_COUNT,
  NG_WORD_TIME_LIMIT_SECONDS,
  NG_WORD_SURVIVE_SCORE,
} from './ngWordData';
import './OnlineNgWordGame.css';

const RULE_IMAGE_PATH = '/rules/ng-word-1.png';

function shuffle(array) {
  const copied = [...array];

  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }

  return copied;
}

function getRandomTheme() {
  return shuffle(ngWordThemes)[0];
}

function createNgWords(players) {
  const words = shuffle(ngWordCandidates).slice(0, players.length);
  const result = {};

  players.forEach((player, index) => {
    result[player.id] = words[index];
  });

  return result;
}

function createInitialScores(players) {
  const scores = {};

  players.forEach((player) => {
    scores[player.id] = 0;
  });

  return scores;
}

function getPlayerName(players, playerId) {
  return players.find((player) => player.id === playerId)?.name || 'プレイヤー';
}

function getRanking(players, scores) {
  return [...players]
    .map((player) => ({
      ...player,
      score: scores[player.id] || 0,
    }))
    .sort((a, b) => b.score - a.score);
}

export function OnlineNgWordGame({
  room,
  roomId,
  playerId,
}) {
  const players = room?.players || [];
  const gameData = room?.ngWord || {};

  const phase = gameData.phase || 'waiting';
  const round = gameData.round || 1;
  const theme = gameData.theme || '';
  const ngWords = gameData.ngWords || {};
  const outPlayers = gameData.outPlayers || [];
  const scores = gameData.scores || {};
  const message = gameData.message || 'ゲーム開始を待っています';

  const myPlayer = players.find((player) => player.id === playerId);
  const isHost = room?.hostId === playerId;

  const otherPlayers = players.filter((player) => player.id !== playerId);
  const isMeOut = outPlayers.includes(playerId);

  const alivePlayers = players.filter((player) => !outPlayers.includes(player.id));
  const ranking = useMemo(() => getRanking(players, scores), [players, scores]);

  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (phase !== 'talk') return undefined;

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 500);

    return () => window.clearInterval(timer);
  }, [phase]);

  const elapsedSeconds = Math.floor((now - (gameData.startedAt || now)) / 1000);
  const remainingSeconds = Math.max(
    0,
    (gameData.timeLimitSeconds || NG_WORD_TIME_LIMIT_SECONDS) - elapsedSeconds,
  );
  const timePercent =
    (remainingSeconds / (gameData.timeLimitSeconds || NG_WORD_TIME_LIMIT_SECONDS)) * 100;

  const minuteText = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const secondText = String(remainingSeconds % 60).padStart(2, '0');

    async function startGame() {
    if (!isHost || players.length < 2) return;

    await updateRoomState(roomId, {
      status: 'playing',
      ngWord: {
        phase: 'talk',
        round: 1,
        theme: getRandomTheme(),
        ngWords: createNgWords(players),
        outPlayers: [],
        scores: createInitialScores(players),
        startedAt: Date.now(),
        timeLimitSeconds: NG_WORD_TIME_LIMIT_SECONDS,
        message: '第1ラウンド開始！',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        selectedGameTitle: 'NGワード',
        text: 'NGワードを開始しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function markMeOut() {
    if (phase !== 'talk' || isMeOut) return;

    const nextOutPlayers = [...new Set([...outPlayers, playerId])];

    await updateRoomState(roomId, {
      ngWord: {
        ...gameData,
        outPlayers: nextOutPlayers,
        message: `${myPlayer.name} がアウトになりました`,
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: `${myPlayer.name} がアウトになりました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function finishRound() {
    if (!isHost || phase !== 'talk') return;

    const nextScores = { ...scores };

    players.forEach((player) => {
      if (!outPlayers.includes(player.id)) {
        nextScores[player.id] = (nextScores[player.id] || 0) + NG_WORD_SURVIVE_SCORE;
      }
    });

    await updateRoomState(roomId, {
      ngWord: {
        ...gameData,
        phase: 'roundResult',
        scores: nextScores,
        message: 'ラウンド結果を公開しました',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: 'ラウンド結果を公開しました',
        updatedAt: Date.now(),
      },
    });
  }

  async function nextRound() {
    if (!isHost) return;

    if (round >= NG_WORD_ROUND_COUNT) {
      await updateRoomState(roomId, {
        ngWord: {
          ...gameData,
          phase: 'final',
          message: '最終結果を表示しました',
          updatedAt: Date.now(),
        },
        state: {
          ...(room?.state || {}),
          text: '最終結果を表示しました',
          updatedAt: Date.now(),
        },
      });

      return;
    }

    await updateRoomState(roomId, {
      ngWord: {
        ...gameData,
        phase: 'talk',
        round: round + 1,
        theme: getRandomTheme(),
        ngWords: createNgWords(players),
        outPlayers: [],
        message: `第${round + 1}ラウンド開始！`,
        startedAt: Date.now(),
        timeLimitSeconds: NG_WORD_TIME_LIMIT_SECONDS,
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: `第${round + 1}ラウンドを開始しました`,
        updatedAt: Date.now(),
      },
    });
  }

  async function restartGame() {
    if (!isHost) return;

    await updateRoomState(roomId, {
      status: 'game-selected',
      ngWord: {
        phase: 'waiting',
        round: 1,
        theme: '',
        ngWords: {},
        outPlayers: [],
        scores: {},
        message: 'ゲーム開始を待っています',
        updatedAt: Date.now(),
      },
      state: {
        ...(room?.state || {}),
        text: 'NGワードの設定画面に戻りました',
        updatedAt: Date.now(),
      },
    });
  }

  useGameSession({
    isSetup: phase === 'waiting',
    isResult: phase === 'final',
    onEnd: () => updateRoomState(roomId, { ngWord: { ...gameData, phase: 'final' } }),
    onReplaySame: startGame,
    onReplaySettings: restartGame,
  });

  if (!myPlayer) {
    return null;
  }

  if (phase === 'waiting') {
    return (
      <div className="ng-word-game">
        <section className="screen-card ng-word-card">
          <p className="eyebrow">NG WORD</p>
          <h2>NGワード</h2>

          <p className="ng-word-lead">
            自分だけ見えないNGワードを避けながら、テーマに沿って会話するゲームです。
          </p>

          <div className="ng-word-info-grid">
            <div>
              <span>参加人数</span>
              <strong>{players.length}人</strong>
            </div>

            <div>
              <span>ラウンド</span>
              <strong>{NG_WORD_ROUND_COUNT}回</strong>
            </div>
          </div>

          <div className="ae-online-rule-box">
            <img
              src={RULE_IMAGE_PATH}
              alt="NGワード ルール"
            />
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={startGame}
              disabled={players.length < 2}
            >
              ゲーム開始
            </button>
          ) : (
            <p className="ng-word-message">
              ホストの開始を待っています。
            </p>
          )}

          {players.length < 2 ? (
            <p className="ng-word-message">
              2人以上で開始できます。
            </p>
          ) : null}
        </section>
      </div>
    );
  }

  if (phase === 'talk') {
    return (
      <div className="ng-word-game">
        <section className="screen-card ng-word-card">
          <p className="eyebrow">ROUND {round}</p>
          <h2>トーク開始</h2>

          <div className="ng-word-theme-box">
            <span>今回のテーマ</span>
            <strong>{theme}</strong>
          </div>

          <div className="ng-word-timer-box">
            <div className="ng-word-timer-header">
              <span>残り時間</span>
              <strong>{minuteText}:{secondText}</strong>
            </div>

            <div className="ng-word-timer-track">
              <div
                className="ng-word-timer-fill"
                style={{ width: `${timePercent}%` }}
              />
            </div>
          </div>

          <p className="ng-word-hidden">
            あなたのNGワードは表示されません。
          </p>

          <div className="ng-word-list">
            <h3>他プレイヤーのNGワード</h3>

            {otherPlayers.map((player) => (
              <div
                key={player.id}
                className={[
                  'ng-word-player-row',
                  outPlayers.includes(player.id) ? 'out' : '',
                ].join(' ')}
              >
                <strong>{player.name}</strong>
                <span>{ngWords[player.id]}</span>
                <em>{outPlayers.includes(player.id) ? 'OUT' : '生存中'}</em>
              </div>
            ))}
          </div>

          <div className="ng-word-status-box">
            <span>生存者</span>
            <strong>
              {alivePlayers.length} / {players.length}
            </strong>
            <small>{message}</small>
          </div>

          {isMeOut ? (
            <div className="ng-word-out-box">
              <p className="eyebrow">OUT</p>
              <h2>アウト！</h2>
              <p>ラウンド終了まで待ってください。</p>
            </div>
          ) : (
            <button
              type="button"
              className="danger-btn large-btn"
              onClick={markMeOut}
            >
              自分がNGワードを言った
            </button>
          )}

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={finishRound}
            >
              ラウンド終了
            </button>
          ) : (
            <p className="ng-word-message">
              ラウンド終了はホストが操作します。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'roundResult') {
    return (
      <div className="ng-word-game">
        <section className="screen-card ng-word-card">
          <p className="eyebrow">ROUND RESULT</p>
          <h2>第{round}ラウンド結果</h2>

          <div className="ng-word-result-list">
            {players.map((player) => {
              const isOut = outPlayers.includes(player.id);

              return (
                <div
                  key={player.id}
                  className={[
                    'ng-word-result-row',
                    isOut ? 'out' : 'safe',
                  ].join(' ')}
                >
                  <strong>{player.name}</strong>
                  <span>NG：{ngWords[player.id]}</span>
                  <em>
                    {isOut ? '+0点' : `+${NG_WORD_SURVIVE_SCORE}点`}
                  </em>
                </div>
              );
            })}
          </div>

          <div className="ng-word-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="ng-word-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={nextRound}
            >
              {round >= NG_WORD_ROUND_COUNT ? '最終結果へ' : '次のラウンド'}
            </button>
          ) : (
            <p className="ng-word-message">
              ホストの操作を待っています。
            </p>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'final') {
    const topScore = ranking[0]?.score || 0;
    const winners = ranking.filter((player) => player.score === topScore);

    return (
      <div className="ng-word-game">
        <section className="screen-card ng-word-card game-result-screen">
          <p className="eyebrow">FINAL RESULT</p>
          <h2>最終結果</h2>

          <div className="ng-word-winner-box">
            <span>優勝</span>
            <strong>{winners.map((player) => player.name).join('、')}</strong>
            <p>{topScore}点</p>
          </div>

          <div className="ng-word-score-list">
            {ranking.map((player, index) => (
              <div key={player.id} className="ng-word-score-row">
                <span>{index + 1}位</span>
                <strong>{player.name}</strong>
                <em>{player.score}点</em>
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              type="button"
              className="primary-btn large-btn"
              onClick={restartGame}
            >
              もう一度遊ぶ
            </button>
          ) : (
            <p className="ng-word-message">
              ホストの操作を待っています。
            </p>
          )}
        </section>
      </div>
    );
  }

  return null;
}

export default OnlineNgWordGame;

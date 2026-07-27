import { useState } from 'react';
import './Home.css';

export function Home({
  games = [],
  onSelectGame,
  onOpenOnline,
  cacheStatus,

  playerFilter = '',
  onPlayerFilterChange,
  players = [],
  onPlayerNameChange,
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isSettingOpen, setIsSettingOpen] = useState(false);
  const [gameColumns, setGameColumns] = useState(3);

  const iconLoaded = cacheStatus?.icons?.loaded ?? 0;
  const iconTotal = cacheStatus?.icons?.total ?? 0;
  const ruleLoaded = cacheStatus?.rules?.loaded ?? 0;
  const ruleTotal = cacheStatus?.rules?.total ?? 0;
  const percent = cacheStatus?.percent ?? 0;
  const isComplete = cacheStatus?.isComplete ?? false;

  return (
    <div className={`home-page ${isMenuOpen ? 'menu-open' : ''}`}>
      <div className="home-bg-orb orb-one" />
      <div className="home-bg-orb orb-two" />
      <div className="home-bg-orb orb-three" />

      <header className="home-header">
        <div className="home-header-text">
          <p className="home-eyebrow">PARTY GAME BOX</p>
          <h1>ミニゲーム広場</h1>
        </div>

        <div className="home-header-actions">
          <div className="home-column-switch">
            {[3, 4].map((column) => (
              <button
                key={`home-column-${column}`}
                type="button"
                className={gameColumns === column ? 'active' : ''}
                onClick={() => setGameColumns(column)}
              >
                {column}列
              </button>
            ))}
          </div>

          <button
            type="button"
            className="home-menu-button"
            onClick={() => setIsMenuOpen(true)}
            aria-label="メニューを開く"
          >
            ☰
          </button>
        </div>
      </header>

      <main className={`home-game-grid cols-${gameColumns}`}>
        {games.map((game, index) => (
          <button
            key={game.id}
            type="button"
            className={`home-game-tile tile-${index % 6} ${game.isDevelopment ? 'development' : ''}`}
            onClick={() => onSelectGame?.(game.id)}
          >
            <span
              className={`home-game-icon-card ${game.image ? 'has-image' : ''} ${game.isDevelopment ? 'development' : ''}`}
            >
              {game.image ? (
                <img src={game.image} alt="" />
              ) : (
                game.isDevelopment ? '工事中' : game.title.slice(0, 2)
              )}
            </span>

            <div className="home-game-info">
              <strong>{game.title}</strong>
              <small>{game.players} / {game.status}</small>
            </div>

            <em>{game.isDevelopment ? '開発中' : 'プレイ可能'}</em>
          </button>
        ))}
      </main>

      {isMenuOpen ? (
        <div
          className="home-menu-overlay"
          onClick={() => setIsMenuOpen(false)}
        >
          <aside
            className="home-side-menu"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="home-side-menu-header">
              <div>
                <p className="home-eyebrow">MENU</p>
                <h2>メニュー</h2>
              </div>

              <button
                type="button"
                onClick={() => setIsMenuOpen(false)}
                aria-label="メニューを閉じる"
              >
                ×
              </button>
            </div>

            <div className="home-menu-section">
              <p className="home-menu-section-title">プレイ設定</p>

              <div className="home-setting-card">
                <label className="home-setting-label">
                  <span>人数切替</span>
                  <small>遊ぶ人数でゲームを絞り込みます</small>

                  <input
                    type="number"
                    min="1"
                    max="10"
                    inputMode="numeric"
                    value={playerFilter}
                    onChange={(event) => onPlayerFilterChange?.(event.target.value)}
                    placeholder="例：4"
                  />
                </label>

                <div className="home-player-count-buttons">
                  {[2, 3, 4, 5, 6, 7, 8, 9].map((count) => (
                    <button
                      key={`home-player-count-${count}`}
                      type="button"
                      className={Number(playerFilter) === count ? 'active' : ''}
                      onClick={() => onPlayerFilterChange?.(String(count))}
                    >
                      {count}人
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="home-clear-filter-button"
                  onClick={() => onPlayerFilterChange?.('')}
                >
                  人数指定を解除
                </button>
              </div>

              <div className="home-setting-card">
                <div className="home-setting-heading">
                  <span>プレイヤー登録</span>
                  <small>ゲーム開始時に使う名前を編集できます</small>
                </div>

                <div className="home-player-name-list">
                  {players.map((player, index) => (
                    <label key={player.id} className="home-player-name-label">
                      <span>PLAYER {index + 1}</span>
                      <input
                        type="text"
                        value={player.name}
                        onChange={(event) =>
                          onPlayerNameChange?.(player.id, event.target.value)
                        }
                        placeholder={`プレイヤー${index + 1}`}
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="home-menu-section">
              <p className="home-menu-section-title">アプリ</p>

              <button
                type="button"
                onClick={() => setIsGuideOpen(true)}
              >
                <span>遊び方</span>
                <small>このアプリ全体の説明</small>
              </button>

              <button
                type="button"
                onClick={() => setIsSettingOpen(true)}
              >
                <span>設定</span>
                <small>表示や音などの調整</small>
              </button>

              <button type="button">
                <span>プレイ履歴</span>
                <small>最近遊んだゲームを見る</small>
              </button>
            </div>

            {onOpenOnline ? (
              <button
                type="button"
                className="home-side-online-button"
                onClick={onOpenOnline}
              >
                複数端末プレイへ
              </button>
            ) : null}
          </aside>

          {isGuideOpen ? (
            <div
              className="home-guide-overlay"
              onClick={() => setIsGuideOpen(false)}
            >
              <div
                className="home-guide-modal"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="home-guide-header">
                  <div>
                    <p className="home-eyebrow">HOW TO PLAY</p>
                    <h2>ミニゲーム広場の遊び方</h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsGuideOpen(false)}
                    aria-label="遊び方を閉じる"
                  >
                    ×
                  </button>
                </div>

                <div className="home-guide-body">
                  <section>
                    <h3>1. ゲームを選ぶ</h3>
                    <p>ホーム画面のゲームカードをタップすると、そのゲームの説明画面へ進みます。</p>
                  </section>

                  <section>
                    <h3>2. ルールを確認する</h3>
                    <p>ゲーム詳細画面で、テキストや画像のルールを確認できます。</p>
                  </section>

                  <section>
                    <h3>3. 人数と名前を設定する</h3>
                    <p>右上のメニューから、遊ぶ人数やプレイヤー名を変更できます。</p>
                  </section>

                  <section>
                    <h3>4. 1端末プレイ</h3>
                    <p>スマホやタブレット1台をみんなで回しながら遊ぶ基本モードです。</p>
                  </section>

                  <section>
                    <h3>5. 複数端末プレイ</h3>
                    <p>それぞれの端末から同じ部屋に入り、オンライン風に遊ぶモードです。</p>
                  </section>
                </div>

                <button
                  type="button"
                  className="home-guide-close-button"
                  onClick={() => setIsGuideOpen(false)}
                >
                  閉じる
                </button>
              </div>
            </div>
          ) : null}

          {isSettingOpen ? (
            <div
              className="home-guide-overlay"
              onClick={() => setIsSettingOpen(false)}
            >
              <div
                className="home-guide-modal"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="home-guide-header">
                  <div>
                    <p className="home-eyebrow">SETTINGS</p>
                    <h2>設定</h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsSettingOpen(false)}
                    aria-label="設定を閉じる"
                  >
                    ×
                  </button>
                </div>

                <div className="home-setting-card">
                  <div className="home-setting-heading">
                    <span>オフライン保存状況</span>
                  </div>

                  <div className="home-cache-status-list">
                    <p className="home-cache-status-row">
                      <span>
                        {iconLoaded >= iconTotal && iconTotal > 0 ? '✓' : '⟳'} ゲームアイコン
                      </span>
                      <strong>{iconLoaded} / {iconTotal}</strong>
                    </p>

                    <p className="home-cache-status-row">
                      <span>
                        {ruleLoaded >= ruleTotal && ruleTotal > 0 ? '✓' : '⟳'} ルール画像
                      </span>
                      <strong>{ruleLoaded} / {ruleTotal}</strong>
                    </p>
                  </div>

                  <div className="home-cache-divider" />

                  <div className="home-cache-bar">
                    <div
                      className="home-cache-bar-fill"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <p className="home-cache-percent">{percent}%</p>

                  <p className="home-cache-message">
                    {isComplete
                      ? '読み込み完了しました'
                      : '現在も裏で読み込み中です'}
                  </p>
                </div>

                <button
                  type="button"
                  className="home-guide-close-button"
                  onClick={() => setIsSettingOpen(false)}
                >
                  閉じる
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default Home;
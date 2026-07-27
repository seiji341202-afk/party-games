export function GameSetup({
  title = 'ゲーム設定',
  eyebrow = 'PLAYERS',
  description = '',
  playerNames = [],
  onPlayerNamesChange,
  minPlayers = 2,
  maxPlayers = 8,
  errorMessage = '',
  onStart,
  startLabel = 'ゲーム開始',
  addPlayerLabel = 'プレイヤー追加',
  children,
}) {
  const safePlayerNames =
    playerNames.length > 0
      ? playerNames
      : Array.from(
          { length: minPlayers },
          (_, index) => `プレイヤー${index + 1}`,
        );

  const canAddPlayer = safePlayerNames.length < maxPlayers;
  const canRemovePlayer = safePlayerNames.length > minPlayers;
  const isFixedPlayerCount = minPlayers === maxPlayers;

  function updatePlayerName(index, value) {
    if (!onPlayerNamesChange) return;

    onPlayerNamesChange(
      safePlayerNames.map((name, i) => (i === index ? value : name)),
    );
  }

  function addPlayer() {
    if (!onPlayerNamesChange || !canAddPlayer) return;

    onPlayerNamesChange([
      ...safePlayerNames,
      `プレイヤー${safePlayerNames.length + 1}`,
    ]);
  }

  function removePlayer(index) {
    if (!onPlayerNamesChange || !canRemovePlayer) return;

    onPlayerNamesChange(
      safePlayerNames.filter((_, i) => i !== index),
    );
  }

  return (
    <div className="game-stack game-setup">
      <section className="screen-card game-setup-card">
        <div className="game-setup-header">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h3>{title}</h3>
          </div>

          <span className="game-setup-count-badge">
            {safePlayerNames.length}人
          </span>
        </div>

        {description ? (
          <p className="game-setup-description">{description}</p>
        ) : null}

        {children ? (
          <div className="game-setup-option-grid">
            {children}
          </div>
        ) : null}

        {errorMessage ? (
          <p className="error-message game-setup-error">
            {errorMessage}
          </p>
        ) : null}

        <div className="game-setup-player-list">
          {safePlayerNames.map((name, index) => (
            <div
              key={`setup-player-${index}`}
              className="game-setup-player-row"
            >
              <label>
                <span>PLAYER {index + 1}</span>

                <input
                  type="text"
                  value={name}
                  onChange={(event) =>
                    updatePlayerName(index, event.target.value)
                  }
                  placeholder={`プレイヤー${index + 1}`}
                />
              </label>

              {!isFixedPlayerCount ? (
                <button
                  type="button"
                  className="danger-btn game-setup-remove-btn"
                  onClick={() => removePlayer(index)}
                  disabled={!canRemovePlayer}
                >
                  削除
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <div className="button-row game-setup-actions">
          {!isFixedPlayerCount ? (
            <button
              type="button"
              className="secondary-btn"
              onClick={addPlayer}
              disabled={!canAddPlayer}
            >
              {addPlayerLabel}
            </button>
          ) : null}

          <button
            type="button"
            className="primary-btn"
            onClick={onStart}
          >
            {startLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
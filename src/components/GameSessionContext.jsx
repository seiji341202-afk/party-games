import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const GameSessionContext = createContext(null);

export function useGameSession(actions) {
  const register = useContext(GameSessionContext);
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  useEffect(() => {
    if (!register) return undefined;
    return register({
      isSetup: actions.isSetup,
      isResult: actions.isResult,
      canEnd: actions.canEnd,
      onEnd: () => actionsRef.current.onEnd(),
      onReplaySame: () => actionsRef.current.onReplaySame(),
      onReplaySettings: () => actionsRef.current.onReplaySettings(),
    });
  }, [register, actions.isSetup, actions.isResult, actions.canEnd]);
}

export function GameSessionBoundary({ children, isController = true }) {
  const [actions, setActions] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const register = useCallback((nextActions) => {
    setActions(nextActions);
    return () => setActions((current) => (current === nextActions ? null : current));
  }, []);

  const contextValue = useMemo(() => register, [register]);
  const canEnd = isController && actions?.canEnd !== false && !actions?.isSetup && !actions?.isResult;
  const showReplay = isController && actions?.isResult;

  return (
    <GameSessionContext.Provider value={contextValue}>
      <div className={`game-session-content${showReplay ? ' has-common-result-actions' : ''}`}>
        {children}
      </div>

      {canEnd ? (
        <div className="game-session-end-row">
          <button type="button" className="secondary-btn game-session-end-btn" onClick={() => setConfirmOpen(true)}>
            ゲームを終了して結果を出す
          </button>
        </div>
      ) : null}

      {showReplay ? (
        <div className="button-row game-session-replay-row">
          <button type="button" className="primary-btn" onClick={actions.onReplaySame}>
            同じ設定でもう一度
          </button>
          <button type="button" className="secondary-btn" onClick={actions.onReplaySettings}>
            設定を変えてもう一度
          </button>
        </div>
      ) : null}

      {confirmOpen ? (
        <div className="game-session-modal-overlay" role="presentation" onClick={() => setConfirmOpen(false)}>
          <section
            className="screen-card game-session-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-session-end-title"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="eyebrow">END GAME</p>
            <h2 id="game-session-end-title">本当にゲームを終了しますか？</h2>
            <p>現在までの得点・進行状況を使って最終結果を表示します。</p>
            <div className="button-row">
              <button type="button" className="secondary-btn" onClick={() => setConfirmOpen(false)}>
                ゲームに戻る
              </button>
              <button
                type="button"
                className="primary-btn game-session-confirm-end"
                onClick={async () => {
                  setConfirmOpen(false);
                  await actions.onEnd();
                }}
              >
                終了して結果を表示
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </GameSessionContext.Provider>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import Matter from 'matter-js';
import './InstabileTowerGame.css';

const WIDTH = 360;
const HEIGHT = 560;
const GROUND_Y = 510;
const BASE_WIDTH = 200;
const BASE_HEIGHT = 18;
const CHOICE_COUNT = 4;

const blockTypes = [
  {
    id: 'sponge',
    name: 'スポンジ',
    danger: '低',
    bonus: 0,
    color: '#86efac',
    stroke: '#bbf7d0',
    kind: 'square',
    size: 42,
    options: {
      density: 0.00045,
      friction: 1.2,
      frictionStatic: 1.25,
      restitution: 0.45,
    },
  },
  {
    id: 'wood',
    name: '木板',
    danger: '中',
    bonus: 2,
    color: '#b45309',
    stroke: '#fbbf24',
    kind: 'rectangle',
    width: 72,
    height: 28,
    options: {
      density: 0.0012,
      friction: 0.9,
      frictionStatic: 1.0,
      restitution: 0.05,
    },
  },
  {
    id: 'iron',
    name: '鉄棒',
    danger: '高',
    bonus: 5,
    color: '#64748b',
    stroke: '#cbd5e1',
    kind: 'bar',
    width: 110,
    height: 18,
    options: {
      density: 0.0035,
      friction: 0.65,
      frictionStatic: 0.7,
      restitution: 0.02,
    },
  },
  {
    id: 'round',
    name: '丸',
    danger: '最高',
    bonus: 8,
    color: '#0ea5e9',
    stroke: '#bae6fd',
    kind: 'circle',
    radius: 24,
    options: {
      density: 0.0012,
      friction: 0.35,
      frictionStatic: 0.4,
      restitution: 0.15,
    },
  },
  {
    id: 'ellipse',
    name: '楕円',
    danger: '高',
    bonus: 6,
    color: '#7c3aed',
    stroke: '#ddd6fe',
    kind: 'ellipse',
    width: 86,
    height: 32,
    options: {
      density: 0.0014,
      friction: 0.45,
      frictionStatic: 0.5,
      restitution: 0.08,
    },
  },
  {
    id: 'triangle',
    name: '三角',
    danger: '高',
    bonus: 7,
    color: '#e11d48',
    stroke: '#fecdd3',
    kind: 'triangle',
    size: 56,
    options: {
      density: 0.0015,
      friction: 0.6,
      frictionStatic: 0.65,
      restitution: 0.05,
    },
  },
  {
    id: 'trapezoid',
    name: '台形',
    danger: '高',
    bonus: 7,
    color: '#ea580c',
    stroke: '#fed7aa',
    kind: 'trapezoid',
    width: 82,
    height: 34,
    slope: 0.45,
    options: {
      density: 0.0015,
      friction: 0.75,
      frictionStatic: 0.8,
      restitution: 0.05,
    },
  },
  {
    id: 'lshape',
    name: 'L字',
    danger: '最高',
    bonus: 9,
    color: '#db2777',
    stroke: '#fbcfe8',
    kind: 'lshape',
    options: {
      density: 0.0017,
      friction: 0.65,
      frictionStatic: 0.7,
      restitution: 0.05,
    },
  },
];

function getIncomingNames(appPlayers = []) {
  return [
    appPlayers[0]?.name?.trim() || 'プレイヤー1',
    appPlayers[1]?.name?.trim() || 'プレイヤー2',
  ];
}

function pickBlockType(placedCount) {
  const random = Math.random();

  if (placedCount < 7) {
    if (random < 0.24) return blockTypes[0];
    if (random < 0.52) return blockTypes[1];
    if (random < 0.66) return blockTypes[2];
    if (random < 0.78) return blockTypes[3];
    if (random < 0.9) return blockTypes[4];
    return blockTypes[5];
  }

  if (placedCount < 14) {
    if (random < 0.14) return blockTypes[0];
    if (random < 0.34) return blockTypes[1];
    if (random < 0.54) return blockTypes[2];
    if (random < 0.72) return blockTypes[3];
    if (random < 0.86) return blockTypes[4];
    return blockTypes[5];
  }

  if (random < 0.08) return blockTypes[0];
  if (random < 0.22) return blockTypes[1];
  if (random < 0.44) return blockTypes[2];
  if (random < 0.68) return blockTypes[3];
  if (random < 0.84) return blockTypes[4];
  return blockTypes[5];
}

function createBlockChoices(placedCount) {
  return Array.from({ length: CHOICE_COUNT }, (_, index) => ({
    ...pickBlockType(placedCount),
    choiceId: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
  }));
}

function createDecoratedOptions(type, angle = 0) {
  return {
    ...type.options,
    angle,
    label: `block:${type.id}`,
    render: {
      fillStyle: type.color,
      strokeStyle: type.stroke || 'rgba(255,255,255,0.85)',
      lineWidth: 3,
    },
  };
}

function createBlockBody(type, x, y, angle = 0) {
  const options = createDecoratedOptions(type, angle);

  switch (type.kind) {
    case 'square':
      return Matter.Bodies.rectangle(x, y, type.size, type.size, options);

    case 'rectangle':
    case 'bar':
      return Matter.Bodies.rectangle(x, y, type.width, type.height, options);

    case 'circle':
      return Matter.Bodies.circle(x, y, type.radius, options);

    case 'triangle':
      return Matter.Bodies.polygon(x, y, 3, type.size / 2, options);

    case 'trapezoid':
      return Matter.Bodies.trapezoid(x, y, type.width, type.height, type.slope, options);

    case 'ellipse': {
      const body = Matter.Bodies.polygon(x, y, 24, type.width / 2, options);
      Matter.Body.scale(body, 1, type.height / type.width);
      return body;
    }

    case 'lshape':
      return Matter.Bodies.fromVertices(
        x,
        y,
        [
          [
            { x: -40, y: -40 },
            { x: -10, y: -40 },
            { x: -10, y: 10 },
            { x: 40, y: 10 },
            { x: 40, y: 40 },
            { x: -40, y: 40 },
          ],
        ],
        options,
        true
      );

    default:
      return Matter.Bodies.rectangle(x, y, 60, 30, options);
  }
}

function calculateScore({ placedCount, heightBonus, dangerBonus }) {
  return placedCount * 10 + heightBonus + dangerBonus;
}

function getHeightBonus(bodies) {
  const blocks = bodies.filter((body) => body.label?.startsWith('block:'));
  if (blocks.length === 0) return 0;

  const highestY = Math.min(...blocks.map((body) => body.bounds.min.y));
  const height = Math.max(0, GROUND_Y - highestY);

  return Math.floor(height / 32) * 5;
}

function isTowerCollapsed(bodies) {
  const blocks = bodies.filter((body) => body.label?.startsWith('block:'));
  if (blocks.length === 0) return false;

  const baseLeft = WIDTH / 2 - BASE_WIDTH / 2;
  const baseRight = WIDTH / 2 + BASE_WIDTH / 2;

  return blocks.some((body) => {
    const leftEdge = body.bounds.min.x;
    const rightEdge = body.bounds.max.x;
    return rightEdge < baseLeft || leftEdge > baseRight;
  });
}

function isTowerStable(bodies) {
  const blocks = bodies.filter((body) => body.label?.startsWith('block:'));
  if (blocks.length === 0) return true;

  return blocks.every((body) => {
    const speed = Math.hypot(body.velocity.x, body.velocity.y);
    const angularSpeed = Math.abs(body.angularVelocity);
    return speed < 0.22 && angularSpeed < 0.024;
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getBlockShapeClass(type) {
  if (!type) return 'box';
  if (type.kind === 'circle') return 'circle';
  if (type.kind === 'ellipse') return 'ellipse';
  if (type.kind === 'lshape') return 'lshape';
  if (type.kind === 'bar') return 'bar';
  if (type.kind === 'triangle') return 'triangle';
  if (type.kind === 'trapezoid') return 'trapezoid';
  if (type.kind === 'square') return 'square';
  return 'box';
}

export function InstabileTowerGame({ players: appPlayers = [] }) {
  const playerNames = useMemo(() => getIncomingNames(appPlayers), [appPlayers]);

  const sceneRef = useRef(null);
  const engineRef = useRef(null);
  const runnerRef = useRef(null);
  const renderRef = useRef(null);
  const activeBodyRef = useRef(null);
  const activeTypeRef = useRef(null);
  const resetNonceRef = useRef(0);

  const [screen, setScreen] = useState('menu');
  const [mode, setMode] = useState('solo');
  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [placedCount, setPlacedCount] = useState(0);
  const [successCounts, setSuccessCounts] = useState([0, 0]);
  const [dangerBonus, setDangerBonus] = useState(0);
  const [heightBonus, setHeightBonus] = useState(0);
  const [blockChoices, setBlockChoices] = useState(() => createBlockChoices(0));
  const [selectedChoiceIndex, setSelectedChoiceIndex] = useState(0);
  const [activeX, setActiveX] = useState(WIDTH / 2);
  const [activeAngle, setActiveAngle] = useState(0);
  const [status, setStatus] = useState('ブロックを選び、落としたい場所をタップしてください');
  const [phase, setPhase] = useState('aim');
  const [winner, setWinner] = useState(null);
  const [worldKey, setWorldKey] = useState(0);

  const selectedType = blockChoices[selectedChoiceIndex] ?? blockChoices[0];

  const score = calculateScore({
    placedCount,
    heightBonus,
    dangerBonus,
  });

  function cleanupMatter() {
    if (renderRef.current) {
      Matter.Render.stop(renderRef.current);

      if (renderRef.current.canvas?.parentNode) {
        renderRef.current.canvas.parentNode.removeChild(renderRef.current.canvas);
      }

      renderRef.current.textures = {};
      renderRef.current = null;
    }

    if (runnerRef.current) {
      Matter.Runner.stop(runnerRef.current);
      runnerRef.current = null;
    }

    if (engineRef.current) {
      Matter.World.clear(engineRef.current.world, false);
      Matter.Engine.clear(engineRef.current);
      engineRef.current = null;
    }

    activeBodyRef.current = null;
    activeTypeRef.current = null;
  }

  function setupMatterWorld() {
    cleanupMatter();

    if (!sceneRef.current) return;

    const engine = Matter.Engine.create({
      gravity: { x: 0, y: 1 },
    });

    const render = Matter.Render.create({
      element: sceneRef.current,
      engine,
      options: {
        width: WIDTH,
        height: HEIGHT,
        wireframes: false,
        background: 'transparent',
        pixelRatio: window.devicePixelRatio || 1,
      },
    });

    const runner = Matter.Runner.create();

    const base = Matter.Bodies.rectangle(WIDTH / 2, GROUND_Y, BASE_WIDTH, BASE_HEIGHT, {
      isStatic: true,
      label: 'base',
      render: {
        fillStyle: '#facc15',
        strokeStyle: '#78350f',
        lineWidth: 4,
      },
    });

    const baseLines = [-70, -35, 0, 35, 70].map((offset) =>
      Matter.Bodies.rectangle(WIDTH / 2 + offset, GROUND_Y, 4, BASE_HEIGHT + 5, {
        isStatic: true,
        isSensor: true,
        label: 'base-line',
        render: {
          fillStyle: 'rgba(120, 53, 15, 0.58)',
          strokeStyle: 'rgba(120, 53, 15, 0.58)',
          lineWidth: 1,
        },
      })
    );

    const floor = Matter.Bodies.rectangle(WIDTH / 2, HEIGHT + 30, WIDTH + 300, 40, {
      isStatic: true,
      label: 'floor',
      render: { visible: false },
    });

    Matter.World.add(engine.world, [base, floor, ...baseLines]);
    Matter.Render.run(render);
    Matter.Runner.run(runner, engine);

    engineRef.current = engine;
    renderRef.current = render;
    runnerRef.current = runner;
  }

  function resetGame(nextMode = mode) {
    resetNonceRef.current += 1;
    cleanupMatter();

    setMode(nextMode);
    setCurrentPlayer(0);
    setPlacedCount(0);
    setSuccessCounts([0, 0]);
    setDangerBonus(0);
    setHeightBonus(0);
    setBlockChoices(createBlockChoices(0));
    setSelectedChoiceIndex(0);
    setActiveX(WIDTH / 2);
    setActiveAngle(0);
    setStatus('ブロックを選び、落としたい場所をタップしてください');
    setPhase('aim');
    setWinner(null);
    setWorldKey((prev) => prev + 1);
    setScreen('play');
  }

  useEffect(() => {
    if (screen !== 'play') return undefined;

    setupMatterWorld();

    return () => {
      cleanupMatter();
    };
  }, [screen, worldKey]);

  useEffect(() => {
    if (screen !== 'play' || phase !== 'aim') return;
    if (!engineRef.current || !selectedType) return;

    if (activeBodyRef.current) {
      Matter.World.remove(engineRef.current.world, activeBodyRef.current);
      activeBodyRef.current = null;
    }

    const body = createBlockBody(selectedType, activeX, 70, activeAngle);

    Matter.Body.setStatic(body, true);
    Matter.World.add(engineRef.current.world, body);

    activeBodyRef.current = body;
    activeTypeRef.current = selectedType;
  }, [screen, phase, selectedType, activeX, activeAngle, worldKey]);

  function selectBlock(index) {
    if (phase !== 'aim') return;

    const nextType = blockChoices[index];
    if (!nextType) return;

    setSelectedChoiceIndex(index);
    setActiveAngle(0);
    setStatus(`${nextType.name}を選択中。落としたい場所をタップしてください`);
  }

  function rotateActive() {
    if (phase !== 'aim') return;
    if (selectedType?.kind === 'circle') return;

    setActiveAngle((prev) => {
      const next = prev + Math.PI / 12;

      if (activeBodyRef.current) {
        Matter.Body.setAngle(activeBodyRef.current, next);
      }

      return next;
    });
  }

  function movePreviewToClientX(clientX) {
    if (phase !== 'aim') return;
    if (!sceneRef.current || !activeBodyRef.current) return;

    const rect = sceneRef.current.getBoundingClientRect();
    const localX = clientX - rect.left;
    const matterX = clamp((localX / rect.width) * WIDTH, 36, WIDTH - 36);

    Matter.Body.setPosition(activeBodyRef.current, {
      x: matterX,
      y: activeBodyRef.current.position.y,
    });

    setActiveX(matterX);
  }

  function dropBlockAt(x) {
    if (phase !== 'aim' || !activeBodyRef.current || !engineRef.current) return;

    const safeX = clamp(x, 36, WIDTH - 36);
    const body = activeBodyRef.current;
    const checkNonce = resetNonceRef.current;

    Matter.Body.setPosition(body, {
      x: safeX,
      y: body.position.y,
    });
    Matter.Body.setAngle(body, activeAngle);
    Matter.Body.setStatic(body, false);
    Matter.Body.setVelocity(body, { x: 0, y: 0 });

    activeBodyRef.current = null;
    activeTypeRef.current = selectedType;

    setActiveX(safeX);
    setPhase('settling');
    setStatus('安定判定中...');

    window.setTimeout(() => {
      if (checkNonce === resetNonceRef.current) {
        checkStability();
      }
    }, 2600);
  }

  function handleCanvasPointerMove(event) {
    movePreviewToClientX(event.clientX);
  }

  function handleCanvasPointerDown(event) {
    movePreviewToClientX(event.clientX);
  }

  function handleCanvasPointerUp(event) {
    if (phase !== 'aim') return;
    if (!sceneRef.current) return;

    const rect = sceneRef.current.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const matterX = clamp((localX / rect.width) * WIDTH, 36, WIDTH - 36);

    dropBlockAt(matterX);
  }

  function checkStability() {
    const engine = engineRef.current;
    if (!engine) return;

    const bodies = Matter.Composite.allBodies(engine.world);
    const collapsed = isTowerCollapsed(bodies);
    const stable = isTowerStable(bodies);

    if (collapsed) {
      const latestHeightBonus = getHeightBonus(bodies);

      setHeightBonus(latestHeightBonus);
      setPhase('gameover');

      if (mode === 'versus') {
        const loser = currentPlayer;
        const winIndex = loser === 0 ? 1 : 0;

        setWinner(winIndex);
        setStatus(`${playerNames[loser]}が土台から落としました`);
      } else {
        setStatus('土台から落下！');
      }

      return;
    }

    if (!stable) {
      setStatus('まだ揺れています。追加で安定判定中...');
      window.setTimeout(() => checkStability(), 900);
      return;
    }

    const nextPlacedCount = placedCount + 1;
    const latestHeightBonus = getHeightBonus(bodies);
    const addedDangerBonus = activeTypeRef.current?.bonus ?? 0;

    setPlacedCount(nextPlacedCount);
    setDangerBonus(dangerBonus + addedDangerBonus);
    setHeightBonus(latestHeightBonus);
    setBlockChoices(createBlockChoices(nextPlacedCount));
    setSelectedChoiceIndex(0);
    setActiveX(WIDTH / 2);
    setActiveAngle(0);

    if (mode === 'versus') {
      setSuccessCounts((prev) =>
        prev.map((count, index) => (index === currentPlayer ? count + 1 : count))
      );
      setCurrentPlayer((prev) => (prev === 0 ? 1 : 0));
    }

    setPhase('aim');
    setStatus('成功！次のブロックを選んでください');
  }

  function backToMenu() {
    resetNonceRef.current += 1;
    cleanupMatter();
    setScreen('menu');
  }

  if (screen === 'menu') {
    return (
      <div className="game-stack instabile-tower-game">
        <section className="screen-card instabile-menu-card">
          <p className="eyebrow">INSTABILE TOWER</p>
          <h2>インスタビレタワー</h2>
          <p>
            物理演算でブロックを落として積み上げる、1〜2人用タワーゲームです。
          </p>

          <div className="instabile-mode-actions">
            <button type="button" className="primary-btn" onClick={() => resetGame('solo')}>
              1人用で遊ぶ
            </button>

            <button type="button" className="secondary-btn" onClick={() => resetGame('versus')}>
              2人用で遊ぶ
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="game-stack instabile-tower-game">
      <section className="screen-card instabile-status-card">
        <div>
          <p className="eyebrow">
            {mode === 'solo' ? 'SOLO SCORE ATTACK' : 'VERSUS MODE'}
          </p>
          <h2>
            {mode === 'solo'
              ? `${score}点`
              : `${playerNames[currentPlayer]}の番`}
          </h2>
        </div>

        <div className="instabile-stat-grid">
          <div>
            <span>ブロック数</span>
            <strong>{placedCount}</strong>
          </div>

          <div>
            <span>高さボーナス</span>
            <strong>{heightBonus}</strong>
          </div>

          <div>
            <span>危険ボーナス</span>
            <strong>{dangerBonus}</strong>
          </div>
        </div>

        {mode === 'versus' ? (
          <div className="instabile-versus-score">
            <span>{playerNames[0]}：成功 {successCounts[0]}個</span>
            <span>{playerNames[1]}：成功 {successCounts[1]}個</span>
          </div>
        ) : null}
      </section>

      <section className="screen-card instabile-play-card">
        <div className="instabile-play-header">
          <div>
            <span>選択中</span>
            <strong>{selectedType?.name ?? '-'}</strong>
          </div>

          <div>
            <span>危険度</span>
            <strong>{selectedType?.danger ?? '-'}</strong>
          </div>

          <div>
            <span>状態</span>
            <strong>{status}</strong>
          </div>
        </div>

        <div className="instabile-choice-grid">
          {blockChoices.map((type, index) => (
            <button
              key={type.choiceId}
              type="button"
              className={`instabile-choice-button ${selectedChoiceIndex === index ? 'selected' : ''}`}
              onClick={() => selectBlock(index)}
              disabled={phase !== 'aim'}
            >
              <span
                className={`instabile-choice-shape ${getBlockShapeClass(type)}`}
                style={{
                  background: type.color,
                  borderColor: type.stroke || 'rgba(255,255,255,0.8)',
                }}
              />
              <strong>{type.name}</strong>
              <small>危険度：{type.danger}</small>
            </button>
          ))}
        </div>

        <button
          key={`world-${worldKey}`}
          type="button"
          className={`instabile-canvas-wrap ${phase === 'aim' ? 'tap-ready' : ''}`}
          ref={sceneRef}
          onPointerMove={handleCanvasPointerMove}
          onPointerDown={handleCanvasPointerDown}
          onPointerUp={handleCanvasPointerUp}
          disabled={phase !== 'aim'}
          aria-label="落とす場所を選択"
        />

        {phase === 'gameover' ? (
          <div className="instabile-result-box">
            <p className="eyebrow">GAME OVER</p>

            <h3>
              {mode === 'solo'
                ? `最終スコア：${score}点`
                : `${playerNames[winner]} WIN`}
            </h3>

            <p>
              {mode === 'solo'
                ? `${placedCount}個まで積み上げました。`
                : `${playerNames[currentPlayer]}がタワーを崩しました。`}
            </p>

            <div className="button-row">
              <button type="button" className="primary-btn" onClick={() => resetGame(mode)}>
                もう一度
              </button>

              <button type="button" className="secondary-btn" onClick={backToMenu}>
                モード選択へ
              </button>
            </div>
          </div>
        ) : (
          <div className="instabile-control-panel">
            <button
              type="button"
              className="secondary-btn"
              onClick={rotateActive}
              disabled={phase !== 'aim' || selectedType?.kind === 'circle'}
            >
              回転
            </button>

            <p className="instabile-tap-guide">
              盤面上で指を動かすとブロックが移動し、指を離すと落下します。
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
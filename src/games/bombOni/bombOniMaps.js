export const BOMB_ONI_FIELD = {
  width: 340,
  height: 520,
};

export const BOMB_ONI_MAPS = [
  {
    id: 'simple',
    name: 'シンプルフィールド',
    description: '障害物なし。最初の実装・テスト向け。',
    obstacles: [],
    spawnPoints: [
      { x: 75, y: 100 },
      { x: 265, y: 100 },
      { x: 75, y: 420 },
      { x: 265, y: 420 },
      { x: 170, y: 170 },
      { x: 170, y: 350 },
    ],
  },

  {
    id: 'boxes',
    name: '障害物「易」',
    description: '中央付近に障害物が配置された標準マップ。',
    obstacles: [
      { x: 105, y: 170, width: 48, height: 48 },
      { x: 235, y: 170, width: 48, height: 48 },

      { x: 170, y: 260, width: 64, height: 64 },

      { x: 105, y: 360, width: 48, height: 48 },
      { x: 235, y: 360, width: 48, height: 48 },

      { x: 170, y: 120, width: 38, height: 38 },
    ],
    spawnPoints: [
      { x: 55, y: 90 },
      { x: 285, y: 90 },
      { x: 55, y: 430 },
      { x: 285, y: 430 },
      { x: 170, y: 70 },
      { x: 170, y: 450 },
    ],
  },

  {
    id: 'maze',
    name: '障害物「難」',
    description:
      '通路を広めにした、逃げ道と回り込みがあるシンプル迷路マップ。',
    obstacles: [
      { x: 165, y: 115, width: 150, height: 18 },

      { x: 85, y: 205, width: 18, height: 92 },
      { x: 240, y: 205, width: 18, height: 92 },

      { x: 160, y: 285, width: 118, height: 18 },

      { x: 110, y: 385, width: 18, height: 88 },
      { x: 210, y: 385, width: 18, height: 88 },

      { x: 165, y: 462, width: 140, height: 18 },

      { x: 290, y: 320, width: 18, height: 92 },
      { x: 285, y: 415, width: 70, height: 18 },
    ],
    spawnPoints: [
      { x: 48, y: 55 },
      { x: 292, y: 55 },
      { x: 48, y: 465 },
      { x: 292, y: 465 },
      { x: 48, y: 260 },
      { x: 292, y: 260 },
    ],
  },
];

export function getBombOniMap(mapId = 'simple') {
  return (
    BOMB_ONI_MAPS.find((map) => map.id === mapId) ||
    BOMB_ONI_MAPS[0]
  );
}

export function getPlayerSize(playerCount) {
  if (playerCount <= 3) return 30;
  if (playerCount === 4) return 28;
  if (playerCount === 5) return 27;
  return 26;
}

export function getHitSize(playerCount) {
  return getPlayerSize(playerCount) + 6;
}
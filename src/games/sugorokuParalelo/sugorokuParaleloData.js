export const SUGOROKU_PARALELO_MAP_IMAGE =
  '/backgrounds/sugoroku-paralelo-map.png';

export const SUGOROKU_PARALELO_BOARD_SIZE = 40;
export const SUGOROKU_PARALELO_GOAL_BONUS = 10;
export const SUGOROKU_PARALELO_MISSION_POINT = 5;
export const SUGOROKU_PARALELO_MAX_MISSIONS = 3;
export const SUGOROKU_PARALELO_DICE_MIN = 1;
export const SUGOROKU_PARALELO_DICE_MAX = 6;

export const sugorokuParaleloPinColors = [
  { id: 'red', label: '赤', color: '#ef4444' },
  { id: 'blue', label: '青', color: '#3b82f6' },
  { id: 'green', label: '緑', color: '#22c55e' },
  { id: 'yellow', label: '黄', color: '#eab308' },
  { id: 'purple', label: '紫', color: '#8b5cf6' },
  { id: 'pink', label: 'ピンク', color: '#ec4899' },
  { id: 'cyan', label: '水色', color: '#06b6d4' },
  { id: 'orange', label: 'オレンジ', color: '#f97316' },
];

export const sugorokuParaleloSquareTypes = {
  start: { label: 'START', shortLabel: 'S' },
  normal: { label: '通常マス', shortLabel: '' },
  red: { label: '赤マス', shortLabel: '休' },
  blue: { label: '青マス', shortLabel: '指' },
  yellow: { label: '黄マス', shortLabel: '再' },
  green: { label: '緑マス', shortLabel: '緑' },
  goal: { label: 'GOAL', shortLabel: 'G' },
};

export const sugorokuParaleloBoard = [
  { index: 0, type: 'start', x: 8, y: 9 },
  { index: 1, type: 'normal', x: 18, y: 11 },
  { index: 2, type: 'normal', x: 28, y: 10 },
  { index: 3, type: 'green', x: 39, y: 9 },
  { index: 4, type: 'normal', x: 50, y: 9 },
  { index: 5, type: 'red', x: 60, y: 9 },
  { index: 6, type: 'normal', x: 70, y: 9 },
  { index: 7, type: 'yellow', x: 81, y: 9 },
  { index: 8, type: 'normal', x: 90, y: 13 },
  { index: 9, type: 'normal', x: 90, y: 21 },
  { index: 10, type: 'blue', x: 88, y: 31 },
  { index: 11, type: 'normal', x: 78, y: 31 },
  { index: 12, type: 'green', x: 68, y: 31 },
  { index: 13, type: 'normal', x: 58, y: 31 },
  { index: 14, type: 'normal', x: 48, y: 31 },
  { index: 15, type: 'red', x: 37, y: 31 },
  { index: 16, type: 'yellow', x: 22, y: 31 },
  { index: 17, type: 'blue', x: 8, y: 43 },
  { index: 18, type: 'normal', x: 20, y: 51 },
  { index: 19, type: 'normal', x: 31, y: 51 },
  { index: 20, type: 'normal', x: 42, y: 51 },
  { index: 21, type: 'blue', x: 53, y: 51 },
  { index: 22, type: 'normal', x: 63, y: 51 },
  { index: 23, type: 'yellow', x: 74, y: 51 },
  { index: 24, type: 'normal', x: 84, y: 51 },
  { index: 25, type: 'normal', x: 93, y: 55 },
  { index: 26, type: 'green', x: 91, y: 66 },
  { index: 27, type: 'normal', x: 80, y: 70 },
  { index: 28, type: 'normal', x: 70, y: 70 },
  { index: 29, type: 'normal', x: 60, y: 70 },
  { index: 30, type: 'normal', x: 50, y: 70 },
  { index: 31, type: 'normal', x: 40, y: 70 },
  { index: 32, type: 'red', x: 30, y: 70 },
  { index: 33, type: 'normal', x: 20, y: 70 },
  { index: 34, type: 'normal', x: 11, y: 73 },
  { index: 35, type: 'normal', x: 11, y: 83 },
  { index: 36, type: 'yellow', x: 22, y: 91 },
  { index: 37, type: 'normal', x: 34, y: 91 },
  { index: 38, type: 'normal', x: 45, y: 91 },
  { index: 39, type: 'normal', x: 56, y: 91 },
  { index: 40, type: 'blue', x: 68, y: 91 },
  { index: 41, type: 'goal', x: 84, y: 91 },
];

export const sugorokuParaleloMissionTemplates = [
  {
    id: 'green-stop-2',
    title: '緑マスに2回止まれ',
    description: 'ゲーム中に緑マスへ合計2回止まる。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'greenStopCount',
    target: 2,
  },
  {
    id: 'yellow-stop-2',
    title: '黄マスに2回止まれ',
    description: 'ゲーム中に黄マスへ合計2回止まる。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'yellowStopCount',
    target: 2,
  },
  {
    id: 'blue-stop-1',
    title: '青マスに1回止まれ',
    description: 'ゲーム中に青マスへ1回止まる。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'blueStopCount',
    target: 1,
  },
  {
    id: 'avoid-red',
    title: '赤マスに一度も止まるな',
    description: '25マス目以降まで赤マスに一度も止まらない。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'avoidRed',
    target: 1,
  },
  {
    id: 'avoid-green',
    title: '緑マスに一度も止まるな',
    description: '25マス目以降まで緑マスに一度も止まらない。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'avoidGreen',
    target: 1,
  },
  {
    id: 'pass-10-first',
    title: '10マス目を誰よりも早く通過しろ',
    description: '全プレイヤーの中で最初に10マス目以上へ到達する。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'firstPassPosition',
    target: 10,
  },
  {
    id: 'pass-20-first',
    title: '20マス目を誰よりも早く通過しろ',
    description: '全プレイヤーの中で最初に20マス目以上へ到達する。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'firstPassPosition',
    target: 20,
  },
  {
    id: 'same-square-2',
    title: '他プレイヤーと同じマスに2回止まれ',
    description: '移動後、他プレイヤーと同じマスに止まることを2回達成する。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'sameSquareCount',
    target: 2,
  },
  {
    id: 'last-place-3',
    title: '最下位で3ターン終了しろ',
    description: '自分のターン終了時に、位置が最下位の状態を3回作る。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'lastPlaceTurnCount',
    target: 3,
  },
  {
    id: 'after-20-3',
    title: '20マス目以降で3ターン終了しろ',
    description: '自分のターン終了時に20マス目以降にいる状態を3回作る。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'afterPositionTurnCount',
    target: 3,
    position: 20,
  },
  {
    id: 'reach-near-goal',
    title: 'ゴール直前5マス以内に入れ',
    description: '35マス目以降に到達する。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'reachPosition',
    target: 35,
  },
  {
    id: 'complete-2-missions',
    title: '秘密指令を2つ達成しろ',
    description: '自分の秘密指令を合計2つ達成する。',
    point: SUGOROKU_PARALELO_MISSION_POINT,
    type: 'completedMissionCount',
    target: 2,
  },
];

export function getSugorokuParaleloSquare(index) {
  return (
    sugorokuParaleloBoard.find((square) => square.index === index) ||
    sugorokuParaleloBoard[sugorokuParaleloBoard.length - 1]
  );
}

export function getSugorokuParaleloSquareType(index) {
  return getSugorokuParaleloSquare(index).type;
}

export function getSugorokuParaleloSquareLabel(index) {
  const square = getSugorokuParaleloSquare(index);
  return sugorokuParaleloSquareTypes[square.type]?.label || '通常マス';
}
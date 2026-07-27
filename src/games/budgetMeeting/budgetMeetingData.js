export const BUDGET_MEETING_MIN_ROUNDS = 3;
export const BUDGET_MEETING_MAX_ROUNDS = 7;
export const BUDGET_MEETING_DEFAULT_ROUNDS = 5;

export const BUDGET_MEETING_TIMER_SECONDS = 180;

export const BUDGET_MEETING_TOTAL_PERCENT = 100;
export const BUDGET_MEETING_ITEM_COUNT = 5;
export const BUDGET_MEETING_MISSION_POINT = 5;

export const budgetMeetingRoundOptions = [3, 5, 7];

export const budgetMeetingTopics = [
  {
    id: 'school-trip',
    title: '修学旅行プランを作れ',
    items: ['宿', '食事', '観光', '移動', 'お土産'],
  },
  {
    id: 'school-festival',
    title: '文化祭の出し物を作れ',
    items: ['装飾', '衣装', '食材', '宣伝', '音響'],
  },
  {
    id: 'theme-park',
    title: '新しい遊園地を作れ',
    items: ['アトラクション', '飲食', '安全対策', 'キャラクター', 'お土産'],
  },
  {
    id: 'dream-house',
    title: '理想の家を作れ',
    items: ['広さ', '内装', 'キッチン', '庭', '防犯'],
  },
  {
    id: 'desert-island',
    title: '無人島生活セットを作れ',
    items: ['食料', '水', '住居', '道具', '娯楽'],
  },
  {
    id: 'birthday-party',
    title: '最高の誕生日パーティーを作れ',
    items: ['料理', '会場', 'プレゼント', '演出', '招待客'],
  },
  {
    id: 'new-school',
    title: '新しい学校を作れ',
    items: ['校舎', '給食', '部活動', '授業設備', 'イベント'],
  },
  {
    id: 'town-event',
    title: '町おこしイベントを作れ',
    items: ['会場', '屋台', '宣伝', 'ゲスト', '安全対策'],
  },
  {
    id: 'movie-budget',
    title: '映画制作の予算を決めろ',
    items: ['俳優', '撮影', '脚本', '宣伝', '特殊効果'],
  },
  {
    id: 'restaurant-open',
    title: 'レストランを開店しろ',
    items: ['食材', '内装', '宣伝', '人件費', 'メニュー開発'],
  },
  {
    id: 'idol-group',
    title: '新しいアイドルグループを作れ',
    items: ['歌', 'ダンス', '衣装', '宣伝', 'ライブ演出'],
  },
  {
    id: 'game-development',
    title: '新作ゲームを開発しろ',
    items: ['グラフィック', '音楽', 'ストーリー', '宣伝', '操作性'],
  },
  {
    id: 'sports-team',
    title: '最強のスポーツチームを作れ',
    items: ['選手補強', '練習設備', '戦術分析', 'ファンサービス', '遠征費'],
  },
  {
    id: 'zoo-plan',
    title: '人気の動物園を作れ',
    items: ['動物', '飼育環境', '飲食', 'イベント', '安全対策'],
  },
  {
    id: 'summer-camp',
    title: '夏休みキャンプを企画しろ',
    items: ['宿泊', '食事', '自然体験', '移動', '安全対策'],
  },
  {
    id: 'youtube-channel',
    title: '人気YouTubeチャンネルを作れ',
    items: ['企画', '撮影機材', '編集', '宣伝', '出演者'],
  },
  {
    id: 'shopping-mall',
    title: '理想のショッピングモールを作れ',
    items: ['店舗', '飲食', '駐車場', 'イベント', '休憩スペース'],
  },
  {
    id: 'music-festival',
    title: '音楽フェスを成功させろ',
    items: ['出演者', '音響', '会場', '屋台', '警備'],
  },
  {
    id: 'wedding-plan',
    title: '最高の結婚式を作れ',
    items: ['会場', '料理', '衣装', '演出', '写真'],
  },
  {
    id: 'space-project',
    title: '宇宙旅行プランを作れ',
    items: ['ロケット', '安全対策', '訓練', '食事', '記念品'],
  },
];

export const budgetMeetingMissionTemplates = [
  {
    id: 'item-at-least-30',
    title: '{item}を30％以上にしろ',
    description: '{item}が30％以上なら達成。',
    type: 'itemAtLeast',
    value: 30,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'item-at-least-25',
    title: '{item}を25％以上にしろ',
    description: '{item}が25％以上なら達成。',
    type: 'itemAtLeast',
    value: 25,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'item-at-most-15',
    title: '{item}を15％以下にしろ',
    description: '{item}が15％以下なら達成。',
    type: 'itemAtMost',
    value: 15,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'item-at-most-10',
    title: '{item}を10％以下にしろ',
    description: '{item}が10％以下なら達成。',
    type: 'itemAtMost',
    value: 10,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'item-highest',
    title: '{item}を一番高くしろ',
    description: '{item}が5項目の中で一番高ければ達成。',
    type: 'itemHighest',
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'item-lowest',
    title: '{item}を一番低くしろ',
    description: '{item}が5項目の中で一番低ければ達成。',
    type: 'itemLowest',
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'item-exact-20',
    title: '{item}をちょうど20％にしろ',
    description: '{item}がちょうど20％なら達成。',
    type: 'itemExact',
    value: 20,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'item-exact-25',
    title: '{item}をちょうど25％にしろ',
    description: '{item}がちょうど25％なら達成。',
    type: 'itemExact',
    value: 25,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'pair-at-least-50',
    title: '{itemA}と{itemB}の合計を50％以上にしろ',
    description: '{itemA}と{itemB}の合計が50％以上なら達成。',
    type: 'pairAtLeast',
    value: 50,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'pair-at-least-60',
    title: '{itemA}と{itemB}の合計を60％以上にしろ',
    description: '{itemA}と{itemB}の合計が60％以上なら達成。',
    type: 'pairAtLeast',
    value: 60,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'pair-at-most-30',
    title: '{itemA}と{itemB}の合計を30％以下にしろ',
    description: '{itemA}と{itemB}の合計が30％以下なら達成。',
    type: 'pairAtMost',
    value: 30,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'any-at-least-40',
    title: 'どれか1項目を40％以上にしろ',
    description: '5項目のうち、どれか1つが40％以上なら達成。',
    type: 'anyAtLeast',
    value: 40,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'all-at-least-15',
    title: '全項目を15％以上にしろ',
    description: '5項目すべてが15％以上なら達成。',
    type: 'allAtLeast',
    value: 15,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'balanced-15',
    title: '一番高い項目と一番低い項目の差を15％以下にしろ',
    description: '最大値と最小値の差が15％以下なら達成。',
    type: 'rangeAtMost',
    value: 15,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'spread-20',
    title: '一番高い項目と一番低い項目の差を20％以上にしろ',
    description: '最大値と最小値の差が20％以上なら達成。',
    type: 'rangeAtLeast',
    value: 20,
    point: BUDGET_MEETING_MISSION_POINT,
  },
  {
    id: 'all-evenish',
    title: '全項目をなるべく均等にしろ',
    description: '全項目が15〜25％の範囲なら達成。',
    type: 'allBetween',
    min: 15,
    max: 25,
    point: BUDGET_MEETING_MISSION_POINT,
  },
];

export function createInitialAllocations(items) {
  const baseValue = Math.floor(BUDGET_MEETING_TOTAL_PERCENT / items.length);
  const remainder = BUDGET_MEETING_TOTAL_PERCENT - baseValue * items.length;

  return items.reduce((allocations, item, index) => {
    return {
      ...allocations,
      [item]: baseValue + (index === 0 ? remainder : 0),
    };
  }, {});
}

export function getAllocationTotal(allocations) {
  return Object.values(allocations || {}).reduce((total, value) => total + Number(value || 0), 0);
}

export function createBudgetMission(topic, playerIndex = 0) {
  const items = topic.items || [];
  const template =
    budgetMeetingMissionTemplates[
      Math.floor(Math.random() * budgetMeetingMissionTemplates.length)
    ];

  const item = items[playerIndex % items.length];
  const itemA = items[playerIndex % items.length];
  const itemB = items[(playerIndex + 2) % items.length];

  return {
    id: `${template.id}-${topic.id}-${playerIndex}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}`,
    templateId: template.id,
    type: template.type,
    item,
    itemA,
    itemB,
    value: template.value ?? null,
    min: template.min ?? null,
    max: template.max ?? null,
    point: template.point,
    title: template.title
      .replace('{item}', item)
      .replace('{itemA}', itemA)
      .replace('{itemB}', itemB),
    description: template.description
      .replace('{item}', item)
      .replace('{itemA}', itemA)
      .replace('{itemB}', itemB),
  };
}

export function judgeBudgetMission(mission, allocations) {
  const values = Object.values(allocations || {}).map((value) => Number(value || 0));
  const itemValue = Number(allocations?.[mission.item] || 0);
  const itemAValue = Number(allocations?.[mission.itemA] || 0);
  const itemBValue = Number(allocations?.[mission.itemB] || 0);

  const maxValue = Math.max(...values);
  const minValue = Math.min(...values);

  if (mission.type === 'itemAtLeast') return itemValue >= mission.value;
  if (mission.type === 'itemAtMost') return itemValue <= mission.value;
  if (mission.type === 'itemHighest') return itemValue === maxValue;
  if (mission.type === 'itemLowest') return itemValue === minValue;
  if (mission.type === 'itemExact') return itemValue === mission.value;
  if (mission.type === 'pairAtLeast') return itemAValue + itemBValue >= mission.value;
  if (mission.type === 'pairAtMost') return itemAValue + itemBValue <= mission.value;
  if (mission.type === 'anyAtLeast') return values.some((value) => value >= mission.value);
  if (mission.type === 'allAtLeast') return values.every((value) => value >= mission.value);
  if (mission.type === 'rangeAtMost') return maxValue - minValue <= mission.value;
  if (mission.type === 'rangeAtLeast') return maxValue - minValue >= mission.value;
  if (mission.type === 'allBetween') {
    return values.every((value) => value >= mission.min && value <= mission.max);
  }

  return false;
}
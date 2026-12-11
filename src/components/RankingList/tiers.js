// Tier 制排名（動畫、影集、拉麵、金庸）共用的篩選選項與邏輯
// level：按鈕前的刻度格數（5 格制，SSS 全滿）
export const TIER_FILTER_OPTIONS = [
  { value: 'all', label: '全部等級' },
  { value: 'SSS', label: 'SSS', level: 5 },
  { value: 'SS', label: 'SS', level: 4 },
  { value: 'S', label: 'S', level: 3 },
  { value: 'A', label: 'A', level: 2 },
  { value: 'B', label: 'B', level: 1 },
];

// 維持資料原始順序，只依 Tier 篩選
export const getTierList = (filter, items) =>
  filter === 'all' ? items : items.filter((m) => m.tier === filter);

// 依 Tier 分組（SSS → B），同一 Tier 內較晚加入資料檔的排在前面
const TIER_ORDER = ['SSS', 'SS', 'S', 'A', 'B'];
const tierRank = (tier) => {
  const i = TIER_ORDER.indexOf(tier);
  return i === -1 ? TIER_ORDER.length : i;
};

export const getTierListNewestFirst = (filter, items) =>
  getTierList(
    filter,
    items
      .map((item, index) => ({ item, index }))
      .sort((a, b) => tierRank(a.item.tier) - tierRank(b.item.tier) || b.index - a.index)
      .map(({ item }) => item),
  );

export const tierBadge = (fallback) => (item) => (item.tier ? `${item.tier} Tier` : fallback);

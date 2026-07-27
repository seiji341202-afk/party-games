export function parseWholeNumber(value) {
  if (value === '') return null;
  if (!/^\d+$/.test(String(value))) return null;
  return Number(value);
}

export function clampNumber(value, min, max) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return min;
  }

  return Math.min(max, Math.max(min, number));
}

export function normalizePlayerName(value, fallbackName) {
  if (typeof value !== 'string') {
    return fallbackName;
  }

  const trimmed = value.trim();
  return trimmed || fallbackName;
}

export function buildDefaultNames(playerCount) {
  return Array.from({ length: playerCount }, (_, index) => `プレイヤー${index + 1}`);
}

export function normalizeNames(names, playerCount) {
  return Array.from({ length: playerCount }, (_, index) =>
    normalizePlayerName(names?.[index], `プレイヤー${index + 1}`)
  );
}
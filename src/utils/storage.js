export function safeLoad(key, fallbackValue, validator) {
  try {
    const rawValue = localStorage.getItem(key);

    if (!rawValue) {
      return fallbackValue;
    }

    const parsed = JSON.parse(rawValue);

    // バリデーション追加（ここが重要）
    if (validator && !validator(parsed)) {
      console.warn(`Invalid data for key: ${key}, resetting.`);
      return fallbackValue;
    }

    return parsed;
  } catch (error) {
    console.error(`Failed to load localStorage key: ${key}`, error);
    return fallbackValue;
  }
}

export function safeSave(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Failed to save localStorage key: ${key}`, error);
    return false;
  }
}

export function safeRemove(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error(`Failed to remove localStorage key: ${key}`, error);
    return false;
  }
}
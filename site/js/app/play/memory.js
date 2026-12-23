const NAME = 'ottawa-3000 ';

export function kept(key, otherwise) {
  try {
    return JSON.parse(localStorage.getItem(NAME + key)) ?? otherwise;
  } catch {
    return otherwise;
  }
}

export function keep(key, value) {
  try {
    localStorage.setItem(NAME + key, JSON.stringify(value));
  } catch {
    return false;
  }
  return true;
}

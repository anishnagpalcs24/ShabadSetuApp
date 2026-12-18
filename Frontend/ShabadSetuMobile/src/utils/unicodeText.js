const GURMUKHI_COMBINING_MARK =
  /[\u0A3C\u0A3E-\u0A4D\u0A51\u0A70-\u0A71\u0A75]/;

const DEVANAGARI_COMBINING_MARK =
  /[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962-\u0963]/;

export const removeLastGurmukhiGrapheme = (value) => {
  const characters = Array.from(value || '');
  if (characters.length === 0) return '';

  let start = characters.length - 1;
  while (start > 0 && GURMUKHI_COMBINING_MARK.test(characters[start])) {
    start -= 1;
  }
  if (start > 0 && characters[start - 1] === '\u0A4D') {
    start -= 2;
    while (start > 0 && GURMUKHI_COMBINING_MARK.test(characters[start])) {
      start -= 1;
    }
  }
  return characters.slice(0, Math.max(0, start)).join('');
};

export const removeLastDevanagariGrapheme = (value) => {
  const characters = Array.from(value || '');
  if (characters.length === 0) return '';

  let start = characters.length - 1;
  while (start > 0 && DEVANAGARI_COMBINING_MARK.test(characters[start])) {
    start -= 1;
  }
  if (start > 0 && characters[start - 1] === '\u094D') {
    start -= 2;
    while (start > 0 && DEVANAGARI_COMBINING_MARK.test(characters[start])) {
      start -= 1;
    }
  }
  return characters.slice(0, Math.max(0, start)).join('');
};

export const removeLastGrapheme = (value) => {
  const characters = Array.from(value || '');
  if (characters.length === 0) return '';
  const last = characters[characters.length - 1];
  if (/[\u0900-\u097F]/.test(last)) {
    return removeLastDevanagariGrapheme(value);
  }
  if (/[\u0A00-\u0A7F]/.test(last)) {
    return removeLastGurmukhiGrapheme(value);
  }
  return characters.slice(0, -1).join('');
};

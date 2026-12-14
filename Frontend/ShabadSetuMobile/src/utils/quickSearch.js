/**
 * Pure quick-search routing rule matching ShabadSetu HomePage.jsx behavior.
 */
export const resolveQuickSearchAction = (rawQuery) => {
  const trimmed = (rawQuery || '').trim();
  if (!trimmed) {
    return { target: 'Search', params: { q: '', type: 0 } };
  }

  if (/^\d+$/.test(trimmed)) {
    const angNum = parseInt(trimmed, 10);
    if (angNum >= 1 && angNum <= 1430) {
      return { target: 'Reader', source: 'G', ang: angNum };
    }
  }

  const searchType = /[a-zA-Z]/.test(trimmed) ? 3 : 0;
  return {
    target: 'Search',
    params: {
      q: trimmed,
      type: searchType,
    },
  };
};

export default resolveQuickSearchAction;

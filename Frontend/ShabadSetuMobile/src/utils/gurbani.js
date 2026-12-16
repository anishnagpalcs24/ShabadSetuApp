/**
 * Pure Gurbani normalization, Larivaar formatting, and Ashtpadi segmentation helpers.
 * Preserves original Gurbani Unicode text without altering content.
 */

export const normalizeVerse = (rawItem) => {
  if (!rawItem) {
    return {
      id: '',
      shabadId: '',
      verse: '',
      larivaar: '',
      translation: '',
      transliteration: '',
      hindiTransliteration: '',
      teeka: '',
      writer: '',
      raag: '',
      pageNumber: '',
      lineNumber: '',
      firstLetters: '',
      source: 'G',
    };
  }

  const line = rawItem.line || rawItem;

  let verseText = '';
  if (typeof line.verse === 'string') {
    verseText = line.verse;
  } else if (line.verse && typeof line.verse === 'object') {
    if (typeof line.verse.unicode === 'string') {
      verseText = line.verse.unicode;
    } else if (typeof line.verse.gurmukhi === 'string') {
      verseText = line.verse.gurmukhi;
    } else if (typeof line.verse.akhar === 'string') {
      verseText = line.verse.akhar;
    } else if (line.verse.verse && typeof line.verse.verse === 'object') {
      verseText = line.verse.verse.unicode || line.verse.verse.gurmukhi || '';
    }
  } else if (line.gurmukhi && typeof line.gurmukhi === 'object') {
    verseText = line.gurmukhi.unicode || line.gurmukhi.akhar || '';
  } else if (typeof line.gurmukhi === 'string') {
    verseText = line.gurmukhi;
  } else if (typeof line.text === 'string') {
    verseText = line.text;
  }

  let larivaarText = '';
  if (line.larivaar && typeof line.larivaar === 'object') {
    larivaarText = line.larivaar.unicode || line.larivaar.akhar || '';
  } else if (typeof line.larivaar === 'string') {
    larivaarText = line.larivaar;
  }

  let translationText = '';
  if (line.translation && typeof line.translation === 'object') {
    if (line.translation.english && typeof line.translation.english === 'object') {
      translationText =
        line.translation.english.default ||
        line.translation.english.source_1 ||
        line.translation.english.source_2 ||
        line.translation.english.source_3 ||
        '';
    } else if (typeof line.translation.english === 'string') {
      translationText = line.translation.english;
    } else if (line.translation.en && typeof line.translation.en === 'object') {
      translationText =
        line.translation.en.bdb ||
        line.translation.en.ms ||
        line.translation.en.ssk ||
        line.translation.en.default ||
        '';
    } else if (typeof line.translation.en === 'string') {
      translationText = line.translation.en;
    }
  } else if (typeof line.translation === 'string') {
    translationText = line.translation;
  } else if (typeof line.english === 'string') {
    translationText = line.english;
  }

  let transliterationText = '';
  let hindiTransliterationText = '';
  if (line.transliteration && typeof line.transliteration === 'object') {
    if (line.transliteration.english && typeof line.transliteration.english === 'object') {
      transliterationText = line.transliteration.english.text || '';
    } else if (typeof line.transliteration.english === 'string') {
      transliterationText = line.transliteration.english;
    } else if (typeof line.transliteration.en === 'string') {
      transliterationText = line.transliteration.en;
    }

    const dev =
      line.transliteration.devanagari ||
      line.transliteration.hindi ||
      line.transliteration.hi;
    if (dev && typeof dev === 'object') {
      hindiTransliterationText = dev.text || dev.unicode || '';
    } else if (typeof dev === 'string') {
      hindiTransliterationText = dev;
    }
  } else if (typeof line.transliteration === 'string') {
    transliterationText = line.transliteration;
  }

  if (!hindiTransliterationText && typeof line.hindiTransliteration === 'string') {
    hindiTransliterationText = line.hindiTransliteration;
  }

  let teekaText = '';
  if (line.translation && typeof line.translation === 'object') {
    const pb = line.translation.punjabi;
    if (pb && typeof pb === 'object') {
      teekaText =
        pb.default?.unicode ||
        pb.default?.akhar ||
        pb.source_3?.unicode ||
        pb.source_6?.unicode ||
        pb.source_5?.unicode ||
        '';
    } else if (typeof pb === 'string') {
      teekaText = pb;
    }

    const pu = line.translation.pu;
    if (!teekaText && pu && typeof pu === 'object') {
      teekaText =
        pu.ms?.unicode ||
        pu.ft?.unicode ||
        pu.ss?.unicode ||
        pu.bdb?.unicode ||
        '';
    }
  } else if (typeof line.punjabi === 'string') {
    teekaText = line.punjabi;
  } else if (typeof line.teeka === 'string') {
    teekaText = line.teeka;
  }

  let writerName = '';
  if (line.writer && typeof line.writer === 'object') {
    writerName = line.writer.english || line.writer.unicode || '';
  } else if (typeof line.writer === 'string') {
    writerName = line.writer;
  }

  let raagName = '';
  if (line.raag && typeof line.raag === 'object') {
    raagName = line.raag.english || line.raag.unicode || '';
  } else if (typeof line.raag === 'string') {
    raagName = line.raag;
  }

  let pageNum =
    line.pageno || line.page_no || line.pageNo || line.page || line.ang || '';
  if (typeof pageNum === 'object' && pageNum !== null) {
    pageNum = pageNum.page || pageNum.ang || pageNum.pageno || pageNum.pageNo || '';
  }

  let sourceVal = 'G';
  if (typeof line.source === 'string') {
    sourceVal = line.source;
  } else if (line.source && typeof line.source === 'object') {
    sourceVal = line.source.code || line.source.english || 'G';
  }

  const firstLetters =
    line.firstletters?.unicode ||
    line.firstletters?.akhar ||
    (typeof line.firstletters === 'string' ? line.firstletters : '');

  return {
    id: String(line.id || line.verse_id || line.verseId || line.orderid || ''),
    shabadId: String(line.shabadid || line.shabad_id || line.shabadId || ''),
    verse: typeof verseText === 'string' ? verseText : '',
    larivaar: typeof larivaarText === 'string' ? larivaarText : '',
    translation: typeof translationText === 'string' ? translationText : '',
    transliteration: typeof transliterationText === 'string' ? transliterationText : '',
    hindiTransliteration:
      typeof hindiTransliterationText === 'string' ? hindiTransliterationText : '',
    teeka: typeof teekaText === 'string' ? teekaText : '',
    writer: typeof writerName === 'string' ? writerName : '',
    raag: typeof raagName === 'string' ? raagName : '',
    pageNumber: String(pageNum || ''),
    lineNumber: String(line.lineno || line.orderid || ''),
    firstLetters: typeof firstLetters === 'string' ? firstLetters : '',
    source: String(sourceVal || 'G'),
  };
};

export const formatGurmukhiLine = (verseObj, isLarivaar = false) => {
  if (!verseObj) return '';
  if (typeof verseObj === 'string') {
    return isLarivaar ? verseObj.replace(/\s+/g, '') : verseObj;
  }
  if (isLarivaar) {
    if (verseObj.larivaar) {
      return verseObj.larivaar;
    }
    return (verseObj.verse || '').replace(/\s+/g, '');
  }
  return verseObj.verse || '';
};

/**
 * Segments Ashtpadi-structured Banis (Sukhmani Sahib) into 24 Ashtpadis.
 */
export const detectAshtpadis = (verses) => {
  if (!verses || verses.length === 0) return null;

  const isSukhmani = verses.some((v) => {
    const text = v.verse || v.gurmukhi || '';
    return text.includes('ਸੁਖਮਨੀ') || text.includes('ਅਸਟਪਦੀ');
  });

  if (!isSukhmani) return null;

  const sections = [];
  let current = null;

  verses.forEach((v, index) => {
    const text = v.verse || '';
    if (index === 0 || (text.startsWith('ਸਲੋਕੁ ॥') && index > 15)) {
      if (current) {
        current.endIndex = index - 1;
        current.verses = verses.slice(current.startIndex, index);
        sections.push(current);
      }
      const num = sections.length + 1;
      current = {
        number: num,
        title: `ਅਸਟਪਦੀ ${num}`,
        englishTitle: `Ashtpadi ${num}`,
        startIndex: index,
      };
    }
  });

  if (current) {
    current.endIndex = verses.length - 1;
    current.verses = verses.slice(current.startIndex);
    sections.push(current);
  }

  return sections.length > 1 ? sections : null;
};

/**
 * Determines font size and color for English/Hindi transliteration lines.
 * When Original Gurbani is hidden and exactly one transliteration script is active,
 * that script acts as the primary reading text and responds to Gurbani font sizing
 * using the primary dark/scripture color.
 */
export const getStandaloneTransliterationDisplay = ({
  showGurbani,
  punjlish,
  hindiTransliteration,
  gurbaniFontSize,
  punjlishFontSize,
  hindiTransliterationFontSize,
  colors,
}) => {
  const englishAlone =
    !showGurbani && Boolean(punjlish) && !hindiTransliteration;
  const hindiAlone =
    !showGurbani && Boolean(hindiTransliteration) && !punjlish;

  return {
    englishAlone,
    hindiAlone,
    englishColor: englishAlone ? colors.scripture : colors.textSecondary,
    englishFontSize: englishAlone ? gurbaniFontSize : punjlishFontSize,
    hindiColor: hindiAlone ? colors.scripture : colors.textSecondary,
    hindiFontSize: hindiAlone ? gurbaniFontSize : hindiTransliterationFontSize,
  };
};

export default {
  normalizeVerse,
  formatGurmukhiLine,
  detectAshtpadis,
  getStandaloneTransliterationDisplay,
};

/**
 * Offline Scripture Data Store Interface
 *
 * Designed to read pre-validated local Granth Ang JSONs / SQLite records
 * bundled in the application without making network calls during normal reading.
 *
 * Granth sources:
 * - G: Sri Guru Granth Sahib Ji (1430 Angs)
 * - D: Sri Dasam Granth Sahib Ji (1428 Angs)
 * - B: Vaaran Bhai Gurdas Ji (40 Vaars)
 * - N: Bhai Nand Lal Ji (100 Pages)
 * - A: Amrit Keertan Gutka (1050 Pages)
 */

import { GRANTH_SOURCES } from '../../utils/sources';

export const getSourceMetadata = (sourceCode = 'G') => {
  return (
    GRANTH_SOURCES.find((item) => item.code === sourceCode) || GRANTH_SOURCES[0]
  );
};

/**
 * Placeholder offline lookup until Granth bulk data is synced after licensing
 * confirmation and bundled via Phase 1 pipeline.
 */
export const getOfflineAng = (page = 1, sourceCode = 'G') => {
  return {
    available: false,
    source: sourceCode,
    page: Number(page) || 1,
    verses: [],
    reason:
      'Offline Granth corpus not yet bundled. Run Phase 1 Granth sync after confirming upstream API licensing.',
  };
};

export default {
  getSourceMetadata,
  getOfflineAng,
};

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { GRANTH_SOURCES } from '../utils/sources';

const ReaderContext = createContext(null);

export const ReaderProvider = ({ children }) => {
  const [source, setSourceState] = useState('G');
  const [page, setPageState] = useState(1);

  const currentSourceInfo = useMemo(
    () => GRANTH_SOURCES.find((s) => s.code === source) || GRANTH_SOURCES[0],
    [source]
  );
  const maxPage = currentSourceInfo.totalPages || 1430;

  const setSource = useCallback((newSource) => {
    setSourceState(newSource);
    setPageState(1);
  }, []);

  const setPage = useCallback(
    (newPage) => {
      const valid = Math.max(1, Math.min(parseInt(newPage, 10) || 1, maxPage));
      setPageState(valid);
    },
    [maxPage]
  );

  const navigateToAng = useCallback((targetSource, targetPage) => {
    const srcCode = targetSource || 'G';
    const info = GRANTH_SOURCES.find((s) => s.code === srcCode) || GRANTH_SOURCES[0];
    const targetMax = info.totalPages || 1430;
    const valid = Math.max(1, Math.min(parseInt(targetPage, 10) || 1, targetMax));
    setSourceState(srcCode);
    setPageState(valid);
  }, []);

  const nextPage = useCallback(() => {
    setPageState((prev) => Math.min(prev + 1, maxPage));
  }, [maxPage]);

  const prevPage = useCallback(() => {
    setPageState((prev) => Math.max(prev - 1, 1));
  }, []);

  const value = useMemo(
    () => ({
      source,
      sourceInfo: currentSourceInfo,
      page,
      maxPage,
      setSource,
      setPage,
      navigateToAng,
      nextPage,
      prevPage,
    }),
    [
      source,
      currentSourceInfo,
      page,
      maxPage,
      setSource,
      setPage,
      navigateToAng,
      nextPage,
      prevPage,
    ]
  );

  return (
    <ReaderContext.Provider value={value}>{children}</ReaderContext.Provider>
  );
};

export const useReader = () => {
  const context = useContext(ReaderContext);
  if (!context) {
    throw new Error('useReader must be used within ReaderProvider');
  }
  return context;
};

export default ReaderContext;

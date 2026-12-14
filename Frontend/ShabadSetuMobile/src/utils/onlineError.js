export const ONLINE_ERROR_MESSAGES = {
  offline: 'You’re offline. Check your internet connection and try again.',
  timeout: 'This is taking longer than expected. Please try again.',
  empty: 'Nothing is available right now. Please check again later.',
  generic: 'We couldn’t load this content. Please try again.',
};

export const classifyOnlineError = (error) => {
  const message = String(error?.message || '').toLowerCase();
  const status = Number(error?.status || error?.statusCode || 0);

  if (
    error?.name === 'AbortError' ||
    /\b(timeout|timed out|request timed out|aborted)\b/.test(message)
  ) {
    return 'timeout';
  }

  if (
    /network request failed|network error|failed to fetch|no internet|offline|connection (lost|failed|refused)|enotfound|econnrefused|etimedout|eai_again|unknown host/.test(
      message,
    ) ||
    (error instanceof TypeError && /network|fetch|connection/.test(message))
  ) {
    return 'offline';
  }

  if (
    status === 404 ||
    status === 204 ||
    /\b(no verses|empty|nothing is available)\b/.test(message)
  ) {
    return 'empty';
  }

  return 'generic';
};

export const logTechnicalError = (context, error) => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn(`[${context}]`, error);
  }
};

export const getOnlineErrorMessage = (error, fallbackMessage) => {
  const kind = classifyOnlineError(error);
  if (kind === 'generic' && typeof fallbackMessage === 'string' && fallbackMessage) {
    return fallbackMessage;
  }
  return ONLINE_ERROR_MESSAGES[kind] || ONLINE_ERROR_MESSAGES.generic;
};

export default getOnlineErrorMessage;

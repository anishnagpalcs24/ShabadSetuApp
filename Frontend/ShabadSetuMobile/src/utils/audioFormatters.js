/**
 * Formats seconds into mm:ss or h:mm:ss for Audio Paath display.
 */
export const formatAudioTime = (totalSeconds) => {
  const num = Number(totalSeconds);
  if (!num || Number.isNaN(num) || num < 0 || !Number.isFinite(num)) {
    return '0:00';
  }
  const rounded = Math.floor(num);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  const ss = seconds < 10 ? `0${seconds}` : String(seconds);

  if (hours > 0) {
    const mm = minutes < 10 ? `0${minutes}` : String(minutes);
    return `${hours}:${mm}:${ss}`;
  }
  return `${minutes}:${ss}`;
};

export default formatAudioTime;

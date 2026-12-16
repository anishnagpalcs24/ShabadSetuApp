// Dedicated mobile app Backend base URL on Vercel
export const SEVA_BACKEND_BASE_URL = 'https://shabad-setu-app.vercel.app/api/v1';

// In local Metro/emulator development (`adb reverse tcp:3000 tcp:3000`),
// try localhost:3000 first for new endpoints, falling back to Vercel cleanly.
export const LOCAL_DEV_BACKEND_BASE_URL = 'http://localhost:3000/api/v1';

export const getMobileBackendBaseUrls = () => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    return [LOCAL_DEV_BACKEND_BASE_URL, SEVA_BACKEND_BASE_URL];
  }
  return [SEVA_BACKEND_BASE_URL];
};

export default {
  SEVA_BACKEND_BASE_URL,
  LOCAL_DEV_BACKEND_BASE_URL,
  getMobileBackendBaseUrls,
};

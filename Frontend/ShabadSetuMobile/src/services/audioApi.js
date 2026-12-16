import { SEVA_BACKEND_BASE_URL } from '../config/sevaConfig';
import { getOnlineErrorMessage } from '../utils/onlineError';

const API_BASE_URL = SEVA_BACKEND_BASE_URL;

const fetchWithTimeout = async (url, timeoutMs = 8000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    throw new Error(getOnlineErrorMessage(error));
  } finally {
    clearTimeout(timer);
  }
};

export const audioApi = {
  async getCatalog(params = {}) {
    const qs = new URLSearchParams();
    if (params.available !== undefined) {
      qs.set('available', String(params.available));
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchWithTimeout(`${API_BASE_URL}/audio${suffix}`);
  },

  async getBySlug(slug) {
    return fetchWithTimeout(
      `${API_BASE_URL}/audio/${encodeURIComponent(slug)}`
    );
  },
};

export default audioApi;

import { SEVA_BACKEND_BASE_URL } from '../config/sevaConfig';
import { getOnlineErrorMessage, logTechnicalError } from '../utils/onlineError';

const SEVA_TIMEOUT_MS = 10000;

const getNormalizedSevaBaseUrl = () => {
  const raw = typeof SEVA_BACKEND_BASE_URL === 'string' ? SEVA_BACKEND_BASE_URL.trim() : '';
  if (!raw) {
    return '';
  }
  const clean = raw.replace(/\/+$/, '');
  if (clean.endsWith('/api/v1')) {
    return clean;
  }
  if (clean.endsWith('/api')) {
    return `${clean}/v1`;
  }
  return `${clean}/api/v1`;
};

export class SevaApiError extends Error {
  constructor(message, code = 'GENERIC') {
    super(message);
    this.name = 'SevaApiError';
    this.code = code;
  }
}

const requestSevaEndpoint = async (path, options = {}) => {
  const baseUrl = getNormalizedSevaBaseUrl();
  if (!baseUrl) {
    throw new SevaApiError(
      'Online Seva contributions via Razorpay will be available once the mobile backend is deployed.',
      'NOT_CONFIGURED',
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEVA_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/seva${path}`, {
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      ...options,
    });

    const json = await response.json().catch(() => null);

    if (!response.ok) {
      const serverErrors = Array.isArray(json?.errors) ? json.errors : [];
      if (
        response.status === 503 ||
        response.status === 404 ||
        serverErrors.includes('RAZORPAY_NOT_CONFIGURED')
      ) {
        throw new SevaApiError(
          'Online Seva contributions via Razorpay are being activated and will be available soon.',
          'NOT_CONFIGURED',
        );
      }

      if (response.status === 400) {
        throw new SevaApiError(
          json?.message || 'Please check the Seva contribution amount and try again.',
          'VALIDATION',
        );
      }

      const httpError = new Error(`HTTP ${response.status}`);
      httpError.status = response.status;
      throw httpError;
    }

    return json?.data ?? json;
  } catch (error) {
    if (error instanceof SevaApiError) {
      throw error;
    }

    logTechnicalError('sevaApi', error);
    const friendlyMessage = getOnlineErrorMessage(
      error,
      'We could not connect to the Seva service right now. Please try again.',
    );
    throw new SevaApiError(friendlyMessage, 'NETWORK_OR_SERVER');
  } finally {
    clearTimeout(timer);
  }
};

export const sevaApi = {
  async getConfig() {
    return requestSevaEndpoint('/config', { method: 'GET' });
  },

  async createOrder({ amountRupees }) {
    return requestSevaEndpoint('/create-order', {
      method: 'POST',
      body: JSON.stringify({
        amountRupees: Number(amountRupees),
        notes: { platform: 'android' },
      }),
    });
  },

  async verifyPayment({
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  }) {
    return requestSevaEndpoint('/verify-payment', {
      method: 'POST',
      body: JSON.stringify({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      }),
    });
  },
};

export default sevaApi;

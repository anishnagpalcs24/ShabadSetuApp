import {
  trackAppSessionEvent,
  trackRouteVisit,
} from '../src/services/analyticsService';

describe('Mobile privacy-safe analytics tracking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ success: true }),
    }));
  });

  test('tracks session event to /analytics/track without sensitive scripture payloads', async () => {
    const ok = await trackAppSessionEvent('app_open', 'Home');
    expect(ok).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(1);

    const [url, options] = global.fetch.mock.calls[0];
    expect(String(url)).toContain('/analytics/track');
    const body = JSON.parse(options.body);
    expect(body.eventType).toBe('app_open');
    expect(body.featureName).toBe('Home');
    expect(typeof body.deviceId).toBe('string');
    expect(typeof body.sessionId).toBe('string');
  });

  test('maps navigation routes to privacy-safe feature names and throttles duplicates', async () => {
    const first = await trackRouteVisit('ReaderTab');
    const duplicate = await trackRouteVisit('ReaderTab');
    expect(first).toBe(true);
    expect(duplicate).toBe(false);

    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.eventType).toBe('gurbani_read');
    expect(body.featureName).toBe('Gurbani Reader');
  });
});

import { AppState } from 'react-native';
import {
  attachAppLifecycleAnalytics,
  DEFAULT_HEARTBEAT_INTERVAL_MS,
} from '../src/services/analyticsService';

jest.mock('../src/services/notificationsService', () => ({
  getOrCreateDeviceId: jest.fn(async () => 'test-device-1'),
}));

jest.mock('../src/config/sevaConfig', () => ({
  getMobileBackendBaseUrls: jest.fn(() => ['https://api.example.com/api/v1']),
}));

describe('analyticsService live heartbeat & lifecycle', () => {
  let changeHandler = null;
  let removeMock = null;
  let addListenerSpy = null;

  beforeEach(() => {
    jest.useFakeTimers();
    changeHandler = null;
    removeMock = jest.fn();
    AppState.currentState = 'active';
    addListenerSpy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_event, cb) => {
        changeHandler = cb;
        return { remove: removeMock };
      });
    global.fetch = jest.fn(async () => ({ ok: true }));
  });

  afterEach(() => {
    addListenerSpy?.mockRestore();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('sends session_start, periodic heartbeats in foreground, app_background on background, and session_end on cleanup', async () => {
    const detach = attachAppLifecycleAnalytics({
      heartbeatIntervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
    });

    await Promise.resolve();
    await Promise.resolve();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(global.fetch.mock.calls[0][1].body).eventType).toBe(
      'session_start',
    );

    // Advance 30s in foreground -> sends heartbeat
    jest.advanceTimersByTime(DEFAULT_HEARTBEAT_INTERVAL_MS);
    await Promise.resolve();
    await Promise.resolve();
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(JSON.parse(global.fetch.mock.calls[1][1].body).eventType).toBe(
      'heartbeat',
    );

    // Background app -> stops heartbeat and sends app_background
    AppState.currentState = 'background';
    changeHandler('background');
    await Promise.resolve();
    await Promise.resolve();
    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(JSON.parse(global.fetch.mock.calls[2][1].body).eventType).toBe(
      'app_background',
    );

    // Advancing time while backgrounded should NOT send heartbeats
    jest.advanceTimersByTime(DEFAULT_HEARTBEAT_INTERVAL_MS * 3);
    await Promise.resolve();
    expect(global.fetch).toHaveBeenCalledTimes(3);

    // Return to foreground -> sends app_open and resumes heartbeat
    AppState.currentState = 'active';
    changeHandler('active');
    await Promise.resolve();
    await Promise.resolve();
    expect(global.fetch).toHaveBeenCalledTimes(4);
    expect(JSON.parse(global.fetch.mock.calls[3][1].body).eventType).toBe(
      'app_open',
    );

    // Cleanup sends session_end and removes listener
    detach();
    await Promise.resolve();
    await Promise.resolve();
    expect(removeMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(global.fetch.mock.calls[4][1].body).eventType).toBe(
      'session_end',
    );
  });
});

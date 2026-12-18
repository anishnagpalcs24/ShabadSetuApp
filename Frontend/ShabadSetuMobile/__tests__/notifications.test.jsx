import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserPreferencesProvider } from '../src/context/UserPreferencesContext';
import { NotificationProvider } from '../src/context/NotificationContext';
import { NotificationsScreen } from '../src/screens/NotificationsScreen';
import { FeedbackScreen } from '../src/screens/FeedbackScreen';
import { fetchMobileNotifications } from '../src/services/notificationsService';

const collectText = node => {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (node.type === 'Text' && Array.isArray(node.children)) {
    return node.children.map(collectText).join('');
  }
  if (Array.isArray(node.children)) {
    return node.children.map(collectText).join(' ');
  }
  return '';
};

describe('Mobile Notifications and Feedback integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn(async url => {
      if (String(url).includes('/notifications/register-device')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: { device: { device_id: 'test-dev' }, deviceToken: 'tok-test-123' },
          }),
        };
      }
      if (String(url).includes('/notifications?')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: {
              unreadCount: 1,
              notifications: [
                {
                  id: 'notif-1',
                  title: "Today's Hukamnama is here 🙏",
                  message: 'Begin your day with the blessings of Gurbani.',
                  type: 'hukamnama',
                  action_route: 'Hukamnama',
                  is_read: false,
                  created_at: '2026-12-15T06:00:00.000Z',
                },
              ],
            },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({ success: true, data: { items: [] } }),
      };
    });
  });

  test('NotificationsScreen renders backend notifications and unread count cleanly', async () => {
    const navigation = { navigate: jest.fn() };
    let tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <NotificationProvider navigationRef={null}>
            <NotificationsScreen navigation={navigation} />
          </NotificationProvider>
        </UserPreferencesProvider>,
      );
    });

    const renderedText = collectText(tree.toJSON());
    expect(renderedText).toContain('Unread');
    expect(renderedText).toContain('Mark all read');
    expect(renderedText).toContain("Today's Hukamnama is here");
    expect(renderedText).toContain('Begin your day with the blessings of Gurbani.');
    expect(renderedText).toContain('HUKAMNAMA');
    await act(async () => {
      tree.unmount();
    });
  });

  test('strips manual admin notifications and retains only the newest Hukamnama notification', async () => {
    global.fetch = jest.fn(async url => {
      if (String(url).includes('/notifications/register-device')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: { device: { device_id: 'test-dev' }, deviceToken: 'tok-test-123' },
          }),
        };
      }
      if (String(url).includes('/notifications?')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: {
              unreadCount: 4,
              notifications: [
                {
                  id: 'manual-1',
                  title: 'Welcome To Shabad Setu',
                  message: 'Update ShabadSetu',
                  type: 'app_update',
                  is_read: false,
                  created_at: '2026-12-16T08:00:00.000Z',
                },
                {
                  id: 'manual-2',
                  title: 'Anish Test',
                  message: 'Manual notice',
                  type: 'announcement',
                  is_read: false,
                  created_at: '2026-12-16T07:00:00.000Z',
                },
                {
                  id: 'hukam-old',
                  title: "Yesterday's Hukamnama",
                  message: 'Old Hukamnama',
                  type: 'hukamnama',
                  hukamnama_date: '2026-12-15',
                  is_read: false,
                  created_at: '2026-12-15T06:00:00.000Z',
                },
                {
                  id: 'hukam-new',
                  title: "Today's Hukamnama is here",
                  message: 'New Hukamnama (2026-12-16 · Ang 608)',
                  type: 'hukamnama',
                  hukamnama_date: '2026-12-16',
                  is_read: false,
                  created_at: '2026-12-16T06:00:00.000Z',
                },
              ],
            },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({ success: true, data: { items: [] } }),
      };
    });

    const result = await fetchMobileNotifications();
    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe('hukam-new');
    expect(result.unreadCount).toBe(1);

    // Offline cache fallback also strips legacy manual notices
    global.fetch = jest.fn(async () => {
      throw new Error('Offline');
    });
    await AsyncStorage.setItem(
      '@shabadsetu_notifications_cache',
      JSON.stringify({
        items: [
          { id: 'manual-cache', title: 'Manual', type: 'announcement', is_read: false },
          { id: 'hukam-cache', title: 'Today Hukamnama', type: 'hukamnama', hukamnama_date: '2026-12-16', is_read: false },
        ],
        unreadCount: 2,
      }),
    );
    const cachedRes = await fetchMobileNotifications();
    expect(cachedRes.fromCache).toBe(true);
    expect(cachedRes.items).toHaveLength(1);
    expect(cachedRes.items[0].id).toBe('hukam-cache');
  });

  test('FeedbackScreen renders categories and submit button cleanly', async () => {
    let tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <FeedbackScreen />
        </UserPreferencesProvider>,
      );
    });

    const renderedText = collectText(tree.toJSON());
    expect(renderedText).toContain('Share Feedback or Request Support');
    expect(renderedText).toContain('Bug Report');
    expect(renderedText).toContain('Submit Feedback');
    await act(async () => {
      tree.unmount();
    });
  });

  test('falls back to live Sri Harmandir Sahib Hukamnama alert when backend notifications return 500 without cache', async () => {
    await AsyncStorage.clear();
    global.fetch = jest.fn(async url => {
      const urlStr = String(url);
      if (urlStr.includes('banidb.com') || urlStr.includes('hukamnama')) {
        return {
          ok: true,
          json: async () => ({
            isLatest: true,
            date: {
              gregorian: { date: '17', month: '12', year: '2026', day: 'Thursday' },
            },
            hukamnamainfo: {
              pageno: 722,
              raag: { unicode: 'ਰਾਗੁ ਤਿਲੰਗ', english: 'Raag Tilang' },
              writer: { english: 'Guru Nanak Dev Ji' },
            },
            hukamnama: [
              {
                line: {
                  id: 'line-1',
                  gurmukhi: { unicode: 'ਇਆਨੜੀਏ ਮਾਨੜਾ ਕਾਇ ਕਰੇਹਿ ॥' },
                  translation: { english: { bdb: 'O foolish soul, why are you proud?' } },
                },
              },
            ],
          }),
        };
      }
      return {
        ok: false,
        status: 500,
        json: async () => ({ success: false, message: 'Server error' }),
      };
    });

    const res = await fetchMobileNotifications();
    expect(res.items).toHaveLength(1);
    expect(res.items[0].type).toBe('hukamnama');
    expect(res.items[0].message).toContain('Ang 722');
    expect(res.unreadCount).toBe(1);
  });
});

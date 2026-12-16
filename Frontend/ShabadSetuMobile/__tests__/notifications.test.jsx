import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { UserPreferencesProvider } from '../src/context/UserPreferencesContext';
import { NotificationProvider } from '../src/context/NotificationContext';
import { NotificationsScreen } from '../src/screens/NotificationsScreen';
import { FeedbackScreen } from '../src/screens/FeedbackScreen';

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
});

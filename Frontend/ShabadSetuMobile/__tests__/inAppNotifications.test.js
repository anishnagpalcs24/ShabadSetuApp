import { filterSupportedNotificationItems } from '../src/services/notificationsService';

describe('In-app notification filtering', () => {
  it('retains all supported categories (announcement, app_update, maintenance, gurbani, hukamnama, live_stream) and excludes push-only items', () => {
    const raw = [
      {
        id: '1',
        title: 'General Notice',
        message: 'Welcome to ShabadSetu',
        type: 'announcement',
        action_params: { deliveryMethod: 'in_app' },
        created_at: '2026-12-27T06:00:00.000Z',
      },
      {
        id: '2',
        title: 'App Update',
        message: 'New version available',
        type: 'app_update',
        action_params: { deliveryMethod: 'both' },
        created_at: '2026-12-27T05:00:00.000Z',
      },
      {
        id: '3',
        title: 'Maintenance',
        message: 'Scheduled maintenance',
        type: 'maintenance',
        action_params: { deliveryMethod: 'in_app' },
        created_at: '2026-12-27T04:00:00.000Z',
      },
      {
        id: '4',
        title: 'Gurbani Info',
        message: 'New Shabad notes',
        type: 'gurbani',
        action_params: { deliveryMethod: 'in_app' },
        created_at: '2026-12-27T03:00:00.000Z',
      },
      {
        id: '5',
        title: 'Push Only Alert',
        message: 'Should not appear in inbox',
        type: 'announcement',
        action_params: { deliveryMethod: 'push' },
        created_at: '2026-12-27T07:00:00.000Z',
      },
      {
        id: '6',
        title: 'Hukamnama Today',
        message: 'Ang 708',
        type: 'hukamnama',
        hukamnama_date: '2026-12-27',
        created_at: '2026-12-27T01:00:00.000Z',
      },
      {
        id: '7',
        title: 'Old Hukamnama',
        message: 'Ang 700',
        type: 'hukamnama',
        hukamnama_date: '2026-12-26',
        created_at: '2026-12-26T01:00:00.000Z',
      },
    ];

    const filtered = filterSupportedNotificationItems(raw);
    const ids = filtered.map(item => item.id);

    expect(ids).toEqual(['1', '2', '3', '4', '6']);
    expect(ids).not.toContain('5');
    expect(ids).not.toContain('7');
  });
});

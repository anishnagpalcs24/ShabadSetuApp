import React from 'react';
import { ScrollView } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { UserPreferencesProvider } from '../src/context/UserPreferencesContext';
import { SpecialLiveStreamSection } from '../src/components/SpecialLiveStreamSection';
import { HomeScreen } from '../src/screens/HomeScreen';
import { DARK_COLORS, LIGHT_COLORS } from '../src/theme/tokens';

let mockActiveLiveStreams = [];

jest.mock('@react-navigation/native', () => {
  const ReactActual = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useFocusEffect: callback => {
      ReactActual.useEffect(() => callback(), [callback]);
    },
  };
});

jest.mock('../src/ads/InterstitialAdManager', () => ({
  showInterstitialAd: cb => {
    if (typeof cb === 'function') cb();
  },
}));

jest.mock('../src/ads/AdBanner', () => () => null);

jest.mock('../src/context/NotificationContext', () => ({
  useNotifications: () => ({
    unreadCount: 0,
    runtimeConfig: null,
    publishedContent: [],
    activeLiveStreams: mockActiveLiveStreams,
  }),
}));

jest.mock('../src/services/hukamnamaApi', () => ({
  fetchTodayHukamnama: jest.fn().mockResolvedValue(null),
}));

jest.mock('../src/services/libraryStorage', () => ({
  getReadingHistory: jest.fn().mockResolvedValue([]),
  getBookmarks: jest.fn().mockResolvedValue([]),
  getNotes: jest.fn().mockResolvedValue([]),
}));

jest.mock('../src/services/sehajPaathStorage', () => ({
  loadSehajPaathState: jest.fn().mockResolvedValue(null),
  getSehajPaathStats: jest.fn().mockReturnValue({
    percentage: 0,
    completedCount: 0,
    totalAngs: 1430,
  }),
}));

const collectText = root =>
  root
    .findAllByType('Text')
    .map(node => (Array.isArray(node.children) ? node.children.join('') : ''))
    .join('\n');

const SAMPLE_LIVE_STREAMS = [
  {
    id: 'stream-1',
    title: 'Anish Nagpal',
    description: 'Live Spiritual Session',
    status: 'live',
    thumbnail_url: 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    youtube_video_id: 'dQw4w9WgXcQ',
    youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  },
  {
    id: 'stream-2',
    title: 'Asa Di Vaar Samagam',
    description: 'Morning Kirtan Broadcast',
    status: 'live',
    youtube_video_id: 'jfKfPfyJRdk',
    youtube_url: 'https://www.youtube.com/live/jfKfPfyJRdk',
  },
  {
    id: 'stream-scheduled',
    title: 'Upcoming Evening Session',
    description: 'Starts at 6 PM IST',
    status: 'scheduled',
    youtube_video_id: 'aaaaaaaaaaa',
    youtube_url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
  },
];

describe('SpecialLiveStreamSection & HomeScreen Conditional Carousel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockActiveLiveStreams = [];
  });

  test('hides entire section (heading, cards, pagination dots) when no active live stream exists', async () => {
    let renderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <SpecialLiveStreamSection
          streams={[]}
          colors={DARK_COLORS}
          isDark
          onSelectStream={jest.fn()}
        />,
      );
    });
    expect(renderer.toJSON()).toBeNull();

    // Also hidden when backend only returns scheduled or ended streams
    await act(async () => {
      renderer.update(
        <SpecialLiveStreamSection
          streams={[SAMPLE_LIVE_STREAMS[2], { ...SAMPLE_LIVE_STREAMS[0], status: 'ended' }]}
          colors={LIGHT_COLORS}
          isDark={false}
          onSelectStream={jest.fn()}
        />,
      );
    });
    expect(renderer.toJSON()).toBeNull();

    await act(async () => {
      renderer.unmount();
    });
  });

  test('renders active live streams only, supports tap navigation, pagination dots, and View All sheet', async () => {
    jest.useFakeTimers();
    const onSelectStream = jest.fn();
    let renderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <SpecialLiveStreamSection
          streams={SAMPLE_LIVE_STREAMS}
          colors={DARK_COLORS}
          isDark
          onSelectStream={onSelectStream}
        />,
      );
    });

    const text = collectText(renderer.root);
    expect(text).toContain('SPECIAL LIVE STREAM');
    expect(text).toContain('View All');
    expect(text).toContain('Anish Nagpal');
    expect(text).toContain('Live Spiritual Session');
    expect(text).toContain('Asa Di Vaar Samagam');
    expect(text).toContain('LIVE NOW');
    expect(text).toContain('Live Stream');
    expect(text).not.toContain('Upcoming Evening Session');

    // Verify 2 live cards -> 2 pagination dots (first active, second unselected)
    const getDots = () =>
      renderer.root.findAll(
        node =>
          typeof node.props?.onPress === 'function' &&
          String(node.props?.accessibilityLabel || '').startsWith('Live stream '),
      );

    const dots = getDots();
    expect(dots).toHaveLength(2);
    expect(dots[0].props.accessibilityState.selected).toBe(true);
    expect(dots[1].props.accessibilityState.selected).toBe(false);

    // Horizontal ScrollView configures partial-card snap interval & stops auto-slide on drag
    const scrollView = renderer.root.findAllByType(ScrollView)[0];
    expect(scrollView.props.horizontal).toBe(true);
    expect(scrollView.props.snapToInterval).toBeGreaterThan(240);

    // Pause during user drag, advance timer, verify dot stays on 0 while interacting
    await act(async () => {
      scrollView.props.onScrollBeginDrag();
    });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(getDots()[0].props.accessibilityState.selected).toBe(true);

    // Finish interaction and allow auto-slide to advance from 0 -> 1
    await act(async () => {
      scrollView.props.onMomentumScrollEnd({
        nativeEvent: { contentOffset: { x: 0 } },
      });
    });
    await act(async () => {
      jest.advanceTimersByTime(1600);
    });
    await act(async () => {
      jest.advanceTimersByTime(4600);
    });
    expect(getDots()[1].props.accessibilityState.selected).toBe(true);

    // Open View All modal and tap a live stream inside it
    const viewAllBtn = renderer.root.find(
      node =>
        typeof node.props?.onPress === 'function' &&
        node.props?.accessibilityLabel === 'View all active live streams',
    );
    await act(async () => {
      viewAllBtn.props.onPress();
    });
    expect(collectText(renderer.root)).toContain('Special Live Streams');

    // Tapping a card or play button opens that exact stream
    const playBtn = renderer.root.findAll(
      node =>
        typeof node.props?.onPress === 'function' &&
        node.props?.accessibilityLabel === 'Play Asa Di Vaar Samagam',
    )[0];
    await act(async () => {
      playBtn.props.onPress();
    });
    expect(onSelectStream).toHaveBeenCalledWith(SAMPLE_LIVE_STREAMS[1]);

    // When streams transition to empty, entire section disappears
    await act(async () => {
      renderer.update(
        <SpecialLiveStreamSection
          streams={[]}
          colors={DARK_COLORS}
          isDark
          onSelectStream={onSelectStream}
        />,
      );
    });
    expect(renderer.toJSON()).toBeNull();

    await act(async () => {
      renderer.unmount();
    });
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  test('HomeScreen renders Special Live Stream immediately below hero and above Live Kirtan, and hides when inactive', async () => {
    jest.useFakeTimers();
    mockActiveLiveStreams = [SAMPLE_LIVE_STREAMS[0]];
    const navigation = { navigate: jest.fn() };
    let renderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <HomeScreen navigation={navigation} />
        </UserPreferencesProvider>,
      );
    });

    const renderedText = collectText(renderer.root);
    const specialIdx = renderedText.indexOf('SPECIAL LIVE STREAM');
    const liveKirtanIdx = renderedText.indexOf('LIVE KIRTAN');
    expect(specialIdx).toBeGreaterThan(-1);
    expect(liveKirtanIdx).toBeGreaterThan(specialIdx);
    expect(renderedText).toContain('Anish Nagpal');

    const streamCard = renderer.root.find(
      node =>
        typeof node.props?.onPress === 'function' &&
        node.props?.accessibilityLabel === 'Anish Nagpal, Live Now',
    );
    await act(async () => {
      streamCard.props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith('LiveStreamPlayer', {
      stream: SAMPLE_LIVE_STREAMS[0],
    });

    // Now simulate stream ending via NotificationContext update
    mockActiveLiveStreams = [];
    await act(async () => {
      renderer.update(
        <UserPreferencesProvider>
          <HomeScreen navigation={navigation} />
        </UserPreferencesProvider>,
      );
    });
    const textAfterEnd = collectText(renderer.root);
    expect(textAfterEnd).not.toContain('SPECIAL LIVE STREAM');
    expect(textAfterEnd).toContain('LIVE KIRTAN');

    await act(async () => {
      jest.runOnlyPendingTimers();
      renderer.unmount();
    });
    jest.clearAllTimers();
    jest.useRealTimers();
  });
});

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Circle, Line, Polyline, Rect } from 'react-native-svg';
import { FONTS } from '../theme/tokens';

const strokeProps = (color, strokeWidth = 1.75) => ({
  fill: 'none',
  stroke: color,
  strokeWidth,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
});

export const IconHome = ({ size = 20, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
      {...strokeProps(color)}
    />
    <Polyline points="9 22 9 12 15 12 15 22" {...strokeProps(color)} />
  </Svg>
);

export const Radio = ({ size = 20, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M16.247 7.761a6 6 0 0 1 0 8.478"
      {...strokeProps(color)}
    />
    <Path
      d="M19.075 4.933a10 10 0 0 1 0 14.134"
      {...strokeProps(color)}
    />
    <Path
      d="M4.925 19.067a10 10 0 0 1 0-14.134"
      {...strokeProps(color)}
    />
    <Path
      d="M7.753 16.239a6 6 0 0 1 0-8.478"
      {...strokeProps(color)}
    />
    <Circle cx="12" cy="12" r="2" {...strokeProps(color)} />
  </Svg>
);


export const IconLayers = ({ size = 20, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"
      {...strokeProps(color)}
    />
    <Path
      d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"
      {...strokeProps(color)}
    />
    <Path
      d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"
      {...strokeProps(color)}
    />
  </Svg>
);

export const IconBookOpen = ({ size = 20, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 5v16" {...strokeProps(color)} />
    <Path
      d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"
      {...strokeProps(color)}
    />
  </Svg>
);

export const IconBook = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" {...strokeProps(color)} />
    <Path
      d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
      {...strokeProps(color)}
    />
  </Svg>
);

export const IconSearch = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx="11" cy="11" r="8" {...strokeProps(color)} />
    <Line x1="21" y1="21" x2="16.65" y2="16.65" {...strokeProps(color)} />
  </Svg>
);

export const IconSun = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx="12" cy="12" r="5" {...strokeProps(color)} />
    <Line x1="12" y1="1" x2="12" y2="3" {...strokeProps(color)} />
    <Line x1="12" y1="21" x2="12" y2="23" {...strokeProps(color)} />
    <Line x1="4.22" y1="4.22" x2="5.64" y2="5.64" {...strokeProps(color)} />
    <Line x1="18.36" y1="18.36" x2="19.78" y2="19.78" {...strokeProps(color)} />
    <Line x1="1" y1="12" x2="3" y2="12" {...strokeProps(color)} />
    <Line x1="21" y1="12" x2="23" y2="12" {...strokeProps(color)} />
    <Line x1="4.22" y1="19.78" x2="5.64" y2="18.36" {...strokeProps(color)} />
    <Line x1="18.36" y1="5.64" x2="19.78" y2="4.22" {...strokeProps(color)} />
  </Svg>
);

export const IconMoon = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
      {...strokeProps(color)}
    />
  </Svg>
);

export const IconBookmark = ({
  isDark,
  size = 18,
  color = '#24483D',
  filled = false,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const IconHeadphones = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M3 18v-6a9 9 0 0 1 18 0v6" {...strokeProps(color)} />
    <Path
      d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"
      {...strokeProps(color)}
    />
  </Svg>
);

export const IconMic = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x="9" y="2" width="6" height="12" rx="3" {...strokeProps(color)} />
    <Path d="M5 10v2a7 7 0 0 0 14 0v-2" {...strokeProps(color)} />
    <Line x1="12" y1="19" x2="12" y2="22" {...strokeProps(color)} />
    <Line x1="8" y1="22" x2="16" y2="22" {...strokeProps(color)} />
  </Svg>
);

export const IconSettings = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx="12" cy="12" r="3" {...strokeProps(color)} />
    <Path
      d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
      {...strokeProps(color)}
    />
  </Svg>
);

export const IconArrowLeft = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Line x1="19" y1="12" x2="5" y2="12" {...strokeProps(color)} />
    <Polyline points="12 19 5 12 12 5" {...strokeProps(color)} />
  </Svg>
);

export const IconArrowRight = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Line x1="5" y1="12" x2="19" y2="12" {...strokeProps(color)} />
    <Polyline points="12 5 19 12 12 19" {...strokeProps(color)} />
  </Svg>
);

export const IconChevronLeft = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polyline points="15 18 9 12 15 6" {...strokeProps(color)} />
  </Svg>
);

export const IconChevronRight = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polyline points="9 18 15 12 9 6" {...strokeProps(color)} />
  </Svg>
);

export const IconClose = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Line x1="18" y1="6" x2="6" y2="18" {...strokeProps(color)} />
    <Line x1="6" y1="6" x2="18" y2="18" {...strokeProps(color)} />
  </Svg>
);

export const IconMenu = ({ size = 20, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Line x1="3" y1="12" x2="21" y2="12" {...strokeProps(color)} />
    <Line x1="3" y1="6" x2="21" y2="6" {...strokeProps(color)} />
    <Line x1="3" y1="18" x2="21" y2="18" {...strokeProps(color)} />
  </Svg>
);

export const IconCheck = ({ size = 16, color = '#2F6F4F' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polyline points="20 6 9 17 4 12" {...strokeProps(color)} />
  </Svg>
);

export const IconNote = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
      {...strokeProps(color)}
    />
    <Polyline points="14 2 14 8 20 8" {...strokeProps(color)} />
    <Line x1="16" y1="13" x2="8" y2="13" {...strokeProps(color)} />
    <Line x1="16" y1="17" x2="8" y2="17" {...strokeProps(color)} />
  </Svg>
);

export const IconPlus = ({ size = 16, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Line x1="12" y1="5" x2="12" y2="19" {...strokeProps(color)} />
    <Line x1="5" y1="12" x2="19" y2="12" {...strokeProps(color)} />
  </Svg>
);

export const IconPlay = ({ size = 16, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M8 5v14l11-7z" fill={color} />
  </Svg>
);

export const IconPause = ({ size = 16, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x="6" y="4" width="4" height="16" rx="1" fill={color} />
    <Rect x="14" y="4" width="4" height="16" rx="1" fill={color} />
  </Svg>
);

export const IconKeyboard = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x="2" y="5" width="20" height="14" rx="2" {...strokeProps(color)} />
    <Line x1="6" y1="9" x2="6" y2="9.01" {...strokeProps(color)} />
    <Line x1="10" y1="9" x2="10" y2="9.01" {...strokeProps(color)} />
    <Line x1="14" y1="9" x2="14" y2="9.01" {...strokeProps(color)} />
    <Line x1="18" y1="9" x2="18" y2="9.01" {...strokeProps(color)} />
    <Line x1="6" y1="13" x2="6" y2="13.01" {...strokeProps(color)} />
    <Line x1="10" y1="13" x2="10" y2="13.01" {...strokeProps(color)} />
    <Line x1="14" y1="13" x2="14" y2="13.01" {...strokeProps(color)} />
    <Line x1="18" y1="13" x2="18" y2="13.01" {...strokeProps(color)} />
    <Line x1="7" y1="16" x2="17" y2="16" {...strokeProps(color)} />
  </Svg>
);

export const IconSkipBack = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M19 20L9 12l10-8v16z" {...strokeProps(color)} />
    <Line x1="5" y1="19" x2="5" y2="5" {...strokeProps(color)} />
  </Svg>
);

export const IconSkipForward = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M5 4l10 8-10 8V4z" {...strokeProps(color)} />
    <Line x1="19" y1="5" x2="19" y2="19" {...strokeProps(color)} />
  </Svg>
);

export const IconVolume = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M11 5L6 9H2v6h4l5 4V5z" {...strokeProps(color)} />
    <Path d="M15.54 8.46a5 5 0 0 1 0 7.07" {...strokeProps(color)} />
    <Path d="M19.07 4.93a10 10 0 0 1 0 14.14" {...strokeProps(color)} />
  </Svg>
);

export const IconTrash = ({ size = 16, color = '#9E3A33' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polyline points="3 6 5 6 21 6" {...strokeProps(color)} />
    <Path
      d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
      {...strokeProps(color)}
    />
  </Svg>
);

export const IconFolder = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"
      {...strokeProps(color)}
    />
  </Svg>
);

export const IconClock = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx="12" cy="12" r="10" {...strokeProps(color)} />
    <Polyline points="12 6 12 12 16 14" {...strokeProps(color)} />
  </Svg>
);

export const IconRepeat = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polyline points="17 1 21 5 17 9" {...strokeProps(color)} />
    <Path d="M3 11V9a4 4 0 0 1 4-4h14" {...strokeProps(color)} />
    <Polyline points="7 23 3 19 7 15" {...strokeProps(color)} />
    <Path d="M21 13v2a4 4 0 0 1-4 4H3" {...strokeProps(color)} />
  </Svg>
);

export const IconShuffle = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polyline points="16 3 21 3 21 8" {...strokeProps(color)} />
    <Line x1="4" y1="20" x2="21" y2="3" {...strokeProps(color)} />
    <Polyline points="21 16 21 21 16 21" {...strokeProps(color)} />
    <Line x1="15" y1="15" x2="21" y2="21" {...strokeProps(color)} />
    <Line x1="4" y1="4" x2="9" y2="9" {...strokeProps(color)} />
  </Svg>
);

export const IconVolumeMute = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M11 5L6 9H2v6h4l5 4V5z" {...strokeProps(color)} />
    <Line x1="23" y1="9" x2="17" y2="15" {...strokeProps(color)} />
    <Line x1="17" y1="9" x2="23" y2="15" {...strokeProps(color)} />
  </Svg>
);

export const IconChevronUp = ({ size = 18, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polyline points="18 15 12 9 6 15" {...strokeProps(color)} />
  </Svg>
);

export const IconMoreVertical = ({ size = 20, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx="12" cy="5" r="1.5" fill={color} />
    <Circle cx="12" cy="12" r="1.5" fill={color} />
    <Circle cx="12" cy="19" r="1.5" fill={color} />
  </Svg>
);

export const IconInfo = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx="12" cy="12" r="10" {...strokeProps(color)} />
    <Line x1="12" y1="16" x2="12" y2="12" {...strokeProps(color)} />
    <Line x1="12" y1="8" x2="12.01" y2="8" {...strokeProps(color)} />
  </Svg>
);

export const IconBug = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M8 2l1.88 1.88" {...strokeProps(color)} />
    <Path d="M14.12 3.88L16 2" {...strokeProps(color)} />
    <Path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" {...strokeProps(color)} />
    <Path
      d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"
      {...strokeProps(color)}
    />
    <Path d="M12 20v-9" {...strokeProps(color)} />
    <Path d="M6.53 9C4.6 8.8 3 7.1 3 5" {...strokeProps(color)} />
    <Path d="M6 13H2" {...strokeProps(color)} />
    <Path d="M3 21c0-2.1 1.7-3.9 3.8-4" {...strokeProps(color)} />
    <Path d="M20.97 5c0 2.1-1.6 3.8-3.5 4" {...strokeProps(color)} />
    <Path d="M22 13h-4" {...strokeProps(color)} />
    <Path d="M17.2 17c2.1.1 3.8 1.9 3.8 4" {...strokeProps(color)} />
  </Svg>
);

export const IconCalendar = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect
      x="3"
      y="4"
      width="18"
      height="18"
      rx="2"
      ry="2"
      {...strokeProps(color)}
    />
    <Line x1="16" y1="2" x2="16" y2="6" {...strokeProps(color)} />
    <Line x1="8" y1="2" x2="8" y2="6" {...strokeProps(color)} />
    <Line x1="3" y1="10" x2="21" y2="10" {...strokeProps(color)} />
  </Svg>
);

export const IconBarChart = ({ size = 18, color = '#D6B364' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x="4" y="13" width="3.5" height="7" rx="1.5" fill={color} />
    <Rect x="10.25" y="8" width="3.5" height="12" rx="1.5" fill={color} />
    <Rect x="16.5" y="4" width="3.5" height="16" rx="1.5" fill={color} />
  </Svg>
);

export const IconBell = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"
      {...strokeProps(color)}
    />
    <Path d="M10 21h4" {...strokeProps(color)} />
  </Svg>
);

export const IconRefresh = ({ size = 16, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polyline points="23 4 23 10 17 10" {...strokeProps(color)} />
    <Polyline points="1 20 1 14 7 14" {...strokeProps(color)} />
    <Path
      d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"
      {...strokeProps(color)}
    />
  </Svg>
);
  
export const IconSparkles = ({ size = 18, color = '#D6B364' }) => (  
  <Svg width={size} height={size} viewBox="0 0 24 24">  
    <Path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" {...strokeProps(color)} />  
    <Path d="M5 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" {...strokeProps(color)} />  
  </Svg>  
);  
  
export const IconShield = ({ size = 18, color = '#24483D' }) => (  
  <Svg width={size} height={size} viewBox="0 0 24 24">  
    <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" {...strokeProps(color)} />  
  </Svg>  
);  
  
export const IconFeather = ({ size = 18, color = '#24483D' }) => (  
  <Svg width={size} height={size} viewBox="0 0 24 24">  
    <Path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" {...strokeProps(color)} />  
    <Line x1="16" y1="8" x2="2" y2="22" {...strokeProps(color)} />  
    <Line x1="17" y1="15" x2="9" y2="15" {...strokeProps(color)} />  
  </Svg>  
);

export const IconGlobe = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx="12" cy="12" r="10" {...strokeProps(color)} />
    <Line x1="2" y1="12" x2="22" y2="12" {...strokeProps(color)} />
    <Path
      d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"
      {...strokeProps(color)}
    />
  </Svg>
);


export const IconHeart = ({ size = 18, color = '#24483D', filled = false }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const IconShare = ({ size = 18, color = '#24483D' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx="18" cy="5" r="3" {...strokeProps(color)} />
    <Circle cx="6" cy="12" r="3" {...strokeProps(color)} />
    <Circle cx="18" cy="19" r="3" {...strokeProps(color)} />
    <Line x1="8.59" y1="13.51" x2="15.42" y2="17.49" {...strokeProps(color)} />
    <Line x1="15.41" y1="6.51" x2="8.59" y2="10.49" {...strokeProps(color)} />
  </Svg>
);

export const IconEkOankar = ({ size = 19, color = '#24483D' }) => {
  const glyphSize = Math.round(size * 0.96);
  const boxSize = Math.ceil(size * 1.5);
  return (
    <View style={[iconStyles.ekOankarWrap, { width: boxSize, height: boxSize }]}>
      <Text
        allowFontScaling={false}
        style={[
          iconStyles.ekOankarText,
          {
            color,
            fontSize: glyphSize,
            lineHeight: Math.round(glyphSize * 1.2),
          },
        ]}
      >
        ੴ
      </Text>
    </View>
  );
};

const iconStyles = StyleSheet.create({
  ekOankarWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ekOankarText: {
    fontFamily: FONTS.gurbaniSemiBold,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
});

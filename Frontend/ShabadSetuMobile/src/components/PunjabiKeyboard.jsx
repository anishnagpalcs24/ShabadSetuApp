import React from 'react';
import { VirtualScriptKeyboard } from './VirtualScriptKeyboard';

export const CORE_ROWS = [
  ['ੳ', 'ਅ', 'ੲ', 'ਸ', 'ਹ'],
  ['ਕ', 'ਖ', 'ਗ', 'ਘ', 'ਙ'],
  ['ਚ', 'ਛ', 'ਜ', 'ਝ', 'ਞ'],
  ['ਟ', 'ਠ', 'ਡ', 'ਢ', 'ਣ'],
  ['ਤ', 'ਥ', 'ਦ', 'ਧ', 'ਨ'],
  ['ਪ', 'ਫ', 'ਬ', 'ਭ', 'ਮ'],
  ['ਯ', 'ਰ', 'ਲ', 'ਵ', 'ੜ'],
];

export const PAIR_BINDI = ['ਸ਼', 'ਖ਼', 'ਗ਼', 'ਜ਼', 'ਫ਼', 'ਲ਼'];

export const MATRAS = [
  'ਾ', 'ਿ', 'ੀ', 'ੁ', 'ੂ', 'ੇ', 'ੈ',
  'ੋ', 'ੌ', 'ੰ', 'ੱ', '਼', 'ੴ', '॥',
];

const SECTIONS = [
  {
    key: 'letters',
    rows: CORE_ROWS,
  },
];

export const PunjabiKeyboard = (props) => (
  <VirtualScriptKeyboard
    title="ਗੁਰਮੁਖੀ ਕੀਬੋਰਡ"
    subtitle="ਮੁੱਖ ਅੱਖਰ · 35"
    sections={SECTIONS}
    closeLabel="Close Punjabi Keyboard"
    {...props}
  />
);

export default PunjabiKeyboard;

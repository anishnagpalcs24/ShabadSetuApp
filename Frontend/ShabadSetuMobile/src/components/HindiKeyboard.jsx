import React from 'react';
import { FONTS } from '../theme/tokens';
import { VirtualScriptKeyboard } from './VirtualScriptKeyboard';

export const HINDI_CONSONANTS = [
  ['क', 'ख', 'ग', 'घ', 'ङ'],
  ['च', 'छ', 'ज', 'झ', 'ञ'],
  ['ट', 'ठ', 'ड', 'ढ', 'ण'],
  ['त', 'थ', 'द', 'ध', 'न'],
  ['प', 'फ', 'ब', 'भ', 'म'],
  ['य', 'र', 'ल', 'व', 'श'],
  ['ष', 'स', 'ह', 'ळ', 'ड़'],
];

export const HINDI_SWAR_LETTERS = [
  ['अ', 'आ', 'इ', 'ई', 'उ'],
  ['ऊ', 'ए', 'ऐ', 'ओ', 'औ'],
];

export const HINDI_VOWELS_MATRAS = [
  ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ए'],
  ['ऐ', 'ओ', 'औ', 'ा', 'ि', 'ी', 'ु'],
  ['ू', 'े', 'ै', 'ो', 'ौ', 'ं', 'ः'],
  ['ँ', '्', '़', 'ॐ', 'ੴ', '।', '॥'],
];

export const HINDI_NUKTA_EXTRA = [
  ['क़', 'ख़', 'ग़', 'ज़', 'ढ़', 'फ़', 'य़'],
];

const SECTIONS = [
  {
    key: 'hindi-swar',
    rows: HINDI_SWAR_LETTERS,
  },
  {
    key: 'hindi-letters',
    rows: HINDI_CONSONANTS,
  },
];

export const HindiKeyboard = (props) => (
  <VirtualScriptKeyboard
    title="हिन्दी कीबोर्ड"
    subtitle="अक्षर"
    sections={SECTIONS}
    closeLabel="Close Hindi Keyboard"
    keyFontFamily={FONTS.uiMedium}
    {...props}
  />
);

export default HindiKeyboard;

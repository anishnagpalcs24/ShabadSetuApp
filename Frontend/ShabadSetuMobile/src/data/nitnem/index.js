/**
 * Bundled Offline Nitnem & Sundar Gutka Data Registry (17 Banis)
 * Uses lazy require() loaders so Metro bundles all 17 JSON files into the app
 * while only parsing a Bani's JSON in memory when opened.
 */

export const BUNDLED_BANIS_META = [
  {
    id: 1,
    name: 'ਜਪੁਜੀ ਸਾਹਿਬ',
    english: 'Japji Sahib',
    time: 'Morning (Amritvela)',
    author: 'Guru Nanak Dev Ji',
    categories: ['Nitnem'],
    isCoreNitnem: true,
    description:
      'The foundational composition of Sikh faith, revealing the nature of the Divine and truthful living.',
  },
  {
    id: 2,
    name: 'ਜਾਪੁ ਸਾਹਿਬ',
    english: 'Jaap Sahib',
    time: 'Morning (Amritvela)',
    author: 'Guru Gobind Singh Ji',
    categories: ['Nitnem', 'Stotras'],
    isCoreNitnem: true,
    description:
      '199 sacred verses glorifying the infinite, formless, attribute-less, and sovereign nature of the Almighty.',
  },
  {
    id: 3,
    name: 'ਤ੍ਵ ਪ੍ਰਸਾਦਿ ਸਵੱਯੇ',
    english: 'Tav Prasad Savaiye',
    time: 'Morning (Amritvela)',
    author: 'Guru Gobind Singh Ji',
    categories: ['Nitnem', 'Savaiye'],
    isCoreNitnem: true,
    description:
      'Ten divine stanzas emphasizing that genuine devotion and love for God surpass all outward rituals.',
  },
  {
    id: 4,
    name: 'ਚੌਪਈ ਸਾਹਿਬ',
    english: 'Chaupai Sahib (Benti)',
    time: 'Morning / Evening',
    author: 'Guru Gobind Singh Ji',
    categories: ['Nitnem', 'Stotras'],
    isCoreNitnem: true,
    description:
      'A prayer of protection and surrender invoking God’s divine shield from obstacles and sorrow.',
  },
  {
    id: 5,
    name: 'ਅਨੰਦੁ ਸਾਹਿਬ',
    english: 'Anand Sahib (40 Pauris)',
    time: 'Morning / Completion',
    author: 'Guru Amar Das Ji',
    categories: ['Nitnem'],
    isCoreNitnem: true,
    description:
      'The hymn of celestial bliss, inner union, and divine tranquility composed in Raag Ramkali.',
  },
  {
    id: 6,
    name: 'ਰਹਰਾਸਿ ਸਾਹਿਬ',
    english: 'Rehras Sahib',
    time: 'Evening (Sunset)',
    author: 'Multiple Gurus',
    categories: ['Nitnem'],
    isCoreNitnem: true,
    description:
      'The twilight prayer expressing gratitude at the end of the working day, recounting divine majesty.',
  },
  {
    id: 7,
    name: 'ਕੀਰਤਨ ਸੋਹਿਲਾ',
    english: 'Kirtan Sohila',
    time: 'Bedtime (Night)',
    author: 'Guru Nanak, Guru Ram Das, Guru Arjan',
    categories: ['Nitnem'],
    isCoreNitnem: true,
    description:
      'The serene night prayer sung before sleep, contemplating mortal journey and peaceful rest.',
  },
  {
    id: 8,
    name: 'ਸੁਖਮਨੀ ਸਾਹਿਬ',
    english: 'Sukhmani Sahib',
    time: 'Daily Contemplation',
    author: 'Guru Arjan Dev Ji',
    categories: ['Other'],
    isCoreNitnem: false,
    description:
      'The Jewel of Peace comprising 24 Ashtpadis; brings inner tranquility and soothes troubled minds.',
  },
  {
    id: 9,
    name: 'ਆਸਾ ਕੀ ਵਾਰ',
    english: 'Asa Ki Vaar',
    time: 'Morning Devotion',
    author: 'Guru Nanak Dev Ji',
    categories: ['Other'],
    isCoreNitnem: false,
    description:
      'A heroic spiritual ballad sung in morning assemblies to destroy spiritual ego and illusion.',
  },
  {
    id: 10,
    name: 'ਸ਼ਬਦ ਹਜ਼ਾਰੇ',
    english: 'Shabad Hazare',
    time: 'Devotional Longing',
    author: 'Guru Ram Das & Guru Arjan Dev Ji',
    categories: ['Other'],
    isCoreNitnem: false,
    description:
      'Soulful hymns expressing heartfelt longing, separation, and the ecstasy of meeting the Guru.',
  },
  {
    id: 11,
    name: 'ਬਸੰਤ ਕੀ ਵਾਰ',
    english: 'Basant Ki Vaar',
    time: 'Seasonal Praise',
    author: 'Guru Arjan Dev Ji',
    categories: ['Other'],
    isCoreNitnem: false,
    description:
      'The shortest Vaar in Guru Granth Sahib Ji celebrating spiritual blossoming and inner spring.',
  },
  {
    id: 12,
    name: 'ਸਲੋਕ ਮਹਲਾ ੯',
    english: 'Salok Mahalla 9',
    time: 'Reflective Wisdom',
    author: 'Guru Tegh Bahadur Ji',
    categories: ['Other'],
    isCoreNitnem: false,
    description:
      '57 philosophical couplets on impermanence, spiritual courage, and supreme detachment.',
  },
  {
    id: 13,
    name: 'ਦੁਖ ਭੰਜਨੀ ਸਾਹਿਬ',
    english: 'Dukh Bhanjani Sahib',
    time: 'Healing & Protection',
    author: 'Guru Arjan Dev Ji',
    categories: ['Stotras'],
    isCoreNitnem: false,
    description:
      'A soothing compilation of sacred Shabads recited to dispel afflictions and sorrows.',
  },
  {
    id: 14,
    name: 'ਆਰਤੀ',
    english: 'Aarti',
    time: 'Cosmic Adoration',
    author: 'Guru Nanak Dev Ji & Bhagats',
    categories: ['Stotras'],
    isCoreNitnem: false,
    description:
      'The universal hymn revealing the whole cosmos engaged in cosmic worship of the Creator.',
  },
  {
    id: 15,
    name: 'ਅਰਦਾਸਿ',
    english: 'Ardaas',
    time: 'Supplication',
    author: 'Sikh Panth Tradition',
    categories: ['Stotras'],
    isCoreNitnem: false,
    description:
      'The solemn petition invoking the Gurus and divine blessings for sarbat da bhalla.',
  },
  {
    id: 16,
    name: 'ਬਾਰਹ ਮਾਹਾ',
    english: 'Barah Maha',
    time: 'Twelve Months Cycle',
    author: 'Guru Arjan Dev Ji',
    categories: ['Other'],
    isCoreNitnem: false,
    description:
      'Poetic reflections through the twelve months illustrating the soul’s journey to God.',
  },
  {
    id: 17,
    name: 'ਸਿਧ ਗੋਸਟਿ',
    english: 'Sidh Gosht',
    time: 'Spiritual Discourse',
    author: 'Guru Nanak Dev Ji',
    categories: ['Other'],
    isCoreNitnem: false,
    description:
      'The profound dialogue with Yogis discussing truth, meditation, and householder spirituality.',
  },
];

const BANI_LOADERS = {
  1: () => require('./bani_1.json'),
  2: () => require('./bani_2.json'),
  3: () => require('./bani_3.json'),
  4: () => require('./bani_4.json'),
  5: () => require('./bani_5.json'),
  6: () => require('./bani_6.json'),
  7: () => require('./bani_7.json'),
  8: () => require('./bani_8.json'),
  9: () => require('./bani_9.json'),
  10: () => require('./bani_10.json'),
  11: () => require('./bani_11.json'),
  12: () => require('./bani_12.json'),
  13: () => require('./bani_13.json'),
  14: () => require('./bani_14.json'),
  15: () => require('./bani_15.json'),
  16: () => require('./bani_16.json'),
  17: () => require('./bani_17.json'),
};

export const getBundledBaniData = (baniId) => {
  const loader = BANI_LOADERS[Number(baniId)];
  return loader ? loader() : null;
};

export const getCoreNitnemBanis = () =>
  BUNDLED_BANIS_META.filter((bani) => bani.isCoreNitnem);

export default {
  BUNDLED_BANIS_META,
  getBundledBaniData,
  getCoreNitnemBanis,
};

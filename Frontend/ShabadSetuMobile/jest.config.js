const rnPreset = require('@react-native/jest-preset');

module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['./jest.setup.js'],
  testTimeout: 30000,
  maxWorkers: 2,
  transform: {
    ...rnPreset.transform,
    '^.+\\.(js|jsx)$': 'babel-jest',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|@react-native-firebase|react-native-safe-area-context|react-native-screens|react-native-svg|@op-engineering/op-sqlite|react-native-audio-pro)/)',
  ],
};

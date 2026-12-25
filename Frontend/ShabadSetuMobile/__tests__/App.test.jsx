/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

test('renders the five-tab APK-style Home page and current practice links', async () => {
  jest.useFakeTimers();
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  const textContent = renderer.root
    .findAllByType('Text')
    .map(node => node.children.join(''))
    .join('\n');
  ['Home', 'Gurbani', 'Search', 'Sundar Gutka', 'Audio'].forEach(tabLabel => {
    expect(textContent).toContain(tabLabel);
  });
  expect(textContent).toContain("Today's Hukamnama");
  expect(textContent).toContain('Nitnem');
  expect(textContent).toContain('My Library');
  expect(textContent).toContain('Sri Guru Granth Sahib Ji');
  expect(textContent).toContain('Open Gurbani Reader');
  expect(textContent).toContain('LIVE KIRTAN');
  expect(textContent).toContain('Sri Harmandir Sahib');
  expect(textContent).not.toContain('Gurbani Search');
  expect(textContent).not.toContain('Your Amritvela Journey');
  expect(textContent).not.toContain('Explore Gurbani');
  expect(textContent).not.toContain('By Raag');
  expect(textContent).not.toContain('My Routine');
  expect(textContent).not.toContain('Daily spiritual routine');
  expect(textContent).toContain('Sundar Gutka');
  expect(textContent).toContain('Audio Paath');
  expect(textContent).toContain('Waheguru Simran');
  expect(textContent).toContain('My Progress');
  expect(textContent).toContain('Sehaj Paath');

  await ReactTestRenderer.act(async () => {
    jest.runOnlyPendingTimers();
    renderer.unmount();
  });
  jest.clearAllTimers();
  jest.useRealTimers();
});

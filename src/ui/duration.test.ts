import { expect, test } from 'bun:test';
import { duration } from './duration.ts';

test.each([
  [0, '0:00'],
  [59.9, '0:59'],
  [312.4, '5:12'],
  [3600, '1:00:00'],
  [11_045, '3:04:05'],
])('%d seconds read as %s', (seconds, text) => {
  expect(duration(seconds)).toBe(text);
});

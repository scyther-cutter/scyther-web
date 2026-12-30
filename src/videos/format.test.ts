import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { duration, expiresIn, fileSize } from './format.ts';

afterEach(() => {
  setSystemTime();
});

test.each([
  ['2026-12-19T12:00:00.000Z', 'expira em 7 dias'],
  ['2026-12-13T13:00:00.000Z', 'expira em 1 dia'],
  ['2026-12-13T11:00:00.000Z', 'expira em 23 h'],
  ['2026-12-12T13:00:00.000Z', 'expira em 1 h'],
  ['2026-12-12T12:59:00.000Z', 'expira em menos de 1 h'],
  ['2026-12-12T12:00:00.000Z', 'prazo encerrado'],
  ['2026-12-10T12:00:00.000Z', 'prazo encerrado'],
])('on dec 12 at noon, a video that expires at %s reads "%s"', (at, text) => {
  setSystemTime(new Date('2026-12-12T12:00:00.000Z'));

  expect(expiresIn(at)).toBe(text);
});

test.each([
  [0, '0:00'],
  [59.9, '0:59'],
  [312.4, '5:12'],
  [3600, '1:00:00'],
  [11_045, '3:04:05'],
])('%d seconds read as %s', (seconds, text) => {
  expect(duration(seconds)).toBe(text);
});

test.each([
  [1, '1 KB'],
  [300 * 1024, '300 KB'],
  [1024 * 1024 - 1, '1 MB'],
  [52_428_800, '50 MB'],
  [1024 ** 3 - 1, '1 GB'],
  [1.5 * 1024 ** 3, '1,5 GB'],
])('%d bytes read as %s', (bytes, text) => {
  expect(fileSize(bytes)).toBe(text);
});

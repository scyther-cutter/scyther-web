import { act, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'bun:test';
import { ThemeToggle } from './theme-toggle.tsx';

const page = await Bun.file(`${import.meta.dir}/../../index.html`).text();
const beforeFirstPaint = /<script>([\s\S]+?)<\/script>/.exec(page)?.[1];

function openPage() {
  document.documentElement.className = '';
  window.eval(beforeFirstPaint ?? '');
  return render(<ThemeToggle />);
}

function systemPrefers(scheme: 'light' | 'dark') {
  window.happyDOM.settings.device.prefersColorScheme = scheme;
  window.dispatchEvent(new Event('resize'));
}

const isDark = () => document.documentElement.classList.contains('dark');

beforeEach(() => {
  systemPrefers('light');
});

test('opens in the theme of the system', () => {
  systemPrefers('dark');

  const view = openPage();

  expect(isDark()).toBe(true);
  expect(view.getByRole('button', { name: 'Usar modo claro' })).toBeDefined();
});

test('follows the system while the person has not chosen a theme', () => {
  openPage();

  act(() => {
    systemPrefers('dark');
  });

  expect(isDark()).toBe(true);
});

test('keeps the chosen theme on the next visit', async () => {
  const view = openPage();
  await userEvent.click(view.getByRole('button', { name: 'Usar modo escuro' }));
  expect(isDark()).toBe(true);
  view.unmount();

  openPage();

  expect(isDark()).toBe(true);
});

test('keeps the chosen theme when the system changes', async () => {
  systemPrefers('dark');
  const view = openPage();
  await userEvent.click(view.getByRole('button', { name: 'Usar modo claro' }));

  act(() => {
    systemPrefers('light');
    systemPrefers('dark');
  });

  expect(isDark()).toBe(false);
});

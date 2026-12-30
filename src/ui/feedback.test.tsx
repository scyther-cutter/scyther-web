import { render } from '@testing-library/react';
import { expect, test } from 'bun:test';
import { Badge } from './badge.tsx';
import { Notice } from './notice.tsx';
import { Progress } from './progress.tsx';

test('the badge shows its label', () => {
  const view = render(<Badge tone="ok">Concluído</Badge>);

  expect(view.getByText('Concluído')).toBeDefined();
});

test('the progress announces its value and what it measures', () => {
  const view = render(<Progress label="Enviando aula.mp4" value={42.6} />);

  const bar = view.getByRole('progressbar', { name: 'Enviando aula.mp4' });

  expect(bar.getAttribute('aria-valuenow')).toBe('43');
  expect(view.getByText('43%')).toBeDefined();
});

test('a good notice waits its turn to be announced', () => {
  const view = render(<Notice tone="ok">Conta criada.</Notice>);

  expect(view.getByRole('status').textContent).toBe('Conta criada.');
});

test.each(['danger', 'warn'] as const)(
  'a %s notice is announced at once',
  (tone) => {
    const view = render(
      <Notice tone={tone}>E-mail ou senha incorretos.</Notice>,
    );

    expect(view.getByRole('alert').textContent).toBe(
      'E-mail ou senha incorretos.',
    );
  },
);

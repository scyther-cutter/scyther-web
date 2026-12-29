import { render } from '@testing-library/react';
import { expect, test } from 'bun:test';
import { App } from './app.tsx';

test('shows the product name', () => {
  const view = render(<App />);

  expect(view.getByRole('heading', { name: 'Scyther' })).toBeDefined();
});

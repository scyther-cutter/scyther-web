import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import { Field, PasswordField } from './field.tsx';

test('is described by its hint', () => {
  const view = render(<Field label="Nome" hint="De 1 a 100 caracteres." />);

  const input = view.getByRole('textbox', { name: 'Nome' });

  expect(input.getAttribute('aria-invalid')).toBe('false');
  expect(describedBy(input)).toBe('De 1 a 100 caracteres.');
});

test('is described by the error in place of the hint', () => {
  const view = render(
    <Field
      label="E-mail"
      hint="Avisamos por aqui."
      error="Informe um e-mail válido."
    />,
  );

  const input = view.getByRole('textbox', { name: 'E-mail' });

  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(describedBy(input)).toBe('Informe um e-mail válido.');
  expect(view.queryByText('Avisamos por aqui.')).toBeNull();
});

test('shows and hides the password by the keyboard', async () => {
  const view = render(<PasswordField label="Senha" />);
  const input = view.getByLabelText('Senha');
  expect(input.getAttribute('type')).toBe('password');

  await userEvent.tab();
  await userEvent.keyboard('segredo');
  await userEvent.tab();
  await userEvent.keyboard('{Enter}');

  expect(input.getAttribute('type')).toBe('text');
  expect((input as HTMLInputElement).value).toBe('segredo');

  await userEvent.click(view.getByRole('button', { name: 'Ocultar senha' }));
  expect(input.getAttribute('type')).toBe('password');
});

function describedBy(input: HTMLElement) {
  const id = input.getAttribute('aria-describedby') ?? '';
  return document.getElementById(id)?.textContent;
}

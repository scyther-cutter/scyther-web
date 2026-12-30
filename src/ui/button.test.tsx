import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, mock, test } from 'bun:test';
import { Button } from './button.tsx';

test('is triggered by the keyboard', async () => {
  const onClick = mock();
  render(<Button onClick={onClick}>Entrar</Button>);

  await userEvent.tab();
  await userEvent.keyboard('{Enter}');

  expect(onClick).toHaveBeenCalledTimes(1);
});

test('does not submit a form unless asked to', async () => {
  const onSubmit = mock((event: React.FormEvent) => {
    event.preventDefault();
  });
  const view = render(
    <form onSubmit={onSubmit}>
      <Button>Cancelar</Button>
      <Button type="submit">Enviar</Button>
    </form>,
  );

  await userEvent.click(view.getByRole('button', { name: 'Cancelar' }));
  expect(onSubmit).not.toHaveBeenCalled();

  await userEvent.click(view.getByRole('button', { name: 'Enviar' }));
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

test('ignores clicks while busy', async () => {
  const onClick = mock();
  const view = render(
    <Button busy onClick={onClick}>
      Entrando
    </Button>,
  );

  await userEvent.click(view.getByRole('button', { name: 'Entrando' }));

  expect(onClick).not.toHaveBeenCalled();
});

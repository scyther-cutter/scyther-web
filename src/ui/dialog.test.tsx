import { fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, mock, test } from 'bun:test';
import { Dialog } from './dialog.tsx';

function openDialog() {
  const onClose = mock();
  const view = render(
    <Dialog title="Excluir vídeo" onClose={onClose}>
      <p>Não dá para desfazer.</p>
    </Dialog>,
  );
  return {
    view,
    onClose,
    dialog: view.getByRole('dialog', { name: 'Excluir vídeo' }),
  };
}

test('opens as modal with its title as the name', () => {
  const { dialog } = openDialog();

  expect((dialog as HTMLDialogElement).open).toBe(true);
});

test('closes by the close button', async () => {
  const { view, onClose } = openDialog();

  await userEvent.click(view.getByRole('button', { name: 'Fechar' }));

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('closes when the browser closes it, as with Escape', () => {
  const { dialog, onClose } = openDialog();

  (dialog as HTMLDialogElement).close();

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('closes by a click on the backdrop, not on the content', async () => {
  const { view, dialog, onClose } = openDialog();

  await userEvent.click(view.getByText('Não dá para desfazer.'));
  expect(onClose).not.toHaveBeenCalled();

  await userEvent.click(dialog);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('stays open when a drag that began on the content ends on the backdrop', () => {
  const { view, dialog, onClose } = openDialog();

  fireEvent.mouseDown(view.getByText('Não dá para desfazer.'));
  fireEvent.mouseUp(dialog);
  fireEvent.click(dialog);

  expect(onClose).not.toHaveBeenCalled();
});

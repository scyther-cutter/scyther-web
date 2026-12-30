import {
  fireEvent,
  waitFor,
  within,
  type RenderResult,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'bun:test';
import {
  apiError,
  firstPage,
  pageOfVideos,
  signedIn,
  startFakeApi,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';
import { fakeEnvironment } from '../../test/uploads.ts';
import {
  completed,
  failed,
  processing,
  sizeMismatch,
} from '../../test/videos.ts';
import type { Video } from './video.ts';

type Routes = Parameters<typeof startFakeApi>[0];

const downloadRoute = 'GET /videos/v1/download';
const signedZip = {
  status: 302,
  headers: { location: 'https://s3.exemplo.com/frames.zip' },
};

const reprocessRoute = 'POST /videos/v1/reprocess';

const requeued = (body: unknown) => ({
  status: 202,
  body: { ...failed, ...(body as object), status: 'QUEUED', error: undefined },
});

async function openWith(video: Video, routes: Routes = {}) {
  const api = await startFakeApi({
    'GET /me': signedIn,
    [firstPage]: pageOfVideos([video]),
    'GET /videos/v1': { status: 200, body: video },
    ...routes,
  });
  const { events, environment } = fakeEnvironment();
  const { view, href } = openApp('/', environment);
  await view.findByRole('heading', { name: 'cachoeira.mp4' });
  return { api, view, href, events };
}

async function openReprocess(view: RenderResult) {
  await userEvent.click(view.getByRole('button', { name: 'Reprocessar' }));
  return within(await view.findByRole('dialog', { name: 'Reprocessar vídeo' }));
}

const deleteRoute = 'DELETE /videos/v1';

async function askToDelete(
  view: RenderResult,
  place: Pick<RenderResult, 'getByRole'> = view,
) {
  await userEvent.click(place.getByRole('button', { name: 'Excluir' }));
  return within(await view.findByRole('dialog', { name: 'Excluir vídeo' }));
}

async function openDetails(view: RenderResult) {
  await userEvent.click(
    view.getByRole('link', { name: 'Ver detalhes de cachoeira.mp4' }),
  );
  const details = within(
    await view.findByRole('dialog', { name: 'cachoeira.mp4' }),
  );
  await details.findByText('Extração');
  return details;
}

const startedDownloads = () =>
  [...document.querySelectorAll('iframe')].map((frame) =>
    frame.getAttribute('src'),
  );

test('downloading hands the link over to the browser', async () => {
  const { api, view } = await openWith(completed, {
    [downloadRoute]: signedZip,
  });
  const link = await view.findByRole('link', { name: 'Baixar' });
  expect(link.getAttribute('href')).toBe('/api/videos/v1/download');

  await userEvent.click(link);

  await waitFor(() => {
    expect(startedDownloads()).toEqual(['/api/videos/v1/download']);
  });
  expect(api.sent(downloadRoute).length).toBeGreaterThan(0);
  expect(view.queryByRole('dialog')).toBeNull();
});

test('a refused download explains why and updates the video', async () => {
  const { api, view } = await openWith(completed, {
    [downloadRoute]: apiError(
      410,
      'EXPIRED',
      'Este vídeo expirou. Envie-o de novo.',
    ),
  });
  const link = await view.findByRole('link', { name: 'Baixar' });
  api.change({
    [firstPage]: pageOfVideos([{ ...completed, status: 'EXPIRED' }]),
  });

  await userEvent.click(link);

  const dialog = await view.findByRole('dialog', {
    name: 'Não deu para baixar',
  });
  expect(
    within(dialog).getByText('Este vídeo expirou. Envie-o de novo.'),
  ).toBeDefined();
  expect(startedDownloads()).toEqual([]);
  await view.findByText('Expirado', { selector: 'span' });
  expect(view.queryByRole('link', { name: 'Baixar' })).toBeNull();

  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Entendi' }),
  );
  expect(view.queryByRole('dialog')).toBeNull();
});

test('the download leaves when the deadline passes, before the API marks it', async () => {
  const expiresAt = new Date(Date.now() + 600).toISOString();
  const { api, view } = await openWith({ ...completed, expiresAt });
  await view.findByRole('link', { name: 'Baixar' });
  const requests = api.routes().length;

  await waitFor(() => {
    expect(view.queryByRole('link', { name: 'Baixar' })).toBeNull();
  });

  expect(view.getByText(/prazo encerrado/)).toBeDefined();
  expect(view.getByText('Concluído', { selector: 'span' })).toBeDefined();
  expect(api.routes()).toHaveLength(requests);
});

test('reprocessing starts from the current options and queues the video', async () => {
  const { api, view } = await openWith(completed, {
    [reprocessRoute]: requeued,
  });

  const dialog = await openReprocess(view);
  expect(
    within(dialog.getByRole('group', { name: 'Frames por segundo' })).getByRole(
      'status',
    ).textContent,
  ).toBe('0,5');
  expect(
    dialog.getByRole('button', { name: 'JPEG' }).getAttribute('aria-pressed'),
  ).toBe('true');
  expect(dialog.getByText(/resultado anterior será descartado/)).toBeDefined();

  await userEvent.click(dialog.getByRole('button', { name: 'Aumentar' }));
  await userEvent.click(dialog.getByRole('button', { name: 'PNG' }));
  api.change({ [firstPage]: pageOfVideos([requeued({}).body]) });
  await userEvent.click(dialog.getByRole('button', { name: 'Reprocessar' }));

  await view.findByText('Na fila', { selector: 'span' });
  expect(view.queryByRole('dialog')).toBeNull();
  expect(api.sent(reprocessRoute).map(({ body }) => body)).toEqual([
    { fps: 0.6, frameFormat: 'PNG' },
  ]);
  expect(view.queryByRole('button', { name: 'Reprocessar' })).toBeNull();
});

test('a video refused for its size cannot be reprocessed', async () => {
  const { view } = await openWith(sizeMismatch);

  await view.findByText('O arquivo recebido não tem o tamanho informado.');

  expect(view.queryByRole('button', { name: 'Reprocessar' })).toBeNull();
});

test.each([
  [409, 'NOT_REPROCESSABLE', 'Só é possível reprocessar um vídeo concluído.'],
  [410, 'EXPIRED', 'Este vídeo expirou. Envie-o de novo.'],
])(
  'a reprocessing refused with %i explains why, even when the filter drops the video',
  async (status, code, message) => {
    const failedPage = 'GET /videos?limit=20&status=FAILED';
    const { api, view } = await openWith(failed, {
      [failedPage]: pageOfVideos([failed]),
      [reprocessRoute]: apiError(status, code, message),
    });
    await userEvent.selectOptions(view.getByRole('combobox'), 'Falhou');
    await waitFor(() => {
      expect(api.sent(failedPage)).toHaveLength(1);
    });
    await view.findByRole('heading', { name: 'cachoeira.mp4' });
    api.change({ [failedPage]: pageOfVideos([]) });

    const dialog = await openReprocess(view);
    await userEvent.click(dialog.getByRole('button', { name: 'Reprocessar' }));

    const refusal = await view.findByRole('dialog', {
      name: 'Não deu para reprocessar',
    });
    expect(within(refusal).getByText(message)).toBeDefined();
    expect(view.getAllByRole('dialog')).toHaveLength(1);
    expect(view.queryByRole('heading', { name: 'cachoeira.mp4' })).toBeNull();
  },
);

test('a reprocessing that does not reach the API can be repeated', async () => {
  const { api, view } = await openWith(failed, {
    [reprocessRoute]: { status: 502 },
  });
  const dialog = await openReprocess(view);
  await userEvent.click(dialog.getByRole('button', { name: 'Aumentar' }));
  await userEvent.click(dialog.getByRole('button', { name: 'Reprocessar' }));
  expect((await dialog.findByRole('alert')).textContent).toBe(
    'Não foi possível falar com o servidor. Tente de novo.',
  );

  api.change({ [reprocessRoute]: requeued });
  await userEvent.click(dialog.getByRole('button', { name: 'Reprocessar' }));

  await waitFor(() => {
    expect(view.queryByRole('dialog')).toBeNull();
  });
  expect(api.sent(reprocessRoute).at(-1)?.body).toEqual({
    fps: 0.6,
    frameFormat: 'JPEG',
  });
});

test('deleting asks first and then takes the video off the list', async () => {
  const { api, view } = await openWith(completed, {
    [deleteRoute]: { status: 204 },
  });

  const dialog = await askToDelete(view);
  expect(dialog.getByText(/cachoeira\.mp4/)).toBeDefined();
  expect(api.sent(deleteRoute)).toHaveLength(0);
  api.change({ [firstPage]: pageOfVideos([]) });
  await userEvent.click(dialog.getByRole('button', { name: 'Excluir' }));

  await view.findByText('Nada para cortar ainda');
  expect(view.queryByRole('dialog')).toBeNull();
  expect(api.sent(deleteRoute)).toHaveLength(1);
});

test('changing your mind about deleting keeps the video', async () => {
  const { api, view } = await openWith(completed);

  const dialog = await askToDelete(view);
  await userEvent.click(dialog.getByRole('button', { name: 'Voltar' }));

  expect(view.queryByRole('dialog')).toBeNull();
  expect(view.getByRole('heading', { name: 'cachoeira.mp4' })).toBeDefined();
  expect(api.sent(deleteRoute)).toHaveLength(0);
});

test('a video already deleted elsewhere just leaves the list', async () => {
  const { api, view } = await openWith(completed, {
    [deleteRoute]: apiError(404, 'VIDEO_NOT_FOUND', 'Vídeo não encontrado.'),
  });

  const dialog = await askToDelete(view);
  api.change({ [firstPage]: pageOfVideos([]) });
  await userEvent.click(dialog.getByRole('button', { name: 'Excluir' }));

  await view.findByText('Nada para cortar ainda');
  expect(view.queryByRole('dialog')).toBeNull();
});

test('a refused deletion explains why and updates the video', async () => {
  const message = 'O vídeo está na fila ou em processamento.';
  const { api, view } = await openWith(completed, {
    [deleteRoute]: apiError(409, 'VIDEO_ACTIVE', message),
  });

  const dialog = await askToDelete(view);
  api.change({ [firstPage]: pageOfVideos([processing]) });
  await userEvent.click(dialog.getByRole('button', { name: 'Excluir' }));

  const refusal = await view.findByRole('dialog', {
    name: 'Não deu para excluir',
  });
  expect(within(refusal).getByText(message)).toBeDefined();
  expect(view.getByText('Processando', { selector: 'span' })).toBeDefined();
  expect(view.queryByRole('button', { name: 'Excluir' })).toBeNull();
});

test('a deletion that does not reach the API can be repeated', async () => {
  const { api, view } = await openWith(completed, {
    [deleteRoute]: { status: 502 },
  });
  const dialog = await askToDelete(view);
  await userEvent.click(dialog.getByRole('button', { name: 'Excluir' }));
  await dialog.findByRole('alert');

  api.change({
    [deleteRoute]: { status: 204 },
    [firstPage]: pageOfVideos([]),
  });
  await userEvent.click(dialog.getByRole('button', { name: 'Excluir' }));

  await view.findByText('Nada para cortar ainda');
});

test.each<[string, Video, string[]]>([
  ['interrupted', { ...processing, status: 'PENDING_UPLOAD' }, ['Excluir']],
  ['queued', { ...processing, status: 'QUEUED' }, []],
  ['processing', processing, []],
  ['completed', completed, ['Baixar', 'Reprocessar', 'Excluir']],
  ['failed', failed, ['Reprocessar', 'Excluir']],
  ['failed for its size', sizeMismatch, ['Excluir']],
  ['expired', { ...completed, status: 'EXPIRED' }, ['Excluir']],
  ['abandoned', { ...processing, status: 'ABANDONED' }, ['Excluir']],
])('a video %s offers only what it allows', async (_, video, expected) => {
  const { view } = await openWith(video);
  const row = within(view.getByRole('listitem'));

  const offered = ['Baixar', 'Reprocessar', 'Excluir'].filter(
    (name) =>
      row.queryByRole('link', { name }) ?? row.queryByRole('button', { name }),
  );

  expect(offered).toEqual(expected);
});

test('deleting from the details closes them', async () => {
  const { api, view, href } = await openWith(completed, {
    [deleteRoute]: { status: 204 },
  });
  const details = await openDetails(view);
  await details.findByRole('link', { name: 'Baixar' });

  const dialog = await askToDelete(view, details);
  api.change({ [firstPage]: pageOfVideos([]) });
  await userEvent.click(dialog.getByRole('button', { name: 'Excluir' }));

  await waitFor(() => {
    expect(href()).toBe('/');
  });
  await view.findByText('Nada para cortar ainda');
  expect(view.queryByRole('dialog')).toBeNull();
});

test('the details show the video back in the queue after reprocessing', async () => {
  const { api, view } = await openWith(failed, {
    [reprocessRoute]: requeued,
  });
  const details = await openDetails(view);
  await userEvent.click(
    await details.findByRole('button', { name: 'Reprocessar' }),
  );
  const dialog = within(
    await view.findByRole('dialog', { name: 'Reprocessar vídeo' }),
  );
  api.change({
    [firstPage]: pageOfVideos([requeued({}).body]),
    'GET /videos/v1': { status: 200, body: requeued({}).body },
  });
  await userEvent.click(dialog.getByRole('button', { name: 'Reprocessar' }));

  await details.findByText('Começa assim que chegar a vez');
  expect(view.getAllByRole('dialog')).toHaveLength(1);
  expect(details.queryByRole('button', { name: 'Excluir' })).toBeNull();
});

test.each([
  ['Reprocessar', 'Reprocessar vídeo', reprocessRoute],
  ['Excluir', 'Excluir vídeo', deleteRoute],
])(
  '%s cannot be left behind while the API has not answered',
  async (action, title, route) => {
    const answer = Promise.withResolvers<void>();
    const { api, view } = await openWith(completed, {
      [route]: {
        ...apiError(409, 'REFUSED', 'Não é possível agora.'),
        after: answer.promise,
      },
    });
    await userEvent.click(view.getByRole('button', { name: action }));
    const dialog = await view.findByRole('dialog', { name: title });
    await userEvent.click(within(dialog).getByRole('button', { name: action }));
    await waitFor(() => {
      expect(api.sent(route)).toHaveLength(1);
    });

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Voltar' }),
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Fechar' }),
    );
    fireEvent.mouseDown(dialog);
    const escaped = fireEvent(
      dialog,
      new Event('cancel', { cancelable: true }),
    );

    expect(escaped).toBe(false);
    expect(view.getByRole('dialog', { name: title })).toBeDefined();
    answer.resolve();
    await view.findByText('Não é possível agora.');
  },
);

test('details of a video already deleted elsewhere close after deleting', async () => {
  const gone = apiError(404, 'VIDEO_NOT_FOUND', 'Vídeo não encontrado.');
  const { api, view, href } = await openWith(completed, {
    [deleteRoute]: gone,
  });
  const dialog = await askToDelete(view, await openDetails(view));
  api.change({ [firstPage]: pageOfVideos([]), 'GET /videos/v1': gone });

  await userEvent.click(dialog.getByRole('button', { name: 'Excluir' }));

  await waitFor(() => {
    expect(href()).toBe('/');
  });
  expect(view.queryByRole('dialog')).toBeNull();
});

test('a list asked before the deletion does not bring the video back', async () => {
  const { api, view, events } = await openWith(completed, {
    [deleteRoute]: { status: 204 },
  });
  const oldList = Promise.withResolvers<void>();
  api.change({
    [firstPage]: { ...pageOfVideos([completed]), after: oldList.promise },
  });
  const asked = api.sent(firstPage).length;
  events.current().ready();
  await waitFor(() => {
    expect(api.sent(firstPage)).toHaveLength(asked + 1);
  });
  api.change({
    [firstPage]: {
      ...pageOfVideos([]),
      after: new Promise(() => undefined),
    },
  });

  const dialog = await askToDelete(view);
  await userEvent.click(dialog.getByRole('button', { name: 'Excluir' }));
  await view.findByText('Nada para cortar ainda');
  oldList.resolve();
  await Bun.sleep(50);

  expect(view.queryByRole('heading', { name: 'cachoeira.mp4' })).toBeNull();
});

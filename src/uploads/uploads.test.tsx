import {
  act,
  fireEvent,
  waitFor,
  within,
  type RenderResult,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, mock, test } from 'bun:test';
import {
  apiError,
  firstPage,
  loggedIn,
  pageOfVideos,
  signedIn,
  signedOut,
} from '../../test/fake-api.ts';
import { openApp } from '../../test/open-app.tsx';
import {
  createdVideo,
  fakeEnvironment,
  queued,
  renewedParts,
  startUploadApi,
  videoFile,
} from '../../test/uploads.ts';
import { api as client } from '../api/client.ts';

async function dropFiles(view: RenderResult, files: File[]) {
  fireEvent.drop(await view.findByRole('region', { name: 'Enviar vídeos' }), {
    dataTransfer: { files },
  });
}

const drop = async (
  view: RenderResult,
  transport: { running: () => string[] },
  names: string[],
) => {
  await dropFiles(
    view,
    names.map((name) => videoFile(name)),
  );
  await waitFor(() => {
    expect(transport.running()).not.toEqual([]);
  });
};

const percentOf = (view: RenderResult, filename: string) =>
  view
    .getByRole('progressbar', { name: `Enviando ${filename}` })
    .getAttribute('aria-valuenow');

const rowOf = async (view: RenderResult, filename: string) => {
  const heading = await view.findByRole('heading', { name: filename });
  return within(heading.closest('li')!);
};

test('sends a dropped video part by part and puts it in the queue', async () => {
  const api = await startUploadApi({
    'POST /videos/aula-mp4/complete': queued('aula.mp4'),
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);

  await dropFiles(view, [videoFile('aula.mp4', '1234567890')]);

  await waitFor(() => {
    expect(transport.running()).toEqual([
      'aula.mp4/1',
      'aula.mp4/2',
      'aula.mp4/3',
    ]);
  });
  expect(api.sent('POST /videos')[0]?.body).toEqual({
    filename: 'aula.mp4',
    sizeBytes: 10,
    contentType: 'video/mp4',
    fps: 1,
    frameFormat: 'JPEG',
  });
  const row = await rowOf(view, 'aula.mp4');
  expect(row.getByText('Enviando')).toBeDefined();
  expect(row.queryByText('Envio interrompido')).toBeNull();

  expect(transport.put('aula.mp4/3').size).toBe(2);
  transport.put('aula.mp4/2').finish('"two"');
  transport.put('aula.mp4/1').finish('"one"');
  api.change({
    [firstPage]: pageOfVideos([queued('aula.mp4').body]),
  });
  transport.put('aula.mp4/3').finish('"three"');

  await view.findByText('Começa assim que chegar a vez');
  expect(view.queryByText('Enviando')).toBeNull();
  expect(api.sent('POST /videos/aula-mp4/complete')[0]?.body).toEqual({
    parts: [
      { partNumber: 1, etag: '"one"' },
      { partNumber: 2, etag: '"two"' },
      { partNumber: 3, etag: '"three"' },
    ],
  });
});

test('refuses what is empty, too big or not a video, and says why', async () => {
  const api = await startUploadApi();
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  const big = videoFile('longo.mp4');
  Object.defineProperty(big, 'size', { value: 2 * 1024 ** 3 + 1 });

  await dropFiles(view, [
    new File([], 'vazio.mp4', { type: 'video/mp4' }),
    big,
    new File(['texto'], 'notas.txt', { type: 'text/plain' }),
    new File(['dados'], 'sem-tipo'),
    new File(['12345678'], 'palestra.MKV'),
  ]);

  const refused = await view.findByRole('alert');
  expect(
    within(refused)
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual([
    'vazio.mp4 está vazio.',
    'longo.mp4 passa do limite de 2 GB.',
    'notas.txt não é um vídeo.',
    'sem-tipo não é um vídeo.',
  ]);
  await waitFor(() => {
    expect(transport.running()).toEqual(['palestra.MKV/1', 'palestra.MKV/2']);
  });
  expect(api.sent('POST /videos').map(({ body }) => body)).toEqual([
    {
      filename: 'palestra.MKV',
      sizeBytes: 8,
      contentType: 'video/x-matroska',
      fps: 1,
      frameFormat: 'JPEG',
    },
  ]);

  await dropFiles(view, [videoFile('aula.mp4')]);
  await waitFor(() => {
    expect(transport.running()).toContain('aula.mp4/1');
  });
  expect(view.queryByRole('alert')).toBeNull();
});

test('a file of exactly 2 GB is accepted', async () => {
  const api = await startUploadApi({ 'POST /videos': { status: 502 } });
  const { environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  const limit = videoFile('longo.mp4');
  Object.defineProperty(limit, 'size', { value: 2 * 1024 ** 3 });
  await dropFiles(view, [limit]);

  await rowOf(view, 'longo.mp4');
  await waitFor(() => {
    expect(api.sent('POST /videos')).toHaveLength(1);
  });
  expect(view.queryByRole('alert')).toBeNull();
});

test('sends with the chosen frames per second and format', async () => {
  const api = await startUploadApi();
  const { environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  const user = userEvent.setup();

  await user.click(await view.findByRole('button', { name: 'Diminuir' }));
  await user.click(view.getByRole('button', { name: 'Diminuir' }));
  expect(view.getByText('0,8')).toBeDefined();
  expect(view.getByText('1 frame a cada 1,3 s')).toBeDefined();
  await user.click(view.getByRole('button', { name: 'PNG' }));
  await user.upload(
    view.getByLabelText('Arquivos de vídeo'),
    videoFile('aula.mp4'),
  );

  await waitFor(() => {
    expect(api.sent('POST /videos')[0]?.body).toMatchObject({
      fps: 0.8,
      frameFormat: 'PNG',
    });
  });
});

test('the frames per second stay between 0.1 and 5', async () => {
  await startUploadApi();
  const { view } = openApp('/');
  const more = await view.findByRole('button', { name: 'Aumentar' });
  const less = view.getByRole('button', { name: 'Diminuir' });

  for (let clicks = 0; clicks < 8; clicks++) fireEvent.click(more);
  expect(view.getByText('300 frames por minuto de vídeo')).toBeDefined();
  expect((more as HTMLButtonElement).disabled).toBe(true);

  for (let clicks = 0; clicks < 17; clicks++) fireEvent.click(less);
  expect(view.getByText('1 frame a cada 10 s')).toBeDefined();
  expect((less as HTMLButtonElement).disabled).toBe(true);
});

test('lists every accepted video at once and sends two at a time', async () => {
  const creation = Promise.withResolvers<void>();
  await startUploadApi({
    'POST /videos': (body) => ({
      ...createdVideo(body),
      after: creation.promise,
    }),
    'POST /videos/a-mp4/complete': queued('a.mp4'),
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);

  await dropFiles(view, [
    videoFile('a.mp4', '1'.repeat(16)),
    videoFile('b.mp4', '1'.repeat(16)),
    videoFile('c.mp4', '1'.repeat(16)),
  ]);

  const names = () =>
    view.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
  expect(names()).toEqual(['c.mp4', 'b.mp4', 'a.mp4']);
  expect(view.getAllByText('Aguardando envio')).toHaveLength(3);

  creation.resolve();
  await waitFor(() => {
    expect(transport.running()).toEqual([
      'a.mp4/1',
      'a.mp4/2',
      'a.mp4/3',
      'b.mp4/1',
      'b.mp4/2',
      'b.mp4/3',
    ]);
  });
  expect(names()).toEqual(['c.mp4', 'b.mp4', 'a.mp4']);
  expect(
    (await rowOf(view, 'c.mp4')).getByText('Aguardando envio'),
  ).toBeDefined();

  transport.put('a.mp4/2').finish();
  await waitFor(() => {
    expect(transport.running()).toContain('a.mp4/4');
  });
  for (const part of [1, 3, 4]) transport.put(`a.mp4/${part}`).finish();

  await waitFor(() => {
    expect(transport.running()).toContain('c.mp4/1');
  });
  expect((await rowOf(view, 'c.mp4')).getByText('Enviando')).toBeDefined();
});

test('the bar moves within a part, and the preview is the thumbnail', async () => {
  await startUploadApi();
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);

  await drop(view, transport, ['aula.mp4']);
  expect(percentOf(view, 'aula.mp4')).toBe('0');

  transport.put('aula.mp4/1').progress(1);
  expect(percentOf(view, 'aula.mp4')).toBe('12');
  transport.put('aula.mp4/2').progress(3);
  expect(percentOf(view, 'aula.mp4')).toBe('50');

  const link = await view.findByRole('link', {
    name: 'Ver detalhes de aula.mp4',
  });
  await waitFor(() => {
    expect(link.querySelector('img')?.getAttribute('src')).toBe(
      `data:image/jpeg;base64,${btoa('aula.mp4')}`,
    );
  });
});

test('the preview stays while the video waits in the queue', async () => {
  await startUploadApi({
    'POST /videos/aula-mp4/complete': queued('aula.mp4'),
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  transport.put('aula.mp4/1').finish();
  transport.put('aula.mp4/2').finish();

  await view.findByText('Começa assim que chegar a vez');

  const link = view.getByRole('link', { name: 'Ver detalhes de aula.mp4' });
  expect(link.querySelector('img')).not.toBeNull();
});

test('an upload in progress is not listed as interrupted', async () => {
  const pending = createdVideo({ filename: 'velho.mp4', sizeBytes: 8 }).body;
  await startUploadApi({
    'GET /videos?limit=20&status=PENDING_UPLOAD': pageOfVideos([
      createdVideo({ filename: 'aula.mp4', sizeBytes: 8 }).body.video,
      pending.video,
    ]),
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  const filter = await view.findByRole('combobox', { name: 'Mostrar' });

  await userEvent.selectOptions(filter, 'Envio interrompido');

  await rowOf(view, 'velho.mp4');
  expect(view.queryByRole('heading', { name: 'aula.mp4' })).toBeNull();

  await dropFiles(view, [videoFile('outro.mp4')]);
  await rowOf(view, 'outro.mp4');
  expect(view.getByRole('heading', { name: 'aula.mp4' })).toBeDefined();
});

test('a part that fails is tried three more times, waiting longer each time', async () => {
  await startUploadApi();
  const { transport, time, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  transport.put('aula.mp4/2').finish();

  const waits: number[] = [];
  for (const status of [0, 500, 503]) {
    transport.put('aula.mp4/1').fail(status);
    await waitFor(() => {
      expect(time.sleeping()).toHaveLength(1);
    });
    expect(transport.running()).toEqual([]);
    const [wait] = time.sleeping();
    waits.push(wait!);
    await time.advance(wait!);
    await waitFor(() => {
      expect(transport.running()).toEqual(['aula.mp4/1']);
    });
  }
  expect(waits).toEqual([...waits].sort((one, other) => one - other));
  expect(new Set(waits).size).toBe(3);
  expect(view.queryByText('Falha no envio')).toBeNull();

  transport.put('aula.mp4/1').fail();

  const row = await rowOf(view, 'aula.mp4');
  await row.findByText('Falha no envio');
  expect(transport.running()).toEqual([]);
});

async function exhaust(
  { transport, time }: ReturnType<typeof fakeEnvironment>,
  path: string,
) {
  for (let failures = 0; failures < 4; failures++) {
    await waitFor(() => {
      expect(transport.running()).toContain(path);
    });
    transport.put(path).fail();
    if (failures === 3) return;
    await waitFor(() => {
      expect(time.sleeping()).toHaveLength(1);
    });
    await time.advance(60_000);
  }
}

test('trying again sends only the parts that are missing', async () => {
  const api = await startUploadApi({
    'POST /videos/aula-mp4/complete': queued('aula.mp4'),
  });
  const fake = fakeEnvironment();
  const { view } = openApp('/', fake.environment);
  await drop(view, fake.transport, ['aula.mp4']);
  fake.transport.put('aula.mp4/2').finish();
  await exhaust(fake, 'aula.mp4/1');
  const before = fake.transport.all().length;

  await userEvent.click(
    await view.findByRole('button', { name: 'Tentar de novo' }),
  );

  await waitFor(() => {
    expect(fake.transport.running()).toEqual(['aula.mp4/1']);
  });
  expect(fake.transport.all().slice(before)).toEqual(['aula.mp4/1']);
  fake.transport.put('aula.mp4/1').finish();
  await view.findByText('Na fila', { selector: 'span' });
  expect(api.sent('POST /videos')).toHaveLength(1);
});

test('a failed upload gives its turn to the next one', async () => {
  await startUploadApi();
  const fake = fakeEnvironment();
  const { view } = openApp('/', fake.environment);
  await drop(view, fake.transport, ['a.mp4', 'b.mp4', 'c.mp4']);
  await waitFor(() => {
    expect(fake.transport.running()).toHaveLength(4);
  });

  await exhaust(fake, 'a.mp4/1');

  await waitFor(() => {
    expect(fake.transport.running()).toEqual([
      'b.mp4/1',
      'b.mp4/2',
      'c.mp4/1',
      'c.mp4/2',
    ]);
  });
});

test('an API that refuses the video leaves nothing to try again', async () => {
  await startUploadApi({
    'POST /videos': apiError(413, 'TOO_LARGE', 'O vídeo ultrapassa o limite.'),
  });
  const { environment } = fakeEnvironment();
  const { view } = openApp('/', environment);

  await dropFiles(view, [videoFile('aula.mp4')]);

  await view.findByText('O vídeo ultrapassa o limite.');
  expect(view.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  expect(
    view.queryByRole('link', { name: 'Ver detalhes de aula.mp4' }),
  ).toBeNull();
});

test('a video that could not be created is created when trying again', async () => {
  const api = await startUploadApi({ 'POST /videos': { status: 502 } });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await dropFiles(view, [videoFile('aula.mp4')]);
  const again = await view.findByRole('button', { name: 'Tentar de novo' });

  api.change({ 'POST /videos': createdVideo });
  await userEvent.click(again);

  await waitFor(() => {
    expect(transport.running()).toEqual(['aula.mp4/1', 'aula.mp4/2']);
  });
});

test.each([
  ['the API says the upload is over', 'complete'],
  ['the storage no longer knows the upload', 'storage'],
])('when %s, the file has to be sent again', async (_, where) => {
  await startUploadApi({
    'POST /videos/aula-mp4/complete': apiError(
      409,
      'UPLOAD_EXPIRED',
      'O prazo deste upload acabou. Envie o vídeo de novo.',
    ),
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);

  transport.put('aula.mp4/1').finish();
  if (where === 'storage') transport.put('aula.mp4/2').fail(404);
  else transport.put('aula.mp4/2').finish();

  const row = await rowOf(view, 'aula.mp4');
  await row.findByText('Falha no envio');
  expect(row.getByText(/o vídeo de novo/)).toBeDefined();
  expect(row.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  expect(row.getByRole('button', { name: 'Cancelar' })).toBeDefined();
});

test('a confirmation that fails is repeated by itself', async () => {
  const api = await startUploadApi({
    'POST /videos/aula-mp4/complete': { status: 502 },
  });
  const { transport, time, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  transport.put('aula.mp4/1').finish();
  transport.put('aula.mp4/2').finish();
  await waitFor(() => {
    expect(time.sleeping()).toHaveLength(1);
  });

  api.change({ 'POST /videos/aula-mp4/complete': queued('aula.mp4') });
  await time.advance(60_000);

  await view.findByText('Começa assim que chegar a vez');
});

test('a file of another size than declared shows as failed', async () => {
  const api = await startUploadApi();
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  const message = 'O arquivo enviado não tem o tamanho informado.';
  api.change({
    'POST /videos/aula-mp4/complete': apiError(422, 'SIZE_MISMATCH', message),
    [firstPage]: pageOfVideos([
      {
        ...queued('aula.mp4').body,
        status: 'FAILED',
        error: { code: 'SIZE_MISMATCH', message },
      },
    ]),
  });

  transport.put('aula.mp4/1').finish();
  transport.put('aula.mp4/2').finish();

  await view.findByText(message);
  const row = await rowOf(view, 'aula.mp4');
  expect(row.getByText('Falhou')).toBeDefined();
});

test('without a network it pauses, and goes on without spending attempts', async () => {
  await startUploadApi({
    'POST /videos/aula-mp4/complete': queued('aula.mp4'),
  });
  const { transport, time, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  transport.put('aula.mp4/2').finish();

  for (let drops = 0; drops < 6; drops++) {
    transport.put('aula.mp4/1').progress(2);
    if (drops % 2) {
      transport.put('aula.mp4/1').fail();
      await waitFor(() => {
        expect(time.sleeping()).not.toEqual([]);
      });
    }
    fireEvent(window, new Event('offline'));
    const row = await rowOf(view, 'aula.mp4');
    expect(row.getByText('Pausado até a conexão voltar')).toBeDefined();
    expect(transport.running()).toEqual([]);

    fireEvent(window, new Event('online'));
    await waitFor(() => {
      expect(transport.running()).toEqual(['aula.mp4/1']);
    });
    expect(row.getByText('Enviando')).toBeDefined();
  }

  transport.put('aula.mp4/1').finish();
  await view.findByText('Começa assim que chegar a vez');
});

const minutes = (count: number) => count * 60_000;

test('urls about to expire are renewed once, only for the missing parts', async () => {
  const api = await startUploadApi({
    'POST /videos/aula-mp4/parts': renewedParts('aula.mp4'),
    'POST /videos/aula-mp4/complete': queued('aula.mp4'),
  });
  const { transport, time, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await dropFiles(view, [videoFile('aula.mp4', '1'.repeat(24))]);
  await waitFor(() => {
    expect(transport.running()).toHaveLength(3);
  });

  await time.advance(minutes(13));
  transport.put('aula.mp4/1').finish();
  await waitFor(() => {
    expect(transport.running()).toContain('aula.mp4/4');
  });
  expect(api.sent('POST /videos/aula-mp4/parts')).toHaveLength(0);

  await time.advance(minutes(1) + 1);
  transport.put('aula.mp4/2').finish();
  transport.put('aula.mp4/3').finish();
  await waitFor(() => {
    expect(transport.running()).toEqual([
      'aula.mp4/4',
      'aula.mp4/5?renewed',
      'aula.mp4/6?renewed',
    ]);
  });
  expect(
    api.sent('POST /videos/aula-mp4/parts').map(({ body }) => body),
  ).toEqual([{ partNumbers: [4, 5, 6] }]);

  for (const path of transport.running()) transport.put(path).finish();
  await view.findByText('Começa assim que chegar a vez');
});

test('a url the storage refuses as expired is renewed', async () => {
  await startUploadApi({
    'POST /videos/aula-mp4/parts': renewedParts('aula.mp4'),
  });
  const { transport, time, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  transport.put('aula.mp4/1').finish();

  transport.put('aula.mp4/2').fail(403);
  await waitFor(() => {
    expect(time.sleeping()).toHaveLength(1);
  });
  await time.advance(60_000);

  await waitFor(() => {
    expect(transport.running()).toEqual(['aula.mp4/2?renewed']);
  });
});

const bia = { id: 'u2', name: 'Bia Lima', email: 'bia@exemplo.com' };

async function expireSession(
  view: RenderResult,
  api: Awaited<ReturnType<typeof startUploadApi>>,
) {
  api.change({
    'GET /me': signedOut,
    [firstPage]: signedOut,
    'POST /auth/login': loggedIn,
  });
  await act(() => Promise.allSettled([client.GET('/me')]));
  await view.findByText('Sua sessão expirou. Entre de novo.');
}

async function signIn(view: RenderResult) {
  await userEvent.type(
    await view.findByRole('textbox', { name: 'E-mail' }),
    'ana@exemplo.com',
  );
  await userEvent.type(view.getByLabelText('Senha'), 'uma-senha');
  await userEvent.click(view.getByRole('button', { name: 'Entrar' }));
  await view.findByText('Seus vídeos');
}

test('an upload outlives the session and is confirmed when the same person is back', async () => {
  const api = await startUploadApi({
    'POST /videos/aula-mp4/complete': queued('aula.mp4'),
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);

  await expireSession(view, api);
  expect(transport.running()).toEqual(['aula.mp4/1', 'aula.mp4/2']);
  transport.put('aula.mp4/1').finish();
  transport.put('aula.mp4/2').finish();
  await act(() => Bun.sleep(20));
  expect(api.sent('POST /videos/aula-mp4/complete')).toHaveLength(0);

  api.change({ 'GET /me': signedIn, [firstPage]: pageOfVideos([]) });
  await signIn(view);

  await waitFor(() => {
    expect(api.sent('POST /videos/aula-mp4/complete')).toHaveLength(1);
  });
});

test('a session that ends right at the confirmation only delays it', async () => {
  const api = await startUploadApi({
    'POST /videos/aula-mp4/complete': signedOut,
    'POST /auth/login': loggedIn,
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  transport.put('aula.mp4/1').finish();
  transport.put('aula.mp4/2').finish();
  await view.findByText('Sua sessão expirou. Entre de novo.');

  api.change({ 'POST /videos/aula-mp4/complete': queued('aula.mp4') });
  await signIn(view);

  await waitFor(() => {
    expect(api.sent('POST /videos/aula-mp4/complete')).toHaveLength(2);
  });
});

const uploadCalls = (routes: string[]) =>
  routes.filter((route) => /^(POST|DELETE) \/videos/.test(route));

test('when someone else signs in, the uploads are dropped without a call', async () => {
  const api = await startUploadApi();
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['a.mp4', 'b.mp4', 'c.mp4']);
  await waitFor(() => {
    expect(api.sent('POST /videos')).toHaveLength(3);
  });
  await expireSession(view, api);
  transport.put('a.mp4/1').finish();
  transport.put('a.mp4/2').finish();
  const before = api.routes().length;

  api.change({
    'GET /me': { status: 200, body: bia },
    [firstPage]: pageOfVideos([]),
  });
  await signIn(view);
  await view.findByText('Nada para cortar ainda');
  await act(() => Bun.sleep(20));

  expect(uploadCalls(api.routes().slice(before))).toEqual([]);
  expect(transport.running()).toEqual([]);
  expect(view.queryByText('b.mp4')).toBeNull();
});

test('someone who signed in on another tab does not get the upload', async () => {
  const api = await startUploadApi();
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  const before = api.routes().length;

  api.change({ 'GET /me': { status: 200, body: bia } });
  transport.put('aula.mp4/1').finish();
  transport.put('aula.mp4/2').finish();

  await view.findByRole('button', { name: 'Conta de Bia Lima' });
  await view.findByText('Nada para cortar ainda');
  expect(uploadCalls(api.routes().slice(before))).toEqual([]);
});

async function cancel(view: RenderResult, filename: string) {
  const row = await rowOf(view, filename);
  await userEvent.click(row.getByRole('button', { name: 'Cancelar' }));
  const dialog = await view.findByRole('dialog', { name: 'Cancelar envio' });
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Cancelar envio' }),
  );
  return dialog;
}

test('cancelling stops the transfer and deletes the video', async () => {
  const api = await startUploadApi({
    'DELETE /videos/aula-mp4': { status: 204 },
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);

  await cancel(view, 'aula.mp4');

  await view.findByText('Nada para cortar ainda');
  expect(transport.running()).toEqual([]);
  expect(api.sent('DELETE /videos/aula-mp4')).toHaveLength(1);
});

test('changing your mind about cancelling keeps the transfer', async () => {
  await startUploadApi();
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  const row = await rowOf(view, 'aula.mp4');

  await userEvent.click(row.getByRole('button', { name: 'Cancelar' }));
  await userEvent.click(await view.findByRole('button', { name: 'Voltar' }));

  expect(view.queryByRole('dialog')).toBeNull();
  expect(transport.running()).toEqual(['aula.mp4/1', 'aula.mp4/2']);
});

test('a video cancelled while it is being created is deleted too', async () => {
  const creation = Promise.withResolvers<void>();
  const api = await startUploadApi({
    'POST /videos': (body) => ({
      ...createdVideo(body),
      after: creation.promise,
    }),
    'DELETE /videos/aula-mp4': { status: 204 },
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await dropFiles(view, [videoFile('aula.mp4')]);
  await waitFor(() => {
    expect(api.sent('POST /videos')).toHaveLength(1);
  });

  await cancel(view, 'aula.mp4');
  creation.resolve();

  await waitFor(() => {
    expect(api.sent('DELETE /videos/aula-mp4')).toHaveLength(1);
  });
  await view.findByText('Nada para cortar ainda');
  expect(transport.all()).toEqual([]);
});

test('a cancellation that fails says so and can be repeated', async () => {
  const api = await startUploadApi({
    'DELETE /videos/aula-mp4': { status: 502 },
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);

  const dialog = await cancel(view, 'aula.mp4');
  await within(dialog).findByRole('alert');
  expect(transport.running()).toEqual([]);

  api.change({ 'DELETE /videos/aula-mp4': { status: 204 } });
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Cancelar envio' }),
  );
  await view.findByText('Nada para cortar ainda');
});

test('cancelling too late shows the video in the queue', async () => {
  const api = await startUploadApi({
    'DELETE /videos/aula-mp4': apiError(409, 'VIDEO_ACTIVE', 'Em andamento.'),
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  api.change({ [firstPage]: pageOfVideos([queued('aula.mp4').body]) });

  await cancel(view, 'aula.mp4');

  await view.findByText('Começa assim que chegar a vez');
  expect(view.queryByRole('dialog')).toBeNull();
});

test('the details follow the upload, and cancelling there closes them', async () => {
  await startUploadApi({
    'GET /videos/aula-mp4': {
      status: 200,
      body: createdVideo({ filename: 'aula.mp4', sizeBytes: 8 }).body.video,
    },
    'DELETE /videos/aula-mp4': { status: 204 },
  });
  const { transport, environment } = fakeEnvironment();
  const { view, href } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  await userEvent.click(
    await view.findByRole('link', { name: 'Ver detalhes de aula.mp4' }),
  );
  const details = within(await view.findByRole('dialog', { name: 'aula.mp4' }));
  await details.findByText('Enviando');
  expect(details.queryByText('Envio interrompido')).toBeNull();
  transport.put('aula.mp4/1').progress(4);
  expect(details.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '50',
  );

  await userEvent.click(details.getByRole('button', { name: 'Cancelar' }));
  await userEvent.click(
    await view.findByRole('button', { name: 'Cancelar envio' }),
  );

  await waitFor(() => {
    expect(href()).toBe('/');
  });
  expect(view.queryByRole('dialog')).toBeNull();
});

async function askToSignOut(view: RenderResult) {
  await userEvent.click(
    await view.findByRole('button', { name: 'Conta de Ana Souza' }),
  );
  await userEvent.click(view.getByRole('button', { name: 'Sair' }));
}

test('signing out during an upload asks first, and then drops it', async () => {
  const api = await startUploadApi({
    'POST /auth/logout': { status: 204 },
    'POST /auth/login': loggedIn,
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);

  await askToSignOut(view);
  const dialog = await view.findByRole('dialog', { name: 'Sair' });
  expect(api.sent('POST /auth/logout')).toHaveLength(0);
  expect(transport.running()).toHaveLength(2);
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Sair e descartar' }),
  );

  await view.findByRole('heading', { level: 1, name: 'Entrar' });
  expect(transport.running()).toEqual([]);
  await signIn(view);
  await view.findByText('Nada para cortar ainda');
});

const closePage = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented ? 'warned' : 'closed';
};

test('closing the page during an upload shows the warning of the browser', async () => {
  await startUploadApi({
    'POST /videos/aula-mp4/complete': queued('aula.mp4'),
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await view.findByText('Nada para cortar ainda');
  expect(closePage()).toBe('closed');

  await drop(view, transport, ['aula.mp4']);
  expect(closePage()).toBe('warned');

  transport.put('aula.mp4/1').finish();
  transport.put('aula.mp4/2').finish();
  await view.findByText('Começa assim que chegar a vez');
  expect(closePage()).toBe('closed');
});

test('the area answers to files dragged over it', async () => {
  await startUploadApi();
  const { view } = openApp('/');
  const area = await view.findByRole('region', { name: 'Enviar vídeos' });

  const leaveTo = (relatedTarget: Element) =>
    fireEvent(
      area,
      new MouseEvent('dragleave', { bubbles: true, relatedTarget }),
    );

  fireEvent.dragOver(area);
  expect(view.getByText('Pode soltar')).toBeDefined();
  leaveTo(view.getByText('Pode soltar'));
  expect(view.getByText('Pode soltar')).toBeDefined();

  leaveTo(document.body);
  expect(view.getByText('Arraste um ou mais vídeos')).toBeDefined();
});

test.each(['Escolher vídeos', 'Enviar o primeiro vídeo'])(
  '"%s" opens the file picker',
  async (name) => {
    await startUploadApi();
    const { view } = openApp('/');
    const button = await view.findByRole('button', { name });
    const opened = mock();
    view.getByLabelText('Arquivos de vídeo').addEventListener('click', opened);

    await userEvent.click(button);

    expect(opened).toHaveBeenCalledTimes(1);
  },
);

test('a late answer about who is signed in does not bring back who left', async () => {
  const late = Promise.withResolvers<void>();
  const api = await startUploadApi({
    'POST /auth/logout': { status: 204 },
    'POST /auth/login': loggedIn,
  });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  api.change({ 'GET /me': { ...signedIn, after: late.promise } });
  const asked = api.sent('GET /me').length;
  transport.put('aula.mp4/1').finish();
  transport.put('aula.mp4/2').finish();
  await waitFor(() => {
    expect(api.sent('GET /me')).toHaveLength(asked + 1);
  });
  await askToSignOut(view);
  await userEvent.click(
    await view.findByRole('button', { name: 'Sair e descartar' }),
  );
  api.change({ 'GET /me': { status: 200, body: bia } });
  await signIn(view);
  await drop(view, transport, ['da-bia.mp4']);

  late.resolve();
  await act(() => Bun.sleep(30));

  expect(view.getByRole('button', { name: 'Conta de Bia Lima' })).toBeDefined();
  expect(transport.running()).toEqual(['da-bia.mp4/1', 'da-bia.mp4/2']);
});

test('a video created after its owner left does not reach the next person', async () => {
  const creation = Promise.withResolvers<void>();
  const api = await startUploadApi({
    'POST /videos': (body) => ({
      ...createdVideo(body),
      after: creation.promise,
    }),
    'POST /auth/logout': { status: 204 },
    'POST /auth/login': loggedIn,
  });
  const { environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await dropFiles(view, [videoFile('aula.mp4')]);
  await waitFor(() => {
    expect(api.sent('POST /videos')).toHaveLength(1);
  });
  await askToSignOut(view);
  await userEvent.click(
    await view.findByRole('button', { name: 'Sair e descartar' }),
  );
  api.change({ 'GET /me': { status: 200, body: bia } });
  await signIn(view);
  await view.findByText('Nada para cortar ainda');

  creation.resolve();
  await act(() => Bun.sleep(30));

  expect(view.queryByText('aula.mp4')).toBeNull();
});

test('a failed cancellation does not make an expired upload retryable', async () => {
  await startUploadApi({ 'DELETE /videos/aula-mp4': { status: 502 } });
  const { transport, environment } = fakeEnvironment();
  const { view } = openApp('/', environment);
  await drop(view, transport, ['aula.mp4']);
  transport.put('aula.mp4/1').fail(404);
  const row = await rowOf(view, 'aula.mp4');
  await row.findByText('Falha no envio');

  const dialog = await cancel(view, 'aula.mp4');
  await within(dialog).findByRole('alert');

  expect(row.getByText(/Envie o vídeo de novo/)).toBeDefined();
  expect(row.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
});

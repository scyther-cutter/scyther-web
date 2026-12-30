import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { countZipEntries } from './zip.ts';

const whileProcessing = { timeout: 60_000 };

async function signUpAndIn(page: Page) {
  const email = `e2e-${Date.now()}-${test.info().workerIndex}@exemplo.com`;
  const password = 'uma-senha-do-e2e';

  await page.goto('/register');
  await page.getByLabel('Nome').fill('Pessoa do E2E');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();

  await expect(page.getByText('Conta criada.')).toBeVisible();
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(
    page.getByRole('heading', { name: 'Nada para cortar ainda' }),
  ).toBeVisible();
}

const videoNamed = (page: Page, name: string) =>
  page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });

test('sign up, upload a video, follow it to the end and download the frames', async ({
  page,
}) => {
  await signUpAndIn(page);

  await page
    .getByLabel('Arquivos de vídeo')
    .setInputFiles(join(import.meta.dirname, 'fixtures/sample.mp4'));

  const video = videoNamed(page, 'sample.mp4');
  await expect(video.getByText('Concluído')).toBeVisible(whileProcessing);
  const frames = /^(\d+) frames?/.exec(
    await video.getByText(/^\d+ frames? ·/).innerText(),
  );

  const downloading = page.waitForEvent('download');
  await video.getByRole('link', { name: 'Baixar' }).click();
  const download = await downloading;

  expect(download.suggestedFilename()).toBe('sample.zip');
  const zip = await readFile(await download.path());
  expect(countZipEntries(zip)).toBe(Number(frames?.[1]));
});

test('upload a file that is not a video and see why it failed', async ({
  page,
}) => {
  await signUpAndIn(page);

  await page.getByLabel('Arquivos de vídeo').setInputFiles({
    name: 'quebrado.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('isto não é um vídeo'),
  });

  const video = videoNamed(page, 'quebrado.mp4');
  await expect(video.getByText('Falhou')).toBeVisible(whileProcessing);
  await expect(
    video.getByText('O arquivo enviado não é um vídeo válido.'),
  ).toBeVisible();
  await expect(video.getByRole('link', { name: 'Baixar' })).toHaveCount(0);
});

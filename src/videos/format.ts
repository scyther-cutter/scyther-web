const kilobyte = 1024;
const megabyte = 1024 * kilobyte;
const gigabyte = 1024 * megabyte;
const hour = 60 * 60 * 1000;
const day = 24 * hour;

export const decimal = (value: number | string) =>
  Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export function fileSize(bytes: number | string) {
  const size = Number(bytes);
  const kilobytes = Math.max(1, Math.round(size / kilobyte));
  const megabytes = Math.round(size / megabyte);

  if (kilobytes < 1024) return `${kilobytes} KB`;
  if (megabytes < 1024) return `${Math.max(1, megabytes)} MB`;
  return `${decimal(size / gigabyte)} GB`;
}

export function expiresIn(expiresAt: string) {
  const left = Date.parse(expiresAt) - Date.now();
  if (left <= 0) return 'prazo encerrado';
  if (left < hour) return 'expira em menos de 1 h';
  if (left < day) return `expira em ${Math.floor(left / hour)} h`;
  return `expira em ${counted(Math.round(left / day), 'dia')}`;
}

export const counted = (count: number | string, noun: string) =>
  `${decimal(count)} ${noun}${Number(count) === 1 ? '' : 's'}`;

export const shortDate = (date: string) =>
  new Date(date).toLocaleString('pt-BR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export const cadence = (fps: number) =>
  fps < 1
    ? `1 frame a cada ${decimal(1 / fps)} s`
    : `${decimal(Math.round(fps * 60))} frames por minuto de vídeo`;

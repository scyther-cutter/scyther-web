export interface VideoFile {
  file: File;
  contentType: string;
}

const maxBytes = 2 * 1024 ** 3;

const typeOfExtension: Record<string, string> = {
  '3gp': 'video/3gpp',
  avi: 'video/x-msvideo',
  flv: 'video/x-flv',
  m2ts: 'video/mp2t',
  m4v: 'video/x-m4v',
  mkv: 'video/x-matroska',
  mov: 'video/quicktime',
  mp4: 'video/mp4',
  mpeg: 'video/mpeg',
  mpg: 'video/mpeg',
  mts: 'video/mp2t',
  ogv: 'video/ogg',
  webm: 'video/webm',
  wmv: 'video/x-ms-wmv',
};

export function checkFiles(files: File[]) {
  const accepted: VideoFile[] = [];
  const refused: string[] = [];

  for (const file of files) {
    const contentType = contentTypeOf(file);
    if (!contentType.startsWith('video/')) {
      refused.push(`${file.name} não é um vídeo.`);
    } else if (file.size === 0) {
      refused.push(`${file.name} está vazio.`);
    } else if (file.size > maxBytes) {
      refused.push(`${file.name} passa do limite de 2 GB.`);
    } else {
      accepted.push({ file, contentType });
    }
  }
  return { accepted, refused };
}

function contentTypeOf({ name, type }: File) {
  const extension = name.split('.').pop()!.toLowerCase();
  return type || (typeOfExtension[extension] ?? '');
}

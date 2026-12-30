const width = 480;
const patience = 5_000;

export function preview(file: File): Promise<string | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');

    const finish = (image?: string) => {
      clearTimeout(timer);
      video.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(image);
    };
    const timer = setTimeout(finish, patience);

    video.addEventListener('loadedmetadata', () => {
      const { duration } = video;
      video.currentTime = Number.isFinite(duration) ? duration / 10 : 0;
    });
    video.addEventListener('seeked', () => {
      finish(frameOf(video));
    });
    video.addEventListener('error', () => {
      finish();
    });
    video.muted = true;
    video.preload = 'auto';
    video.src = url;
  });
}

function frameOf(video: HTMLVideoElement) {
  if (video.videoWidth === 0) return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round((width * video.videoHeight) / video.videoWidth);
  canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

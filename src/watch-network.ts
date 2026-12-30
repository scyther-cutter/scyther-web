export function watchNetwork(onChange: (online: boolean) => void) {
  const online = () => {
    onChange(true);
  };
  const offline = () => {
    onChange(false);
  };
  if (!navigator.onLine) offline();
  window.addEventListener('online', online);
  window.addEventListener('offline', offline);

  return () => {
    window.removeEventListener('online', online);
    window.removeEventListener('offline', offline);
  };
}

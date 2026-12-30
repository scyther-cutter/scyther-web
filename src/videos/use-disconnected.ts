import { useRouter } from '@tanstack/react-router';
import { useSyncExternalStore } from 'react';

export function useDisconnected() {
  const { live } = useRouter().options.context;
  return useSyncExternalStore(live.subscribe, live.isDisconnected);
}

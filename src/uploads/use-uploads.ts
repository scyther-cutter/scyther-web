import { useRouter } from '@tanstack/react-router';
import { useSyncExternalStore } from 'react';

export const useUploadManager = () => useRouter().options.context.uploads;

export function useUploads() {
  const manager = useUploadManager();
  return useSyncExternalStore(manager.subscribe, manager.getSnapshot);
}

import { useEffect, useReducer } from 'react';
import { availableActions, type Video } from './video.ts';

const longestWait = 60_000;

export function useAvailableActions(video: Video) {
  const { expiresAt } = video;
  const [checks, checkAgain] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    const left = expiresAt ? Date.parse(expiresAt) - Date.now() : 0;
    if (left <= 0) return;

    const timer = setTimeout(checkAgain, Math.min(left, longestWait));
    return () => {
      clearTimeout(timer);
    };
  }, [expiresAt, checks]);

  return availableActions(video);
}

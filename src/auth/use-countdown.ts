import { useEffect, useState } from 'react';

export function useCountdown() {
  const [deadline, setDeadline] = useState(0);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const update = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0) clearInterval(timer);
    };
    const timer = setInterval(update, 250);
    return () => {
      clearInterval(timer);
    };
  }, [deadline]);

  const start = (duration: number) => {
    setDeadline(Date.now() + duration * 1000);
    setSeconds(duration);
  };

  return [seconds, start] as const;
}

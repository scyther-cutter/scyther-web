import { useEffect, useState } from 'react';

const storageKey = 'theme';

export function useTheme() {
  const [dark, setDark] = useState(() =>
    document.documentElement.classList.contains('dark'),
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = () => {
      if (!localStorage.getItem(storageKey)) setDark(system.matches);
    };
    system.addEventListener('change', follow);
    return () => {
      system.removeEventListener('change', follow);
    };
  }, []);

  const toggle = () => {
    localStorage.setItem(storageKey, dark ? 'light' : 'dark');
    setDark(!dark);
  };

  return { dark, toggle };
}

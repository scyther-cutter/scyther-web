import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'bun:test';

GlobalRegistrator.register({ url: 'http://localhost:5173' });

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.className = '';
});

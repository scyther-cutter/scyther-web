import createClient, { type Middleware } from 'openapi-fetch';
import { ApiError } from './api-error.ts';
import type { paths } from './schema.d.ts';

const throwApiErrors: Middleware = {
  async onResponse({ response }) {
    if (response.status >= 400) throw await ApiError.fromResponse(response);
  },
  onError({ error }) {
    const cancelled = error instanceof Error && error.name === 'AbortError';
    if (!cancelled) return ApiError.unavailable();
  },
};

export const api = createClient<paths>({ baseUrl: '/api' });
api.use(throwApiErrors);

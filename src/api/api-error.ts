export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }

  static unavailable(status = 0) {
    return new ApiError(
      status,
      'UNAVAILABLE',
      'Não foi possível falar com o servidor. Tente de novo.',
    );
  }

  static async fromResponse(response: Response) {
    const body: unknown = await response.json().catch(() => null);
    return isErrorBody(body)
      ? new ApiError(response.status, body.error.code, body.error.message)
      : ApiError.unavailable(response.status);
  }
}

interface ErrorBody {
  error: { code: string; message: string };
}

function isErrorBody(body: unknown): body is ErrorBody {
  const error = (body as Partial<ErrorBody> | null)?.error;
  return typeof error?.code === 'string' && typeof error.message === 'string';
}

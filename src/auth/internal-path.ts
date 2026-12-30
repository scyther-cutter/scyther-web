const internal = /^\/(?![/\\\s])/;

export function internalPath(value: unknown) {
  return typeof value === 'string' && internal.test(value) ? value : undefined;
}

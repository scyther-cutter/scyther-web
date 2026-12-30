export class Gate {
  private closing = new AbortController();
  private opening = Promise.withResolvers<void>();

  constructor(open: boolean) {
    if (!open) this.closing.abort();
  }

  get isOpen() {
    return !this.closing.signal.aborted;
  }

  open() {
    if (this.isOpen) return;
    this.closing = new AbortController();
    this.opening.resolve();
  }

  close() {
    if (!this.isOpen) return;
    this.opening = Promise.withResolvers();
    this.closing.abort();
  }

  async pass(signal: AbortSignal): Promise<AbortSignal> {
    signal.throwIfAborted();
    while (!this.isOpen) await unlessAborted(this.opening.promise, signal);
    return this.closing.signal;
  }
}

const unlessAborted = (promise: Promise<void>, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const abort = () => {
      reject(signal.reason as Error);
    };
    signal.addEventListener('abort', abort, { once: true });
    void promise.then(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    });
  });

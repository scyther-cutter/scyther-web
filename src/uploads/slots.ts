export class Slots {
  private readonly waiting: (() => void)[] = [];

  constructor(private free: number) {}

  async run<T>(signal: AbortSignal, task: () => Promise<T>): Promise<T> {
    await this.take();
    try {
      signal.throwIfAborted();
      return await task();
    } finally {
      this.release();
    }
  }

  private take(): Promise<void> | undefined {
    if (this.free === 0) {
      return new Promise((resolve) => {
        this.waiting.push(resolve);
      });
    }
    this.free -= 1;
  }

  private release() {
    const next = this.waiting.shift();
    if (next) next();
    else this.free += 1;
  }
}

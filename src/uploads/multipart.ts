import type { SentPart, SignedParts } from './upload-gateway.ts';

const urlLifetime = 15 * 60_000;

export class Multipart {
  private readonly urls = new Map<number, string>();
  private readonly etags = new Map<number, string>();
  private readonly loaded = new Map<number, number>();
  private expiresAt = 0;
  private readonly partSize: number;
  private readonly partCount: number;

  constructor(
    private readonly file: File,
    signed: SignedParts,
    askedAt: number,
  ) {
    this.partSize = signed.partSize;
    this.partCount = Math.ceil(file.size / signed.partSize);
    this.sign(signed, askedAt);
  }

  sign({ parts }: SignedParts, askedAt: number) {
    for (const { partNumber, url } of parts) this.urls.set(partNumber, url);
    this.expiresAt = askedAt + urlLifetime;
  }

  expiresBy(time: number) {
    return time > this.expiresAt;
  }

  refused(partNumber: number, url: string) {
    if (this.urlOf(partNumber) === url) this.expiresAt = 0;
  }

  urlOf(partNumber: number) {
    return this.urls.get(partNumber)!;
  }

  bodyOf(partNumber: number) {
    const start = (partNumber - 1) * this.partSize;
    return this.file.slice(start, start + this.partSize);
  }

  progress(partNumber: number, bytes: number) {
    this.loaded.set(partNumber, bytes);
  }

  sent(partNumber: number, etag: string) {
    this.etags.set(partNumber, etag);
    this.loaded.set(partNumber, this.bodyOf(partNumber).size);
  }

  get missing() {
    return Array.from(
      { length: this.partCount },
      (_, index) => index + 1,
    ).filter((partNumber) => !this.etags.has(partNumber));
  }

  get sentParts(): SentPart[] {
    return [...this.etags]
      .map(([partNumber, etag]) => ({ partNumber, etag }))
      .sort((one, other) => one.partNumber - other.partNumber);
  }

  get percent() {
    const bytes = this.loaded.values().reduce((sum, part) => sum + part, 0);
    return Math.min(100, Math.floor((bytes / this.file.size) * 100));
  }
}

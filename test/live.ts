import { act } from '@testing-library/react';

class FakeConnection extends EventTarget {
  readonly CLOSED = 2;
  readyState = 0;

  constructor(readonly url: string) {
    super();
  }

  close() {
    this.readyState = this.CLOSED;
  }

  open() {
    this.readyState = 1;
    this.emit(new Event('open'));
  }

  ready() {
    this.open();
    this.send('ready', {});
  }

  send(type: string, data: unknown) {
    this.emit(new MessageEvent(type, { data: JSON.stringify(data) }));
  }

  drop() {
    this.readyState = 0;
    this.emit(new Event('error'));
  }

  refuse() {
    this.readyState = this.CLOSED;
    this.emit(new Event('error'));
  }

  private emit(event: Event) {
    act(() => {
      this.dispatchEvent(event);
    });
  }
}

export function fakeEvents() {
  const connections: FakeConnection[] = [];

  return {
    openEvents: (url: string) => {
      const connection = new FakeConnection(url);
      connections.push(connection);
      return connection as unknown as EventSource;
    },
    connections,
    current: () => {
      const connection = connections.at(-1);
      if (!connection) throw new Error('no connection was opened');
      return connection;
    },
  };
}

export const progressOf = (videoId: string, percent: number) => ({
  videoId,
  percent,
  updatedAt: '2026-12-30T12:00:00.000Z',
});

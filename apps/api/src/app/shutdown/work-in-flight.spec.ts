import { describe, expect, it } from 'vitest';
import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { WorkInFlight } from './work-in-flight';

@Injectable()
class Connection implements OnApplicationShutdown {
  open = true;

  onApplicationShutdown(): void {
    this.open = false;
  }
}

describe('Work in flight', () => {
  it('finishes before the connections it uses close at shutdown', async () => {
    const moduleRef = await Test.createTestingModule({ providers: [Connection, WorkInFlight] }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    const connection = app.get(Connection);
    let finish: () => void = () => undefined;
    let connectionOpenAtTheEnd = false;
    void app.get(WorkInFlight).track('slow-work', new Promise<void>((resolve) => (finish = resolve)).then(() => (connectionOpenAtTheEnd = connection.open)));

    const closed = app.close();
    await new Promise((resolve) => setTimeout(resolve, 20));
    finish();
    await closed;

    expect(connectionOpenAtTheEnd).toBe(true);
    expect(connection.open).toBe(false);
  });
});

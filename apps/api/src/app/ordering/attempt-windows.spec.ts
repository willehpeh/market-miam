import { describe, expect, it } from 'vitest';
import { Instant } from '@market-miam/common';
import { AttemptWindow } from './attempt-window';
import { AttemptWindows } from './attempt-windows';

describe('Attempt windows', () => {
  it('drop a caller’s window once it has closed', () => {
    const opening = new Instant('2026-12-09T10:00:00.000Z');
    const byCaller = new Map<string, AttemptWindow>();
    const windows = new AttemptWindows(60, 10, byCaller);
    windows.count('203.0.113.7', opening);

    windows.count('198.51.100.4', opening.plusMinutes(10));

    expect([...byCaller.keys()]).toEqual(['198.51.100.4']);
  });
});

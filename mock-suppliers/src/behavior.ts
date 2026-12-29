import type { SupplierId } from './catalog';

export const MODES = ['normal', 'delay', 'timeout', 'empty', 'error', 'flaky'] as const;
export type Mode = (typeof MODES)[number];

export interface Behavior {
  mode: Mode;
  /** Used by "delay" and "timeout": how long to wait before answering. */
  delayMs: number;
  /** Used by "flaky": how many requests fail before one succeeds. */
  failTimes: number;
}

const DEFAULT_DELAY_MS: Record<Mode, number> = {
  normal: 0,
  delay: 2000, // slow but inside the backend's 5s budget
  timeout: 8000, // longer than the backend's 5s budget
  empty: 0,
  error: 0,
  flaky: 0,
};

const DEFAULT_FAIL_TIMES = 2;

function defaultBehavior(): Behavior {
  return { mode: 'normal', delayMs: 0, failTimes: DEFAULT_FAIL_TIMES };
}

const behaviors: Record<SupplierId, Behavior> = { A: defaultBehavior(), B: defaultBehavior() };
const failuresSoFar: Record<SupplierId, number> = { A: 0, B: 0 };

export function getBehavior(supplier: SupplierId): Behavior {
  return behaviors[supplier];
}

export function setBehavior(
  supplier: SupplierId,
  mode: Mode,
  options: { delayMs?: number; failTimes?: number } = {},
): Behavior {
  behaviors[supplier] = {
    mode,
    delayMs: options.delayMs ?? DEFAULT_DELAY_MS[mode],
    failTimes: options.failTimes ?? DEFAULT_FAIL_TIMES,
  };
  failuresSoFar[supplier] = 0;
  return behaviors[supplier];
}

export function resetBehaviors(): void {
  setBehavior('A', 'normal');
  setBehavior('B', 'normal');
}

/** For "flaky": returns true while the supplier should still fail, and counts the failure. */
export function shouldFailNow(supplier: SupplierId): boolean {
  if (failuresSoFar[supplier] < behaviors[supplier].failTimes) {
    failuresSoFar[supplier] += 1;
    return true;
  }
  return false;
}

import {
  CaptureErrorCode,
  CaptureFrameAction,
  captureLoopSettingsFromConfig,
  classifyCaptureResponse,
  createCaptureLoopTracker,
} from '../../src/core/captureLoopPolicy';

describe('classifyCaptureResponse', () => {
  it('ok accepts the frame', () => {
    expect(classifyCaptureResponse({ status: 'ok' }).action).toBe(CaptureFrameAction.accept);
  });

  it('pending keeps going', () => {
    const o = classifyCaptureResponse({ status: 'pending', message: 'Vérification', details: { reason: 'accept_consensus' } });
    expect(o.action).toBe(CaptureFrameAction.retry);
    expect(o.message).toBe('Vérification');
    expect(o.reason).toBe('accept_consensus');
  });

  it('ko for one frame is guidance, not a stop', () => {
    const o = classifyCaptureResponse({ status: 'ko', message: 'Placez la carte', details: { reason: 'card_not_in_frame' } });
    expect(o.action).toBe(CaptureFrameAction.retry);
    expect(o.invalid).toBe(false);
  });

  it('ko too_many_attempts stops the step', () => {
    const o = classifyCaptureResponse({ status: 'ko', message: 'Trop de tentatives', details: { reason: 'too_many_attempts' } });
    expect(o.action).toBe(CaptureFrameAction.stop);
    expect(o.errorCode).toBe(CaptureErrorCode.tooManyAttempts);
  });

  it('error stops', () => {
    const o = classifyCaptureResponse({ status: 'error' });
    expect(o.action).toBe(CaptureFrameAction.stop);
    expect(o.errorCode).toBe(CaptureErrorCode.apiError);
  });

  it.each([
    [{ status: '' }],
    [{ status: '   ' }],
    [{ status: 'weird' }],
    [{ status: 42 }],
    [{ message: 'no status' }],
    [{}],
    [null],
    [undefined],
  ])('reads an empty or unknown status as pending %p', (data) => {
    const o = classifyCaptureResponse(data);
    expect(o.action).toBe(CaptureFrameAction.retry);
    expect(o.status).toBe('pending');
    expect(o.invalid).toBe(true);
  });

  it('normalises the status', () => {
    expect(classifyCaptureResponse({ status: ' OK ' }).action).toBe(CaptureFrameAction.accept);
  });
});

describe('captureLoopSettingsFromConfig', () => {
  it('uses defaults when the config has none', () => {
    expect(captureLoopSettingsFromConfig({})).toMatchObject({
      minFrameIntervalMs: 0, maxAttempts: 300, timeoutMs: 180000,
    });
  });

  it('reads the integration settings', () => {
    expect(captureLoopSettingsFromConfig({
      captureFrameIntervalMs: 500, captureMaxAttempts: 40, captureTimeoutMs: 30000,
    })).toMatchObject({ minFrameIntervalMs: 500, maxAttempts: 40, timeoutMs: 30000 });
  });
});

describe('createCaptureLoopTracker', () => {
  let now;
  const make = (settings) => createCaptureLoopTracker(settings, () => now);
  beforeEach(() => { now = 1_000_000; });

  it('enforces the minimal interval between sends', () => {
    const t = make({ minFrameIntervalMs: 400 });
    expect(t.delayBeforeNextSend()).toBe(0);
    t.recordSend();
    now += 150;
    expect(t.delayBeforeNextSend()).toBe(250);
    now += 250;
    expect(t.delayBeforeNextSend()).toBe(0);
  });

  it('stops after maxAttempts sends', () => {
    const t = make({ maxAttempts: 3 });
    for (let i = 0; i < 3; i += 1) {
      expect(t.limitReached()).toBeNull();
      t.recordSend();
    }
    expect(t.limitReached()).toBe(CaptureErrorCode.maxAttempts);
  });

  it('stops after the timeout', () => {
    const t = make({ timeoutMs: 20000 });
    t.start();
    now += 19999;
    expect(t.limitReached()).toBeNull();
    now += 1;
    expect(t.limitReached()).toBe(CaptureErrorCode.timeout);
  });

  it('the step clock only runs once started (camera ready)', () => {
    const t = make({ timeoutMs: 120000 });
    now += 10 * 60 * 1000; // ex. permission caméra, écran précédent
    expect(t.started).toBe(false);
    expect(t.limitReached()).toBeNull();
    expect(t.remainingMs()).toBe(120000);
    t.start();
    now += 30000;
    expect(t.remainingMs()).toBe(90000);
  });

  it('start is idempotent: re-rendering does not extend the step', () => {
    const t = make({ timeoutMs: 120000 });
    t.start();
    now += 100000;
    t.start();
    expect(t.remainingMs()).toBe(20000);
    now += 20000;
    expect(t.limitReached()).toBe(CaptureErrorCode.timeout);
  });

  it('a send starts the clock if needed', () => {
    const t = make({ timeoutMs: 1000 });
    t.recordSend();
    now += 1000;
    expect(t.limitReached()).toBe(CaptureErrorCode.timeout);
  });

  it('each new step gets the full 3 minutes again', () => {
    const t = make({});
    t.start();
    now += 179000;
    expect(t.remainingMs()).toBe(1000);
    t.reset(); // recto validé → verso
    expect(t.remainingMs()).toBe(180000);
    now += 60000; // confirmation du recto : hors caméra, ne compte pas
    t.start();
    expect(t.remainingMs()).toBe(180000);
  });

  it('reset starts a fresh step', () => {
    const t = make({ maxAttempts: 1, timeoutMs: 5000 });
    t.recordSend();
    now += 10000;
    expect(t.limitReached()).not.toBeNull();
    t.reset();
    expect(t.limitReached()).toBeNull();
    expect(t.attempts).toBe(0);
  });

  it('an empty status never stops the loop (pending)', () => {
    const t = make({ maxConsecutiveErrors: 3 });
    const empty = classifyCaptureResponse({ status: '' });
    for (let i = 0; i < 20; i += 1) expect(t.recordOutcome(empty)).toBeNull();
    expect(t.consecutiveErrors).toBe(0);
  });

  it('a valid response clears the error streak', () => {
    const t = make({ maxConsecutiveErrors: 2 });
    t.recordOutcome(classifyCaptureResponse({ status: '' }));
    t.recordOutcome(classifyCaptureResponse({ status: 'ko', message: 'x' }));
    expect(t.consecutiveErrors).toBe(0);
  });

  it('network errors stop after the same streak', () => {
    const t = make({ maxConsecutiveErrors: 2 });
    expect(t.recordNetworkError()).toBeNull();
    expect(t.recordNetworkError()).toBe(CaptureErrorCode.networkError);
  });
});

describe('canSendNow (parité Flutter)', () => {
  it('suit la cadence minimale entre deux envois', () => {
    const { createCaptureLoopTracker } = require('../../src/core/captureLoopPolicy');
    let clock = 1000;
    const tr = createCaptureLoopTracker({ minFrameIntervalMs: 400 }, () => clock);
    expect(tr.canSendNow).toBe(true);
    tr.recordSend();
    expect(tr.canSendNow).toBe(false);
    clock += 399;
    expect(tr.canSendNow).toBe(false);
    clock += 1;
    expect(tr.canSendNow).toBe(true);
  });
});

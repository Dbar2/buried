import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GHOST_KEY, Limiter, MASTER_VOLUME, MAX_PLAYING, mayTry, PRESSED_KEY, QUEUE_MS, queuedPlays, REPEAT_MS, Sound, SOUND_GAIN, soundDefault } from './sound';

describe('soundDefault', () => {
  it('is on by default, off under reduced motion, and a stored choice wins', () => {
    expect(soundDefault(null, false)).toBe(true);
    expect(soundDefault(null, true)).toBe(false);
    expect(soundDefault('on', true)).toBe(true);
    expect(soundDefault('off', false)).toBe(false);
    expect(soundDefault('nonsense', false)).toBe(true);
  });
});

describe('the rules for a sound across page loads (session 061)', () => {
  it('a sound is tried only when on and after a press on this page or earlier in the visit', () => {
    expect(mayTry(true, false, false)).toBe(false);
    expect(mayTry(true, true, false)).toBe(true);
    expect(mayTry(true, false, true)).toBe(true);
    expect(mayTry(false, true, true)).toBe(false);
  });

  it('a queued sound plays on a press within 1.5 s, not later', () => {
    expect(queuedPlays(1000, 1000 + QUEUE_MS)).toBe(true);
    expect(queuedPlays(1000, 1001 + QUEUE_MS)).toBe(false);
    expect(queuedPlays(1000, 999)).toBe(false);
  });

});

describe('the limiter (session 063)', () => {
  it('drops the same sound within 1.2 s', () => {
    const l = new Limiter();
    expect(l.admit('scoop', 0)).toBe(true);
    l.release();
    expect(l.admit('scoop', REPEAT_MS - 1)).toBe(false);
    expect(l.admit('scoop', REPEAT_MS)).toBe(true);
  });

  it('drops a third sound while two are playing, and admits one once a sound has ended', () => {
    const l = new Limiter();
    expect(MAX_PLAYING).toBe(2);
    expect(l.admit('earth', 0)).toBe(true);
    expect(l.admit('scoop', 10)).toBe(true);
    expect(l.admit('paper', 160)).toBe(false);
    l.release();
    expect(l.admit('paper', 170)).toBe(true);
  });

  it('the master gain is 0.4 and the earth sound plays at about 0.35', () => {
    expect(MASTER_VOLUME).toBe(0.4);
    expect(SOUND_GAIN.earth).toBe(0.35);
  });
});

/** A window with a fake audio context whose `resume` the test controls, and a record of started sounds. */
function fakeWindow(opts: { pressed: boolean; allowed: boolean }) {
  const started: string[] = [];
  const sources: { buffer: unknown; onended: null | (() => void) }[] = [];
  const handlers = new Map<string, Set<() => void>>();
  const session = new Map<string, string>(opts.pressed ? [[PRESSED_KEY, '1']] : []);
  class Ctx {
    state: 'suspended' | 'running' = opts.allowed ? 'running' : 'suspended';
    currentTime = 0;
    destination = {};
    resume() {
      return opts.allowed || this.unlocked ? Promise.resolve().then(() => void (this.state = 'running')) : new Promise<void>(() => undefined);
    }
    unlocked = false;
    createGain() {
      return { gain: { value: 0, setTargetAtTime() {} }, connect() {} };
    }
    createBufferSource() {
      const src = {
        buffer: null as unknown,
        onended: null as null | (() => void),
        connect() {},
        start: () => {
          started.push(String(src.buffer));
          sources.push(src);
        },
        stop() {},
      };
      return src;
    }
    decodeAudioData(bytes: { name: string }) {
      return Promise.resolve(bytes.name);
    }
  }
  const win = {
    AudioContext: Ctx,
    sessionStorage: { getItem: (k: string) => session.get(k) ?? null, setItem: (k: string, v: string) => void session.set(k, v) },
    localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: false }),
    addEventListener: (t: string, h: () => void) => (handlers.get(t) ?? handlers.set(t, new Set()).get(t)!).add(h),
    removeEventListener: (t: string, h: () => void) => handlers.get(t)?.delete(h),
    setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
  };
  const press = () => {
    for (const h of [...(handlers.get('pointerdown') ?? [])]) h();
  };
  const end = (name: string) => sources.find((s) => String(s.buffer) === name)?.onended?.();
  return { win, started, session, press, end };
}

describe('Sound on a fresh load (session 061)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', (url: string) => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve({ name: url.replace(/^.*\/|\.mp3$/g, '') }) }));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const flush = async (ms = 0) => {
    await vi.advanceTimersByTimeAsync(ms);
  };

  it('with no press in the visit, nothing plays and nothing is kept', async () => {
    const f = fakeWindow({ pressed: false, allowed: true });
    const s = new Sound(f.win as never);
    s.play('stamp');
    await flush(500);
    f.press();
    await flush(10);
    expect(f.started).toEqual([]);
    expect(f.session.get(PRESSED_KEY)).toBe('1');
  });

  it('pressed earlier in the visit and allowed by the browser: it plays at once', async () => {
    const f = fakeWindow({ pressed: true, allowed: true });
    const s = new Sound(f.win as never);
    s.play('ghost');
    await flush(200);
    expect(f.started).toEqual(['ghost']);
  });

  it('refused by the browser: it is queued and plays on a press within 1.5 s', async () => {
    const f = fakeWindow({ pressed: true, allowed: false });
    const s = new Sound(f.win as never);
    s.play('stamp');
    await flush(1000);
    expect(f.started).toEqual([]);
    f.press();
    await flush(10);
    expect(f.started).toEqual(['stamp']);
  });

  it('refused by the browser and the press comes too late: it is dropped', async () => {
    const f = fakeWindow({ pressed: true, allowed: false });
    const s = new Sound(f.win as never);
    s.play('stamp');
    await flush(QUEUE_MS + 200);
    f.press();
    await flush(10);
    expect(f.started).toEqual([]);
  });

  it('through the player: the same sound twice within 1.2 s starts once, and a third concurrent sound is dropped', async () => {
    const f = fakeWindow({ pressed: false, allowed: true });
    const s = new Sound(f.win as never);
    f.press();
    s.play('stamp');
    s.play('stamp');
    await flush(10);
    expect(f.started).toEqual(['stamp']);
    s.play('scoop');
    s.play('paper');
    await flush(10);
    expect(f.started).toEqual(['stamp', 'scoop']);
    f.end('stamp');
    s.play('paper');
    await flush(10);
    expect(f.started).toEqual(['stamp', 'scoop', 'paper']);
  });

  it('the watchman’s sound is asked for once per visit, and not on a page with no press yet', async () => {
    const f = fakeWindow({ pressed: false, allowed: true });
    const s = new Sound(f.win as never);
    s.playOncePerVisit('ghost', GHOST_KEY);
    expect(f.session.get(GHOST_KEY)).toBeUndefined();
    f.press();
    s.playOncePerVisit('ghost', GHOST_KEY);
    await flush(10);
    expect(f.started).toEqual(['ghost']);
    const next = new Sound(f.win as never);
    next.playOncePerVisit('ghost', GHOST_KEY);
    await flush(REPEAT_MS + 10);
    expect(f.started).toEqual(['ghost']);
  });
});

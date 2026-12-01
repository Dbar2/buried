/**
 * Sound (spec 08 requirement 18). One module owns playback: Web Audio, files fetched on first use, every failure
 * ignored. Sound is decoration (product.md rule 20): nothing plays before the visitor's first click, tap or key press on
 * the page, and no sound stands for a finding.
 *
 * Session 063: few sounds, each tied to something the visitor did, and never a loop. The same sound does not start
 * again within `REPEAT_MS`, and no more than `MAX_PLAYING` play at once (a new one is dropped).
 *
 * In an automated browser (`navigator.webdriver`) every request is recorded in `window.__buriedSounds`, and nothing
 * plays unless the test sets `window.__buriedSoundPlay = true`. For a real visitor neither hook does anything.
 */

export type SoundName = 'flare' | 'earth' | 'scoop' | 'paper' | 'thud' | 'stamp' | 'ghost';
export const SOUND_DIR = '/lotcheck/sound';
export const SOUND_KEY = 'buried.sound';
export const MASTER_VOLUME = 0.4;
/** A sound's own gain under the master (1 when not listed). */
export const SOUND_GAIN: Partial<Record<SoundName, number>> = { earth: 0.35 };
/** The same sound cannot start again this soon (ms). */
export const REPEAT_MS = 1200;
/** At most this many sounds play at once. */
export const MAX_PLAYING = 2;

/** On by default; off by default under reduced motion; a stored choice wins either way. Pure. */
export function soundDefault(stored: string | null, reducedMotion: boolean): boolean {
  if (stored === 'on') return true;
  if (stored === 'off') return false;
  return !reducedMotion;
}

/** `sessionStorage` key: the visitor has pressed something during this visit (session 061). */
export const PRESSED_KEY = 'buried.pressed';
/** `sessionStorage` key: the watchman's sound has been asked for in this visit (session 063). */
export const GHOST_KEY = 'buried.ghost';
/** A sound the browser refused on a fresh load is played on the next press only if that comes this soon (ms). */
export const QUEUE_MS = 1500;
/** How long a fresh load waits to see whether the browser lets its audio start before it queues the sound (ms). */
const RESUME_WAIT_MS = 120;

/** Whether a sound may be tried: on, and either pressed on this page or pressed earlier in the visit. Pure. */
export const mayTry = (on: boolean, pressedHere: boolean, pressedThisVisit: boolean): boolean => on && (pressedHere || pressedThisVisit);

/** Whether a queued sound still plays on a press at `pressAt`. Pure. */
export const queuedPlays = (queuedAt: number, pressAt: number): boolean => pressAt >= queuedAt && pressAt - queuedAt <= QUEUE_MS;

/**
 * The limiter: `admit` says whether a sound may start now and, if so, counts it as playing until `release`. A sound
 * is refused when the same one started less than `REPEAT_MS` ago, or when `MAX_PLAYING` are already playing.
 */
export class Limiter {
  private last = new Map<SoundName, number>();
  private playing = 0;

  admit(name: SoundName, now: number): boolean {
    const at = this.last.get(name);
    if (at !== undefined && now - at < REPEAT_MS) return false;
    if (this.playing >= MAX_PLAYING) return false;
    this.last.set(name, now);
    this.playing += 1;
    return true;
  }

  release(): void {
    this.playing = Math.max(0, this.playing - 1);
  }
}

type Hooks = { __buriedSounds?: string[]; __buriedSoundPlay?: unknown };

function safeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function sessionFlag(win: Window | null): Storage | null {
  try {
    return win ? win.sessionStorage : null;
  } catch {
    return null;
  }
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export class Sound {
  private on: boolean;
  private unlocked = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<SoundName, Promise<AudioBuffer | null>>();
  private listeners = new Set<() => void>();
  /** Pressed earlier in this visit (another page load): sounds are tried, and queued if the browser refuses. */
  private visited: boolean;
  private queued: { name: SoundName; at: number } | null = null;
  private limiter = new Limiter();

  constructor(private readonly win: (Window & Hooks) | null) {
    this.on = soundDefault(this.read(), win ? reducedMotion() : true);
    this.visited = sessionFlag(win)?.getItem(PRESSED_KEY) === '1';
    if (win) {
      const unlock = () => {
        this.unlocked = true;
        try {
          sessionFlag(win)?.setItem(PRESSED_KEY, '1');
        } catch {
          // Without storage the next load waits for its own press.
        }
        win.removeEventListener('pointerdown', unlock, true);
        win.removeEventListener('keydown', unlock, true);
        const q = this.queued;
        this.queued = null;
        if (q && queuedPlays(q.at, this.now())) this.start(q.name);
      };
      win.addEventListener('pointerdown', unlock, true);
      win.addEventListener('keydown', unlock, true);
    }
  }

  private now(): number {
    return Date.now();
  }

  private read(): string | null {
    try {
      return safeStorage()?.getItem(SOUND_KEY) ?? null;
    } catch {
      return null;
    }
  }

  private webdriver(): boolean {
    return typeof navigator !== 'undefined' && navigator.webdriver === true;
  }

  private record(name: SoundName): void {
    if (!this.win || !this.webdriver()) return;
    (this.win.__buriedSounds ??= []).push(name);
  }

  /** Whether a sound may be heard, or at least tried, now. */
  private audible(): boolean {
    if (!this.win || !mayTry(this.on, this.unlocked, this.visited)) return false;
    if (this.webdriver() && this.win.__buriedSoundPlay !== true) return false;
    return true;
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = (this.win as unknown as { AudioContext?: typeof AudioContext } | null)?.AudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = MASTER_VOLUME;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private buffer(name: SoundName): Promise<AudioBuffer | null> {
    const ctx = this.context();
    if (!ctx) return Promise.resolve(null);
    let p = this.buffers.get(name);
    if (!p) {
      p = fetch(`${SOUND_DIR}/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((bytes) => ctx.decodeAudioData(bytes))
        .catch(() => null);
      this.buffers.set(name, p);
    }
    return p;
  }

  isOn(): boolean {
    return this.on;
  }

  setOn(on: boolean): void {
    this.on = on;
    try {
      safeStorage()?.setItem(SOUND_KEY, on ? 'on' : 'off');
    } catch {
      // The choice lasts for this page only.
    }
    for (const l of this.listeners) l();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * One short effect. Before any press in this visit, or while sound is off, it is not heard (and not kept). On a
   * fresh load after a press earlier in the visit it is tried; if the browser does not let the audio start, it is
   * queued and plays on the next press if that comes within `QUEUE_MS`, otherwise it is dropped.
   */
  play(name: SoundName): void {
    this.record(name);
    if (!this.audible()) return;
    if (this.unlocked) {
      this.start(name);
      return;
    }
    const ctx = this.context();
    if (!ctx) return;
    const at = this.now();
    let settled = false;
    const decide = () => {
      if (settled) return;
      settled = true;
      if (ctx.state === 'running') this.start(name);
      else if (!this.unlocked) this.queued = { name, at };
    };
    try {
      void ctx.resume().then(decide, decide);
    } catch {
      // Ignored.
    }
    this.win?.setTimeout(decide, RESUME_WAIT_MS);
  }

  /**
   * A sound asked for once per visit (the watchman's, session 063), remembered in `sessionStorage` under `key`. It is
   * asked for only when it may be tried (sound on, and a press on this page or earlier in the visit), so a first page
   * with no press does not use up the visit's one sound.
   */
  playOncePerVisit(name: SoundName, key: string): void {
    const store = sessionFlag(this.win);
    if (store?.getItem(key) === '1') return;
    if (!mayTry(this.on, this.unlocked, this.visited)) return;
    try {
      store?.setItem(key, '1');
    } catch {
      // Without storage it is once per page load.
    }
    this.play(name);
  }

  private start(name: SoundName): void {
    if (!this.audible()) return;
    void this.buffer(name).then((b) => {
      const ctx = this.ctx;
      if (!b || !ctx || !this.master || !this.audible()) return;
      if (!this.limiter.admit(name, this.now())) return;
      try {
        void ctx.resume();
        const src = ctx.createBufferSource();
        src.buffer = b;
        const gain = SOUND_GAIN[name];
        if (gain !== undefined) {
          const g = ctx.createGain();
          g.gain.value = gain;
          g.connect(this.master);
          src.connect(g);
        } else src.connect(this.master);
        src.onended = () => this.limiter.release();
        src.start();
      } catch {
        this.limiter.release();
      }
    });
  }
}

/** The page's one player. */
export const sound = new Sound(typeof window !== 'undefined' ? (window as Window & Hooks) : null);

/**
 * Sound (spec 08 requirement 18). One module owns playback: Web Audio, files fetched on first use, every failure
 * ignored. Sound is decoration (product.md rule 20): nothing plays before the visitor's first click, tap or key press on
 * the page, and no sound stands for a finding.
 *
 * In an automated browser (`navigator.webdriver`) every request is recorded in `window.__buriedSounds`, and nothing
 * plays unless the test sets `window.__buriedSoundPlay = true`. For a real visitor neither hook does anything.
 */

export type SoundName = 'flare' | 'rope' | 'paper' | 'thud' | 'stamp' | 'ghost';
export const SOUND_DIR = '/lotcheck/sound';
export const SOUND_KEY = 'buried.sound';
export const MASTER_VOLUME = 0.5;
/** The rope is silent below this speed (marks per second, as the dig reports it from 0 to 1). */
const ROPE_SILENT = 0.03;

/** On by default; off by default under reduced motion; a stored choice wins either way. Pure. */
export function soundDefault(stored: string | null, reducedMotion: boolean): boolean {
  if (stored === 'on') return true;
  if (stored === 'off') return false;
  return !reducedMotion;
}

/** `sessionStorage` key: the visitor has pressed something during this visit (session 061). */
export const PRESSED_KEY = 'buried.pressed';
/** A sound the browser refused on a fresh load is played on the next press only if that comes this soon (ms). */
export const QUEUE_MS = 1500;
/** How long a fresh load waits to see whether the browser lets its audio start before it queues the sound (ms). */
const RESUME_WAIT_MS = 120;
/** The map's lit lots make their hover sound at most this often (ms). */
export const HOVER_MS = 600;

/** Whether a sound may be tried: on, and either pressed on this page or pressed earlier in the visit. Pure. */
export const mayTry = (on: boolean, pressedHere: boolean, pressedThisVisit: boolean): boolean => on && (pressedHere || pressedThisVisit);

/** Whether a queued sound still plays on a press at `pressAt`. Pure. */
export const queuedPlays = (queuedAt: number, pressAt: number): boolean => pressAt >= queuedAt && pressAt - queuedAt <= QUEUE_MS;

/** Whether a throttled sound may play again. Pure. */
export const throttleOk = (last: number | null, now: number, gapMs: number): boolean => last === null || now - last >= gapMs;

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
  private ropeSource: AudioBufferSourceNode | null = null;
  private ropeGain: GainNode | null = null;
  private ropeMoving = false;
  private listeners = new Set<() => void>();
  /** Pressed earlier in this visit (another page load): sounds are tried, and queued if the browser refuses. */
  private visited: boolean;
  private queued: { name: Exclude<SoundName, 'rope'>; at: number } | null = null;
  private lastHover: number | null = null;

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
    if (!on) this.stopRope();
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
  play(name: Exclude<SoundName, 'rope'>): void {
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

  /** The map's hover sound on a lit lot (session 061): `paper`, at most once per `HOVER_MS`. */
  hover(): void {
    const now = this.now();
    if (!throttleOk(this.lastHover, now, HOVER_MS)) return;
    this.lastHover = now;
    this.play('paper');
  }

  private start(name: Exclude<SoundName, 'rope'>): void {
    if (!this.audible()) return;
    void this.buffer(name).then((b) => {
      const ctx = this.ctx;
      if (!b || !ctx || !this.master || !this.audible()) return;
      try {
        void ctx.resume();
        const src = ctx.createBufferSource();
        src.buffer = b;
        src.connect(this.master);
        src.start();
      } catch {
        // Ignored: sound is decoration.
      }
    });
  }

  /** The rope's creak while the lantern moves: `speed` 0 to 1 sets its volume; 0 is silent. */
  rope(speed: number): void {
    const moving = speed > ROPE_SILENT;
    if (moving && !this.ropeMoving) this.record('rope');
    this.ropeMoving = moving;
    if (!moving) {
      if (this.ropeGain && this.ctx) this.ropeGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      return;
    }
    if (!this.audible()) return;
    if (!this.ropeSource) {
      void this.buffer('rope').then((b) => {
        const ctx = this.ctx;
        if (!b || !ctx || !this.master || this.ropeSource || !this.audible()) return;
        try {
          void ctx.resume();
          this.ropeGain = ctx.createGain();
          this.ropeGain.gain.value = 0;
          this.ropeGain.connect(this.master);
          const src = ctx.createBufferSource();
          src.buffer = b;
          src.loop = true;
          src.connect(this.ropeGain);
          src.start();
          this.ropeSource = src;
        } catch {
          // Ignored.
        }
      });
      return;
    }
    if (this.ropeGain && this.ctx) this.ropeGain.gain.setTargetAtTime(Math.min(1, speed) * 0.8, this.ctx.currentTime, 0.08);
  }

  private stopRope(): void {
    try {
      this.ropeSource?.stop();
    } catch {
      // Ignored.
    }
    this.ropeSource = null;
    this.ropeGain = null;
  }
}

/** The page's one player. */
export const sound = new Sound(typeof window !== 'undefined' ? (window as Window & Hooks) : null);

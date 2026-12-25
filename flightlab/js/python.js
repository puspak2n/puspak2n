// Runs pilot programs. Each run gets a brand-new Python in its own Web Worker;
// a program that never ends is stopped by ending the worker.

const RUN_LIMIT_MS = 6000;
const LOAD_LIMIT_MS = 30000;

export class Python {
  constructor() {
    this.useWorker = typeof Worker !== 'undefined';
    this.spare = null;
    this.warm();
  }

  /** Start loading the next interpreter so Fly feels instant. */
  warm() {
    if (!this.useWorker || this.spare) return;
    try {
      const worker = new Worker(new URL('./pyworker.js', import.meta.url), { type: 'module' });
      const ready = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Python took too long to load')), LOAD_LIMIT_MS);
        worker.addEventListener('message', (e) => {
          if (e.data.type === 'ready') { clearTimeout(timer); resolve(); }
          if (e.data.type === 'failed') { clearTimeout(timer); reject(new Error(e.data.message)); }
        });
        worker.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error(e.message || 'worker failed')); });
      });
      ready.catch(() => {});
      this.spare = { worker, ready };
    } catch {
      this.useWorker = false;
    }
  }

  /**
   * Run a program. onEvent receives { type: 'stdout', text } and
   * { type: 'flight', result } in the order they happen.
   * Resolves to { ok, vars } or { ok: false, error }.
   */
  async run(code, config, onEvent) {
    if (this.useWorker) {
      this.warm();
      const { worker, ready } = this.spare;
      this.spare = null;
      try {
        await ready;
      } catch {
        worker.terminate();
        this.useWorker = false; // e.g. module workers are not supported here
      }
      if (this.useWorker) {
        const outcome = await new Promise((resolve) => {
          const timer = setTimeout(() => resolve({ ok: false, error: { type: 'Timeout' } }), RUN_LIMIT_MS);
          worker.onmessage = (e) => {
            if (e.data.type === 'done') { clearTimeout(timer); resolve(e.data.outcome); }
            else onEvent(e.data);
          };
          worker.onerror = () => { clearTimeout(timer); resolve({ ok: false, error: { type: 'Crash', message: 'The flight computer stopped.' } }); };
          worker.postMessage({ type: 'run', code, config });
        });
        worker.terminate();
        this.warm();
        return outcome;
      }
    }
    // Fallback: same runner on the main thread (no protection from endless loops).
    try {
      const { createRunner } = await import('./pyrunner.js');
      const run = await createRunner();
      return run(code, config, onEvent);
    } catch (err) {
      return { ok: false, error: { type: 'LoadError', message: String(err && err.message ? err.message : err) } };
    }
  }

  stop() {
    if (this.spare) { this.spare.worker.terminate(); this.spare = null; }
  }
}

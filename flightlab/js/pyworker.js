// Web Worker wrapper around pyrunner.js. One worker runs one program and is
// then thrown away, so every run starts with a clean Python.
import { createRunner } from './pyrunner.js';

let runner = null;
createRunner().then(
  (run) => { runner = run; postMessage({ type: 'ready' }); },
  (err) => postMessage({ type: 'failed', message: String(err) }),
);

onmessage = (e) => {
  if (e.data.type !== 'run' || !runner) return;
  const outcome = runner(e.data.code, e.data.config, (event) => postMessage(event));
  postMessage({ type: 'done', outcome });
};

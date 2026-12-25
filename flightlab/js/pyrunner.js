// Runs a pilot's Python program with MicroPython and connects it to the
// flight simulator. Used inside a Web Worker (pyworker.js) so that a loop
// that never ends cannot freeze the page; it also works on the main thread.

import { loadMicroPython } from '../vendor/micropython.mjs';
import { simulate } from './physics.js';

const PRELUDE = `
import _fl, json

class FlightLabError(Exception):
    pass

def _is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)

def _show(v):
    if isinstance(v, str):
        return 'the text "' + v + '"'
    return str(v)

class Plane:
    def __init__(self, settings):
        object.__setattr__(self, '_settings', settings)
        for name in settings:
            object.__setattr__(self, name, settings[name]['value'])
        for name in ('color', 'style', 'paper'):
            object.__setattr__(self, name, _cfg['look'][name])

    def __setattr__(self, name, value):
        settings = self._settings
        if name == 'colour':
            name = 'color'
        if name in ('color', 'style', 'paper'):
            if not isinstance(value, str):
                raise FlightLabError('look-not-text|' + name + '|' + _show(value))
            if value.lower() not in _cfg['looks'][name]:
                raise FlightLabError('unknown-look|' + name + '|' + value)
            locks = _cfg.get('lookLocks', {}).get(name, {})
            if value.lower() in locks:
                raise FlightLabError('needs-stars|' + value.lower() + '|' + locks[value.lower()])
            object.__setattr__(self, name, value.lower())
            return
        if name not in settings:
            raise FlightLabError('unknown-setting|' + name)
        rule = settings[name]
        if rule['locked']:
            raise FlightLabError('locked-setting|' + name)
        if not _is_number(value):
            raise FlightLabError('not-a-number|plane.' + name + '|' + _show(value))
        if value > rule['max']:
            raise FlightLabError('too-high|plane.' + name + '|' + str(value) + '|' + rule['tooHigh'])
        if value < rule['min']:
            raise FlightLabError('too-low|plane.' + name + '|' + str(value) + '|' + rule['tooLow'])
        object.__setattr__(self, name, value)

    def __getattr__(self, name):
        raise FlightLabError('unknown-setting|' + name)

    def __repr__(self):
        parts = []
        for name in self._settings:
            if not self._settings[name]['locked']:
                parts.append(name + '=' + str(getattr(self, name)))
        return 'Plane(' + ', '.join(parts) + ')'

_cfg = json.loads(_fl.config())
plane = Plane(_cfg['settings'])
_throws = [0]

def _part(name, fallback):
    # A setting this copy of the game may not know yet (when a device has
    # mixed old and new files): fly without it rather than stop the pilot.
    return getattr(plane, name) if name in plane._settings else fallback

def _check_throw(name, value):
    rule = _cfg['throw'][name]
    if not _is_number(value):
        raise FlightLabError('not-a-number|' + name + '|' + _show(value))
    if value > rule['max']:
        raise FlightLabError('too-high|' + name + '|' + str(value) + '|' + rule['tooHigh'])
    if value < rule['min']:
        raise FlightLabError('too-low|' + name + '|' + str(value) + '|' + rule['tooLow'])

def throw(speed=10, angle=0):
    _check_throw('speed', speed)
    _check_throw('angle', angle)
    if _throws[0] >= _cfg['maxThrows']:
        raise FlightLabError('too-many-throws|' + str(_cfg['maxThrows']))
    _throws[0] += 1
    return _fl.fly(speed, angle, plane.wingspan, plane.length, plane.nose_clips, plane.elevator, plane.color, plane.style, plane.paper, 0, _part('motor', 0), _part('battery', 1))

def place(name):
    box = _cfg.get('sandbox')
    if not box:
        raise FlightLabError('playground-only|place')
    if not isinstance(name, str):
        raise FlightLabError('look-not-text|place|' + _show(name))
    if name.lower() not in box['all']:
        raise FlightLabError('unknown-place|' + name)
    if name.lower() not in box['open']:
        raise FlightLabError('locked-place|' + name.lower())

def wind(speed=0):
    box = _cfg.get('sandbox')
    if not box:
        raise FlightLabError('playground-only|wind')
    if not _is_number(speed):
        raise FlightLabError('not-a-number|wind|' + _show(speed))
    if 'backyard' not in box['open']:
        raise FlightLabError('locked-place|backyard')
    if box['place'] not in ('backyard', 'football'):
        raise FlightLabError('wind-indoors')
    if speed > 7:
        raise FlightLabError('too-high|wind|' + str(speed) + '|A paper plane cannot fly in wind stronger than 7.')
    if speed < -7:
        raise FlightLabError('too-low|wind|' + str(speed) + '|A paper plane cannot fly in wind stronger than 7.')

def height(feet=4):
    box = _cfg.get('sandbox')
    if not box:
        raise FlightLabError('playground-only|height')
    if not _is_number(feet):
        raise FlightLabError('not-a-number|height|' + _show(feet))
    if 'gym' not in box['open']:
        raise FlightLabError('locked-place|gym')
    if feet > 12:
        raise FlightLabError('too-high|height|' + str(feet) + '|The tallest platform is 12 feet.')
    if feet < 4:
        raise FlightLabError('too-low|height|' + str(feet) + '|Your hand is 4 feet up when you stand on the ground.')

def launch(pull=6, angle=0):
    if not _cfg.get('launcher'):
        raise FlightLabError('locked-launcher')
    if not _is_number(pull):
        raise FlightLabError('not-a-number|pull|' + _show(pull))
    if pull > 12:
        raise FlightLabError('too-high|pull|' + str(pull) + '|The rubber band stretches 12 inches at most.')
    if pull > _cfg.get('pullMax', 12):
        raise FlightLabError('too-high|pull|' + str(pull) + '|' + _cfg.get('pullNeed', ''))
    if pull < 1:
        raise FlightLabError('too-low|pull|' + str(pull) + '|Pull the band back at least 1 inch.')
    _check_throw('angle', angle)
    if _throws[0] >= _cfg['maxThrows']:
        raise FlightLabError('too-many-throws|' + str(_cfg['maxThrows']))
    _throws[0] += 1
    return _fl.fly(pull * 5, angle, plane.wingspan, plane.length, plane.nose_clips, plane.elevator, plane.color, plane.style, plane.paper, pull, _part('motor', 0), _part('battery', 1))

def _no_input(*args):
    raise FlightLabError('no-input')

def _simple(v):
    return isinstance(v, (int, float, str, bool))

def _run(src):
    g = {'plane': plane, 'throw': throw, 'input': _no_input, 'place': place, 'wind': wind, 'height': height, 'launch': launch, '__name__': '__main__'}
    exec(compile(src, 'main.py', 'exec'), g)
    keep = {}
    for k in g:
        v = g[k]
        if k[0] == '_' or k in ('input', 'place', 'wind', 'height', 'launch'):
            continue
        if _simple(v):
            keep[k] = v
        elif isinstance(v, (list, tuple)) and len(v) <= 50 and all(_simple(i) for i in v):
            keep[k] = list(v)
    _fl.report(json.dumps(keep))
`;

/** Load a fresh interpreter. Resolves to a function that runs one program. */
export async function createRunner() {
  let emit = () => {};
  let cfg = null;
  let throwCount = 0;
  let lines = 0;
  let vars = {};

  const mp = await loadMicroPython({
    linebuffer: true,
    stdout: (line) => {
      lines += 1;
      if (lines <= 200) emit({ type: 'stdout', text: line });
      else if (lines === 201) emit({ type: 'stdout', text: '… (more lines hidden)' });
    },
    stderr: () => {},
  });

  mp.registerJsModule('_fl', {
    config: () => JSON.stringify(cfg),
    fly: (speed, angle, wingspan, length, noseClips, elevator, color, style, paper, pull, motor, battery) => {
      throwCount += 1;
      const result = simulate(
        { wingspan, length, noseClips, elevator, style: style || 'dart', motor: motor || 0, battery: battery || 1 },
        { speed, angle, height: cfg.launchHeight },
        cfg.arena,
        { wobble: cfg.wobble, seed: (cfg.seed + throwCount * 7919) >>> 0, precision: cfg.precision },
      );
      result.look = { color: color || 'white', style: style || 'dart', paper: paper || 'plain' };
      if (pull) result.launch.pull = pull;   // fired from the launcher, not thrown
      emit({ type: 'flight', result });
      return result.distance;
    },
    report: (json) => { vars = JSON.parse(json); },
  });

  return function run(code, config, onEvent) {
    emit = onEvent;
    cfg = config;
    throwCount = 0;
    lines = 0;
    vars = {};
    try {
      mp.runPython(PRELUDE);
      mp.globals.set('_src', code);
      mp.runPython('_run(_src)');
      return { ok: true, vars };
    } catch (err) {
      return { ok: false, error: parsePythonError(err) };
    }
  };
}

/** Pull the error type, text and the pilot's line number out of a traceback. */
export function parsePythonError(err) {
  const text = String(err && err.message ? err.message : err);
  const rows = text.trim().split('\n');
  const lastRow = rows[rows.length - 1] || '';
  const m = /^(\w+):\s?(.*)$/.exec(lastRow);
  let line = null;
  for (const row of rows) {
    const f = /File "main\.py", line (\d+)/.exec(row);
    if (f) line = Number(f[1]);
  }
  return {
    type: (err && err.type) || (m ? m[1] : 'Error'),
    message: m ? m[2] : lastRow,
    line,
    raw: lastRow,
  };
}

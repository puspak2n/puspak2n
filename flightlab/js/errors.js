// Turns a Python error into words an eight-year-old can act on. The real
// Python message is always kept and shown underneath, so pilots learn the
// proper names too.

const WORDS = ['throw', 'plane', 'print', 'speed', 'angle', 'range', 'round', 'for', 'if', 'else', 'while', 'def', 'return', 'True', 'False', 'in'];
const SETTINGS = ['wingspan', 'length', 'color', 'style', 'paper', 'nose_clips', 'elevator', 'motor', 'battery'];
const COLORS = ['white', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'black'];
const OPS = { __add__: '+', __sub__: '-', __mul__: '*', __truediv__: '/', __floordiv__: '//', __mod__: '%', __lt__: '<', __gt__: '>', __le__: '<=', __ge__: '>=' };
const KINDS = { str: 'text', int: 'a number', float: 'a number', NoneType: 'nothing', list: 'a list', bool: 'True or False', function: 'a function' };

/** Edit distance where swapping two neighbouring letters ("rde" for "red") counts as one slip. */
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** The closest known word, if it is close enough to be a likely typo. */
export function closest(word, candidates) {
  let best = null, bestScore = Infinity;
  for (const c of candidates) {
    if (c === word) continue;
    const d = distance(word.toLowerCase(), c.toLowerCase());
    if (d < bestScore) { best = c; bestScore = d; }
  }
  const allowed = word.length <= 4 ? 1 : word.length <= 8 ? 2 : 3;
  return bestScore <= allowed ? best : null;
}

/** Names the pilot made in their own code: x = ..., def x, for x in ... */
function namesIn(code) {
  const names = new Set();
  for (const m of code.matchAll(/^\s*([A-Za-z_]\w*)\s*=(?!=)/gm)) names.add(m[1]);
  for (const m of code.matchAll(/^\s*def\s+([A-Za-z_]\w*)/gm)) names.add(m[1]);
  for (const m of code.matchAll(/^\s*for\s+([A-Za-z_]\w*)\s+in/gm)) names.add(m[1]);
  return [...names];
}

/** Remove text in quotes and comments so brackets inside them are not counted. */
function stripLine(line) {
  let out = '', quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '#') break;
    out += ch;
  }
  return { text: out, openQuote: quote };
}

function bracketProblem(lines) {
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (let n = 0; n < lines.length; n++) {
    for (const ch of stripLine(lines[n]).text) {
      if ('([{'.includes(ch)) stack.push({ ch, line: n + 1 });
      else if (pairs[ch]) {
        const top = stack.pop();
        if (!top || top.ch !== pairs[ch]) return { line: n + 1, text: `Line ${n + 1} has a ${ch} with no matching ${pairs[ch]} before it.` };
      }
    }
  }
  if (stack.length) {
    const open = stack[stack.length - 1];
    const close = { '(': ')', '[': ']', '{': '}' }[open.ch];
    return { line: open.line, text: `Line ${open.line} opens a ${open.ch} but never closes it. Add a ${close} at the end.` };
  }
  return null;
}

function explainSyntax(error, lines) {
  // An unfinished piece of text swallows the brackets after it, so look for
  // that before counting brackets.
  for (let i = 0; i < lines.length; i++) {
    const quote = stripLine(lines[i]).openQuote;
    if (quote && !lines[i].includes(quote.repeat(3))) {
      return { line: i + 1, text: `Line ${i + 1} starts some text with a quote mark but never ends it. Add another ${quote} where the text stops.` };
    }
  }
  const brackets = bracketProblem(lines);
  if (brackets) return brackets;

  let n = error.line || 1;
  // Python sometimes points at the line after the real mistake.
  while (n > 1 && !(lines[n - 1] || '').trim()) n--;
  for (const candidate of [n, n - 1]) {
    const line = lines[candidate - 1];
    if (line === undefined) continue;
    const { text } = stripLine(line);
    const trimmed = text.trim();
    if (/[“”‘’]/.test(line)) return { line: candidate, text: `Line ${candidate} has curly quotes. Python needs straight ones: " "` };
    const cap = /^(For|If|Else|Elif|While|Def|Return|Print)\b/.exec(trimmed);
    if (cap) return { line: candidate, text: `Python words are all lowercase. On line ${candidate}, write ${cap[1].toLowerCase()} instead of ${cap[1]}.` };
    if (/^(if|elif|else|for|while|def)\b/.test(trimmed) && !trimmed.endsWith(':')) {
      return { line: candidate, text: `Line ${candidate} needs a colon : at the very end.` };
    }
    if (/^(if|elif|while)\b[^=!<>]*[^=!<>]=[^=]/.test(trimmed)) {
      return { line: candidate, text: `To ask "are these equal?" use two equals signs: ==. One = means "store this value".` };
    }
    if (/\w\s*=\s*-?[\w.]+\s+\w+\s*=/.test(trimmed) && /\(/.test(trimmed)) {
      return { line: candidate, text: `Line ${candidate} is missing a comma between two settings. Write them like this: throw(speed=10, angle=5)` };
    }
    if (/\d\s+\d/.test(trimmed)) return { line: candidate, text: `Line ${candidate} has two numbers side by side. Is a comma or a math sign missing between them?` };
  }
  const prev = (lines[n - 2] || '').trim();
  const here = lines[n - 1] || '';
  if (prev.endsWith(':') && !/^\s+/.test(here)) {
    return { line: n, text: `Line ${n} belongs to the line above it, so it must be pushed in. Put 4 spaces in front of it.` };
  }
  return { line: n, text: `Python cannot read line ${n}. Look for a missing bracket, comma or colon, or a spelling slip.` };
}

function explainLab(code, parts) {
  switch (code) {
    case 'unknown-setting': {
      const guess = closest(parts[0], SETTINGS);
      return `The plane has no setting called ${parts[0]}.` + (guess ? ` Did you mean ${guess}?` : ' Its settings are style, paper, color, wingspan and length.');
    }
    case 'unknown-look': {
      const lists = { color: COLORS, style: ['dart', 'jet', 'glider', 'shuttle', 'hybrid'], paper: ['plain', 'lined', 'grid'] };
      const guess = closest(parts[1], lists[parts[0]]);
      return `Flight Lab has no ${parts[0]} called ${parts[1]}.` + (guess ? ` Did you mean ${guess}?` : ` Try ${lists[parts[0]].join(', ')}.`);
    }
    case 'look-not-text':
      return `plane.${parts[0]} is a word, so it needs quotes, like plane.${parts[0]} = "${parts[0] === 'style' ? 'jet' : parts[0] === 'paper' ? 'lined' : 'red'}". You gave it ${parts[1]}.`;
    case 'playground-only':
      return `${parts[0]}( ) only works in the Playground.`;
    case 'unknown-place':
      return `There is no place called ${parts[0]}. The places are hallway, gym, backyard and football.`;
    case 'locked-place':
      return `The ${parts[0]} part of the Playground is still locked. Finish the ${parts[0][0].toUpperCase() + parts[0].slice(1)} world to open it.`;
    case 'locked-launcher':
      return 'The launcher is still locked. Finish the Hallway world to open it in the Playground.';
    case 'needs-stars':
      return `${parts[0]} is still locked in the Playground. ${parts[1]}`;
    case 'wind-indoors':
      return 'There is no wind indoors. Use place("backyard") or place("football") first, then wind( ).';
    case 'locked-setting':
      return `plane.${parts[0]} is still locked. You will unlock it in a later world.`;
    case 'not-a-number':
      return `${parts[0]} needs a number, like 6. You gave it ${parts[1]}.`;
    case 'too-high':
      return `${parts[0]} = ${parts[1]} is too big. ${parts[2]}`;
    case 'too-low':
      return `${parts[0]} = ${parts[1]} is too small. ${parts[2]}`;
    case 'too-many-throws':
      return `That is a lot of throws! One program can throw up to ${parts[0]} times.`;
    case 'no-input':
      return 'input( ) does not work in Flight Lab. Put your numbers right in the code.';
    default:
      return parts.join(' ');
  }
}

/**
 * error: { type, message, line, raw } from the runner, or { type: 'Timeout' }.
 * Returns { line, text, raw } where raw is the real Python message (or null).
 */
export function explain(error, code) {
  const lines = code.split('\n');
  const n = error.line;
  const at = n ? `Line ${n}: ` : '';
  const msg = error.message || '';
  const known = [...WORDS, ...namesIn(code)];
  let m;

  if (error.type === 'Timeout') {
    return { line: null, text: 'Your program ran for a long time, so it was stopped. Is there a loop that never ends?', raw: null };
  }
  if (error.type === 'FlightLabError') {
    const [codeName, ...parts] = msg.split('|');
    return { line: n, text: at + explainLab(codeName, parts), raw: null };
  }
  if (error.type === 'SyntaxError' || error.type === 'IndentationError') {
    if (error.type === 'IndentationError' && !bracketProblem(lines)) {
      const text = /unexpected indent/.test(msg)
        ? `Line ${n} starts with extra spaces. Only lines inside a loop, an if, or a function are pushed in.`
        : `The spaces at the start of line ${n} do not match the lines above it. Use 4 spaces for each step in.`;
      return { line: n, text, raw: error.raw };
    }
    const found = explainSyntax(error, lines);
    return { line: found.line, text: found.text, raw: error.raw };
  }
  if (error.type === 'NameError' && (m = /name '(.+)' isn't defined/.exec(msg))) {
    const word = m[1];
    const guess = closest(word, known);
    let text = `${at}Python does not know the word ${word}.`;
    if (guess) text += ` Did you mean ${guess}?`;
    else text += ` If it is a variable, make it first, like ${word} = 5. If it is text, put quotes around it.`;
    return { line: n, text, raw: error.raw };
  }
  if (error.type === 'TypeError') {
    if ((m = /unexpected keyword argument '(.+)'/.exec(msg))) {
      const guess = closest(m[1], ['speed', 'angle']);
      return { line: n, text: `${at}There is no setting called ${m[1]} here.` + (guess ? ` Did you mean ${guess}?` : ' throw( ) takes speed and angle.'), raw: error.raw };
    }
    if ((m = /unsupported types for (\w+): '(\w+)', '(\w+)'/.exec(msg))) {
      const op = OPS[m[1]] || m[1];
      const a = KINDS[m[2]] || m[2], b = KINDS[m[3]] || m[3];
      let text = `${at}Python cannot use ${op} with ${a} and ${b}.`;
      if (m[2] === 'str' || m[3] === 'str') text += ' To show text and a number together, use a comma: print("It flew", d)';
      if (m[2] === 'NoneType' || m[3] === 'NoneType') text += ' One of these has no value yet.';
      return { line: n, text, raw: error.raw };
    }
    if ((m = /(\w+)\(\) takes (\d+) positional arguments? but (\d+) (?:was|were) given/.exec(msg))) {
      return { line: n, text: `${at}${m[1]}( ) takes ${m[2]} values, but you gave it ${m[3]}.`, raw: error.raw };
    }
    if ((m = /'(\w+)' object isn't callable/.exec(msg))) {
      return { line: n, text: `${at}You put brackets ( ) after something that is not a function. It is ${KINDS[m[1]] || m[1]}.`, raw: error.raw };
    }
  }
  if (error.type === 'ZeroDivisionError') {
    return { line: n, text: `${at}You cannot divide by zero. Check the number after the / sign.`, raw: error.raw };
  }
  if (error.type === 'AttributeError' && (m = /'(\w+)' object has no attribute '(\w+)'/.exec(msg))) {
    return { line: n, text: `${at}${KINDS[m[1]] || m[1]} does not have anything called ${m[2]}. Check the word after the dot.`, raw: error.raw };
  }
  if (error.type === 'IndexError') {
    return { line: n, text: `${at}You asked for an item past the end of the list. Lists start counting at 0.`, raw: error.raw };
  }
  if (error.type === 'ImportError') {
    return { line: n, text: `${at}Flight Lab does not have that module. math and random are here if you need them.`, raw: error.raw };
  }
  return { line: n, text: `${at}Python hit a problem it could not get past.`, raw: error.raw || msg };
}

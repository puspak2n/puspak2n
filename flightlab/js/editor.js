// The flight computer's code editor: CodeMirror 6 with Python colours,
// 4-space indents, and a marker for the line Python tripped on.

import {
  EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection, Decoration,
  EditorState, StateField, StateEffect,
  defaultKeymap, history, historyKeymap, indentWithTab,
  indentUnit, indentOnInput, bracketMatching, syntaxHighlighting, HighlightStyle,
  closeBrackets, closeBracketsKeymap, python, tags,
} from '../vendor/codemirror.js';

const setErrorLine = StateEffect.define();

const errorLine = StateField.define({
  create: () => Decoration.none,
  update(marks, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setErrorLine)) {
        const n = effect.value;
        if (!n || n > tr.state.doc.lines) return Decoration.none;
        return Decoration.set([Decoration.line({ class: 'cm-error-line' }).range(tr.state.doc.line(n).from)]);
      }
    }
    return tr.docChanged ? Decoration.none : marks;
  },
  provide: (field) => EditorView.decorations.from(field),
});

// Numbers are the brightest thing on screen: they are what pilots change most.
const colours = HighlightStyle.define([
  { tag: tags.number, color: '#FFD24A', fontWeight: '700' },
  { tag: tags.string, color: '#8FE3A4' },
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.operatorKeyword], color: '#FF9B73', fontWeight: '700' },
  { tag: tags.comment, color: '#8795AE', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#7FD0FF' },
  { tag: tags.propertyName, color: '#C9B8FF' },
  { tag: [tags.bool, tags.null], color: '#FFD24A' },
  { tag: [tags.operator, tags.punctuation, tags.bracket], color: '#B9C6DC' },
  { tag: tags.variableName, color: '#F2F6FC' },
]);

const look = EditorView.theme({
  '&': { height: '100%', fontSize: '17px', color: '#F2F6FC', backgroundColor: 'transparent' },
  '.cm-scroller': { fontFamily: 'var(--font-code)', lineHeight: '1.6', overflow: 'auto' },
  '.cm-content': { caretColor: '#FFD24A', padding: '10px 0' },
  '.cm-gutters': { backgroundColor: 'transparent', color: '#6F7F9C', border: 'none', paddingLeft: '6px' },
  '.cm-lineNumbers .cm-gutterElement': { minWidth: '22px' },
  '.cm-activeLine': { backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#FFD24A', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(127, 208, 255, 0.28)' },
  '.cm-matchingBracket': { backgroundColor: 'rgba(255, 210, 74, 0.25)', outline: 'none' },
  '.cm-error-line': { backgroundColor: 'rgba(255, 106, 84, 0.24)', boxShadow: 'inset 4px 0 0 #FF6A54' },
}, { dark: true });

const straighten = (text) => text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

/** parent: element to fill. Returns { getCode, setCode, markError, focus, destroy }. */
export function createEditor(parent, { doc, onChange, onRun }) {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        lineNumbers(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        highlightActiveLine(),
        EditorView.lineWrapping,
        indentUnit.of('    '),
        EditorState.tabSize.of(4),
        python(),
        syntaxHighlighting(colours),
        errorLine,
        look,
        // Tablets like to "help" with curly quotes and capital letters. Python needs neither.
        EditorView.contentAttributes.of({
          autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Python code',
        }),
        EditorView.inputHandler.of((v, from, to, text) => {
          if (!/[“”‘’]/.test(text)) return false;
          const fixed = straighten(text);
          v.dispatch({ changes: { from, to, insert: fixed }, selection: { anchor: from + fixed.length }, userEvent: 'input.type' });
          return true;
        }),
        keymap.of([
          { key: 'Mod-Enter', run: () => { onRun && onRun(); return true; } },
          ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && onChange) onChange(update.state.doc.toString());
        }),
      ],
    }),
  });

  return {
    getCode: () => straighten(view.state.doc.toString()),
    setCode: (text) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }),
    markError: (line) => view.dispatch({ effects: setErrorLine.of(line) }),
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}

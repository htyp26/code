import React from 'react';

const PYTHON_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
  'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
  'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
  'while', 'with', 'yield',
]);

const PYTHON_BUILTINS = new Set([
  'abs', 'all', 'any', 'ascii', 'bin', 'bool', 'bytearray', 'bytes',
  'callable', 'chr', 'classmethod', 'compile', 'complex', 'delattr',
  'dict', 'dir', 'divmod', 'enumerate', 'eval', 'exec', 'filter',
  'float', 'format', 'frozenset', 'getattr', 'globals', 'hasattr',
  'hash', 'help', 'hex', 'id', 'input', 'int', 'isinstance',
  'issubclass', 'iter', 'len', 'list', 'locals', 'map', 'max',
  'memoryview', 'min', 'next', 'object', 'oct', 'open', 'ord', 'pow',
  'print', 'property', 'range', 'repr', 'reversed', 'round', 'set',
  'setattr', 'slice', 'sorted', 'staticmethod', 'str', 'sum', 'super',
  'tuple', 'type', 'vars', 'zip', 'copyright', 'credits', 'license',
]);

export interface HighlightToken {
  text: string;
  color: string;
}

/**
 * Tokenizes a Python string using authentic IDLE 3.8.7 syntax colors:
 * - Keywords: #FF7700 (orange)
 * - Strings: #00AA00 (green)
 * - Comments: #DD0000 (red)
 * - Builtins: #900090 (purple)
 * - Def / Class names: #0000FF (blue)
 */
export function tokenizePython(code: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  let i = 0;
  const n = code.length;
  let expectDefName = false;

  const pushToken = (text: string, color: string) => {
    if (!text) return;
    if (tokens.length > 0 && tokens[tokens.length - 1].color === color) {
      tokens[tokens.length - 1].text += text;
    } else {
      tokens.push({ text, color });
    }
  };

  while (i < n) {
    const ch = code[i];

    // Comments
    if (ch === '#') {
      let end = code.indexOf('\n', i);
      if (end === -1) end = n;
      pushToken(code.slice(i, end), '#DD0000');
      i = end;
      expectDefName = false;
      continue;
    }

    // String prefixes (f, r, u, b) + quote
    const isPrefix =
      (ch === 'f' || ch === 'F' || ch === 'r' || ch === 'R' || ch === 'u' || ch === 'U' || ch === 'b' || ch === 'B') &&
      i + 1 < n &&
      (code[i + 1] === '"' || code[i + 1] === "'");

    if (ch === '"' || ch === "'" || isPrefix) {
      const start = i;
      if (isPrefix) i++;
      const quote = code[i];
      const isTriple = code.slice(i, i + 3) === quote.repeat(3);
      i += isTriple ? 3 : 1;

      while (i < n) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (isTriple) {
          if (code.slice(i, i + 3) === quote.repeat(3)) {
            i += 3;
            break;
          }
          i++;
        } else {
          if (code[i] === quote || code[i] === '\n') {
            if (code[i] === quote) i++;
            break;
          }
          i++;
        }
      }
      pushToken(code.slice(start, i), '#00AA00');
      expectDefName = false;
      continue;
    }

    // Identifiers / Keywords / Builtins
    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      i++;
      while (i < n && /[a-zA-Z0-9_]/.test(code[i])) {
        i++;
      }
      const word = code.slice(start, i);
      if (expectDefName) {
        pushToken(word, '#0000FF');
        expectDefName = false;
      } else if (PYTHON_KEYWORDS.has(word)) {
        pushToken(word, '#FF7700');
        if (word === 'def' || word === 'class') {
          expectDefName = true;
        }
      } else if (PYTHON_BUILTINS.has(word)) {
        pushToken(word, '#900090');
      } else {
        pushToken(word, '#000000');
      }
      continue;
    }

    // Whitespace preserves expectDefName
    if (ch === ' ' || ch === '\t') {
      const start = i;
      while (i < n && (code[i] === ' ' || code[i] === '\t')) i++;
      pushToken(code.slice(start, i), '#000000');
      continue;
    }

    // Everything else (numbers, operators, punctuation, newlines)
    expectDefName = false;
    pushToken(ch, '#000000');
    i++;
  }

  return tokens;
}

export function renderPythonHighlighted(code: string): React.ReactNode {
  const tokens = tokenizePython(code);
  return tokens.map((tok, idx) =>
    React.createElement(
      'span',
      { key: idx, style: { color: tok.color } },
      tok.text
    )
  );
}

/**
 * Tokenizes HTML/CSS code cleanly for the student HTML editor.
 */
export function tokenizeHtml(code: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  let i = 0;
  const n = code.length;

  const pushToken = (text: string, color: string) => {
    if (!text) return;
    if (tokens.length > 0 && tokens[tokens.length - 1].color === color) {
      tokens[tokens.length - 1].text += text;
    } else {
      tokens.push({ text, color });
    }
  };

  while (i < n) {
    // HTML Comment <!-- ... -->
    if (code.startsWith('<!--', i)) {
      let end = code.indexOf('-->', i + 4);
      end = end === -1 ? n : end + 3;
      pushToken(code.slice(i, end), '#6B7280');
      i = end;
      continue;
    }

    // DOCTYPE
    if (code.slice(i, i + 9).toUpperCase() === '<!DOCTYPE') {
      let end = code.indexOf('>', i);
      end = end === -1 ? n : end + 1;
      pushToken(code.slice(i, end), '#7C3AED');
      i = end;
      continue;
    }

    // Tag <...>
    if (code[i] === '<') {
      pushToken('<', '#64748B');
      i++;
      if (i < n && code[i] === '/') {
        pushToken('/', '#64748B');
        i++;
      }
      // Tag name
      const nameStart = i;
      while (i < n && /[a-zA-Z0-9:-]/.test(code[i])) i++;
      if (i > nameStart) {
        pushToken(code.slice(nameStart, i), '#0369A1');
      }

      // Attributes until '>'
      while (i < n && code[i] !== '>') {
        const ch = code[i];
        if (ch === '"' || ch === "'") {
          const quote = ch;
          const sStart = i;
          i++;
          while (i < n && code[i] !== quote) i++;
          if (i < n) i++;
          pushToken(code.slice(sStart, i), '#15803D');
        } else if (/[a-zA-Z_-]/.test(ch)) {
          const aStart = i;
          while (i < n && /[a-zA-Z0-9_:-]/.test(code[i])) i++;
          pushToken(code.slice(aStart, i), '#9333EA');
        } else {
          pushToken(ch, '#64748B');
          i++;
        }
      }
      if (i < n && code[i] === '>') {
        pushToken('>', '#64748B');
        i++;
      }
      continue;
    }

    // Plain text outside tags
    const nextTag = code.indexOf('<', i);
    const end = nextTag === -1 ? n : nextTag;
    pushToken(code.slice(i, end), '#0F172A');
    i = end;
  }

  return tokens;
}

export function renderHtmlHighlighted(code: string): React.ReactNode {
  const tokens = tokenizeHtml(code);
  return tokens.map((tok, idx) =>
    React.createElement(
      'span',
      { key: idx, style: { color: tok.color } },
      tok.text
    )
  );
}

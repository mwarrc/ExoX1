/** Removes JSONC comments and trailing commas while preserving string contents. */
export function stripJsonComments(source: string): string {
  let output = '';
  let index = 0;
  let inString = false;
  let isEscaped = false;

  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];

    if (inString) {
      output += char;
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === '"') {
        inString = false;
      }
      index += 1;
      continue;
    }

    if (char === '"') {
      inString = true;
      output += char;
      index += 1;
      continue;
    }
    if (char === '/' && next === '/') {
      index = skipLineComment(source, index + 2);
      continue;
    }
    if (char === '/' && next === '*') {
      index = skipBlockComment(source, index + 2);
      continue;
    }
    if (char === ',' && isTrailingComma(source, index + 1)) {
      index += 1;
      continue;
    }

    output += char;
    index += 1;
  }

  return output;
}

function skipLineComment(source: string, start: number): number {
  let index = start;
  while (index < source.length && source[index] !== '\n') {
    index += 1;
  }
  return index;
}

function skipBlockComment(source: string, start: number): number {
  const end = source.indexOf('*/', start);
  return end === -1 ? source.length : end + 2;
}

function isTrailingComma(source: string, start: number): boolean {
  let index = start;
  while (index < source.length && /\s/u.test(source[index] ?? '')) {
    index += 1;
  }
  const following = source[index];
  return following === '}' || following === ']';
}

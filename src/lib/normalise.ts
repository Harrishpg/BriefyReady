export interface NormalisedWithMap {
  normalised: string;
  /**
   * Maps each character index in `normalised` back to its starting index
   * in the original input string.
   */
  indexMap: number[];
  /**
   * Maps each character index in `normalised` back to its exclusive end index
   * in the original input string.
   */
  endIndexMap: number[];
}

const CURLY_SINGLE_RE = /[\u2018\u2019\u201A\u201B\u2032]/g;
const CURLY_DOUBLE_RE = /[\u201C\u201D\u201E\u201F\u2033]/g;
const DASH_RE = /[\u2013\u2014]/g;
const WHITESPACE_RE = /\s/;

function normaliseChar(ch: string): string {
  if (CURLY_SINGLE_RE.test(ch)) {
    CURLY_SINGLE_RE.lastIndex = 0;
    return "'";
  }
  CURLY_SINGLE_RE.lastIndex = 0;

  if (CURLY_DOUBLE_RE.test(ch)) {
    CURLY_DOUBLE_RE.lastIndex = 0;
    return '"';
  }
  CURLY_DOUBLE_RE.lastIndex = 0;

  if (DASH_RE.test(ch)) {
    DASH_RE.lastIndex = 0;
    return '-';
  }
  DASH_RE.lastIndex = 0;

  return ch.toLowerCase();
}

/**
 * Normalises a string following the deterministic verification contract:
 * 1. Trim
 * 2. Collapse all whitespace to one space
 * 3. Replace curly single quotes with straight single quotes
 * 4. Replace curly double quotes with straight double quotes
 * 5. Replace en dashes and em dashes with a hyphen
 * 6. Convert to lowercase
 */
export function normaliseText(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .replace(CURLY_SINGLE_RE, "'")
    .replace(CURLY_DOUBLE_RE, '"')
    .replace(DASH_RE, '-')
    .toLowerCase();
}

/**
 * Normalises text while maintaining exact character offset maps back to
 * the original source string (UTF-16 indices suitable for `.slice()`).
 */
export function normaliseWithIndexMap(input: string): NormalisedWithMap {
  let start = 0;
  let end = input.length;

  while (start < end && WHITESPACE_RE.test(input[start])) {
    start++;
  }
  while (end > start && WHITESPACE_RE.test(input[end - 1])) {
    end--;
  }

  let normalised = '';
  const indexMap: number[] = [];
  const endIndexMap: number[] = [];

  let i = start;
  while (i < end) {
    const ch = input[i];
    if (WHITESPACE_RE.test(ch)) {
      const wsStart = i;
      while (i < end && WHITESPACE_RE.test(input[i])) {
        i++;
      }
      normalised += ' ';
      indexMap.push(wsStart);
      endIndexMap.push(i);
      continue;
    }

    const mapped = normaliseChar(ch);
    for (let k = 0; k < mapped.length; k++) {
      normalised += mapped[k];
      indexMap.push(i);
      endIndexMap.push(i + 1);
    }
    i++;
  }

  return { normalised, indexMap, endIndexMap };
}

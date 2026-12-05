// Ported from commerce-common/commerce_common/fencing.py (Apache-2.0)

export const MAX_FENCED_CHARS = 12000;

// Zero-width, bidi, and format controls
const INVISIBLE_RE =
  /[\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u2064\u2066-\u2069\u061C\u180E\u206A-\u206F\uFE00-\uFE0F\uFFF9-\uFFFB\uFEFF]/g;

// C0/C1 control characters except tab (\x09), LF (\x0A), CR (\x0D)
// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g;

const TURN_INDICATOR_RE =
  /((?:\r\n|\r|\n)[ \t]*(?:\r\n|\r|\n)[ \t]*)(human|assistant|system|user)[ \t]*:/gi;

const LEADING_TURN_INDICATOR_RE = /^(\s*)(human|assistant|system|user)[ \t]*:/i;

const SPECIAL_TOKEN_RE =
  /<[ \t]*\/?[ \t]*(?:(?:[a-z][\w.-]{0,30}:)?(?:transcript|conversation|function_calls|function_results|invoke|tool_use|tool_result|system|human|user|assistant)|[a-z][\w.-]{0,30}:(?:parameter|result))\b(?:[ \t]+[\w:.-]{1,40}[ \t]*=[ \t]*(?:"[^"]{0,200}"|'[^']{0,200}'|[^\s"'>]{1,200})){0,8}[ \t]*\/?>|<\|[^|<>\r\n]{1,64}\|>/gi;

const WHITESPACE_RUN_RE = /\s+/g;

function markerPattern(label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`<\\s*/?\\s*${escaped}(?![A-Za-z0-9_])(?:[^<>]*>)?`, "gi");
}

export class Fence {
  constructor(label, notice) {
    this.label = label;
    this.notice = notice;
    this._markerRe = markerPattern(label);
  }

  get open() {
    return `<${this.label}>`;
  }

  get close() {
    return `</${this.label}>`;
  }

  sanitizeText(text, maxChars = MAX_FENCED_CHARS) {
    if (text == null) return "";
    let clean = String(text).normalize("NFKC");
    clean = clean.replace(INVISIBLE_RE, "");
    clean = clean.replace(CONTROL_RE, "");
    clean = clean.replace(this._markerRe, "[filtered]");
    clean = clean.replace(SPECIAL_TOKEN_RE, "[filtered]");
    clean = clean.replace(TURN_INDICATOR_RE, "$1[$2]:");
    if (maxChars && clean.length > maxChars) {
      const suffix = " ...[truncated]";
      clean = clean.slice(0, Math.max(0, maxChars - suffix.length)) + suffix;
    }
    return clean;
  }

  wrap(text, maxChars = MAX_FENCED_CHARS) {
    let body = this.sanitizeText(text, maxChars);
    body = body.replace(LEADING_TURN_INDICATOR_RE, "$1[$2]:");
    return `${this.open}\n${body}\n${this.close}`;
  }

  wrapJson(data, maxChars = MAX_FENCED_CHARS) {
    const raw = JSON.stringify(data, null, 2);
    return this.wrap(raw, maxChars);
  }
}

export function sanitizeDisplayText(text, maxChars = 160) {
  if (text == null) return "";
  let clean = String(text).normalize("NFKC");
  clean = clean.replace(INVISIBLE_RE, "").replace(CONTROL_RE, "");
  clean = clean.replace(SPECIAL_TOKEN_RE, "");
  clean = clean.replace(WHITESPACE_RUN_RE, " ").trim();
  if (maxChars && clean.length > maxChars) {
    return clean.slice(0, Math.max(0, maxChars - 1)).trimEnd() + "…";
  }
  return clean;
}

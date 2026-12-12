export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const clone = (o) => JSON.parse(JSON.stringify(o));

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* fall through to legacy path */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

export function downloadBlob(name, content, mime = 'application/octet-stream') {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function fileKind(name = '') {
  const n = name.toLowerCase();
  if (n === 'dockerfile' || n.startsWith('dockerfile.')) return { kind: 'dockerfile', label: 'Dockerfile', comment: '#' };
  const ext = n.includes('.') ? n.split('.').pop() : '';
  switch (ext) {
    case 'yml':
    case 'yaml': return { kind: 'yaml', label: 'YAML', comment: '#' };
    case 'sh':
    case 'bash': return { kind: 'shell', label: 'Shell', comment: '#' };
    case 'json': return { kind: 'json', label: 'JSON', comment: null };
    case 'sql': return { kind: 'sql', label: 'SQL', comment: '--' };
    case 'py': return { kind: 'python', label: 'Python', comment: '#' };
    case 'js': return { kind: 'js', label: 'JavaScript', comment: '//' };
    case 'md': return { kind: 'text', label: 'Markdown', comment: null };
    case 'env':
    case 'toml':
    case 'ini':
    case 'conf': return { kind: 'config', label: ext.toUpperCase(), comment: '#' };
    default: return { kind: 'text', label: ext ? ext.toUpperCase() : 'Text', comment: null };
  }
}

const KEYWORDS = new Set(
  ('from run copy cmd env workdir expose user as select where create index on explain analyze order by limit and or join insert update delete drop if not exists concurrently desc asc set echo export exit then fi do done case esac function return true false null def import const let var').split(' ')
);

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Returns, for one line, an array of {t: text, c: kind}
export function highlightLine(line, comment) {
  const parts = [
    comment ? `(${escapeRe(comment)}.*$)` : '(?!x)x',
    '("(?:[^"\\\\]|\\\\.)*"|\'[^\']*\')',
    '(\\b\\d+(?:\\.\\d+)?\\b)',
    '(\\b[A-Za-z_][\\w-]*\\b)',
  ];
  const re = new RegExp(parts.join('|'), 'g');
  const out = [];
  let last = 0;
  let m;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) out.push({ t: line.slice(last, m.index), c: '' });
    const rest = line.slice(re.lastIndex);
    const isKey = /^\s*:/.test(rest);
    if (m[1]) out.push({ t: m[1], c: 'cm' });
    else if (m[2]) out.push({ t: m[2], c: isKey ? 'key' : 'str' });
    else if (m[3]) out.push({ t: m[3], c: 'num' });
    else if (m[4]) out.push({ t: m[4], c: isKey ? 'key' : KEYWORDS.has(m[4].toLowerCase()) ? 'kw' : '' });
    last = re.lastIndex;
    if (m[0] === '') re.lastIndex++;
  }
  if (last < line.length) out.push({ t: line.slice(last), c: '' });
  return out;
}

export function termRegex(term) {
  const t = String(term).trim();
  return new RegExp((/^\w/.test(t) ? '\\b' : '') + escapeRe(t) + (/\w$/.test(t) ? '\\b' : ''), 'i');
}

// Splits code into segments, substituting $NAME / ${NAME} with learner-provided values.
export function substituteSegments(code, values = {}) {
  const names = Object.keys(values).filter((k) => values[k] !== undefined && String(values[k]).trim() !== '');
  if (!names.length) return [{ t: code, sub: false }];
  const alt = names.sort((a, b) => b.length - a.length).map(escapeRe).join('|');
  const re = new RegExp('\\$(?:\\{(' + alt + ')\\}|(' + alt + ')(?![A-Za-z0-9_]))', 'g');
  const out = [];
  let last = 0;
  let m;
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) out.push({ t: code.slice(last, m.index), sub: false });
    out.push({ t: String(values[m[1] || m[2]]).trim(), sub: true });
    last = re.lastIndex;
  }
  if (last < code.length) out.push({ t: code.slice(last), sub: false });
  return out;
}

const KEY_LINE = /STATUS:\s*SUCCESS|\bSUCCESS\b|\bENABLED\b|finished successfully|Index Scan|^[\w.-]+\s+\d+%(\s+\w+)?\s*$|^\s*\d+%\s+in\b|^Traffic:\s*\d+%|\bHTTP\/[\d.]+ 200\b|\bhealthy\b|\bCREATE INDEX\b/i;
export const isKeyLine = (line) => KEY_LINE.test(line);

export const byteSize = (s) => {
  const n = new Blob([s]).size;
  return n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB';
};

const shq = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";

export function curlCommand(lab, file) {
  const base = (lab.filesBase || 'https://labs.example.com/files').replace(/\/+$/, '');
  return `curl -fsSL ${shq(base + '/' + encodeURIComponent(file.name))} -o ${shq(file.name)}`;
}

export function cleanLab(lab) {
  const l = clone(lab);
  delete l.isNew;
  l.title = (l.title || '').trim() || 'Untitled Lab';
  l.steps = (l.steps || []).map((s) => ({
    ...s,
    title: (s.title || '').trim() || 'Untitled step',
    checks: (s.checks || []).map((c) => c.trim()).filter(Boolean),
    expectedOutput: s.expectedOutput || '',
    concepts: (s.concepts || []).filter((c) => c.term && c.term.trim()).map((c) => ({ ...c, term: c.term.trim() })),
    thinkQuestion: s.thinkQuestion ?? s.hint ?? '',
    thinkAnswer: s.thinkAnswer || '',
    files: s.files || [],
  }));
  l.steps.forEach((st) => { delete st.hint; });
  l.vars = (l.vars || [])
    .map((v) => ({ ...v, name: String(v.name || '').replace(/[^A-Za-z0-9_]/g, '') }))
    .filter((v) => v.name);
  return l;
}

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Container, Cloud, Rocket, Database, Activity, Check, ChevronDown, ChevronRight,
  PanelLeftClose, PanelLeftOpen, Copy, Download, Terminal, Lightbulb, X, Plus, Trash2, Upload,
  Eye, Pencil, Sparkles, Clock, ListChecks, FlaskConical, RotateCcw, ArrowRight, ArrowLeft,
  Link2, CircleCheck, CircleX, FileText, Save, FileDown, Layers, Trophy, Server, ShieldCheck,
  Gauge, Paperclip, Flag, KeyRound, CircleCheck as CheckBadge, Compass, Telescope, Crown, TriangleAlert,
} from 'lucide-react';
import { SAMPLE_LABS } from './data.js';
import { buildStandaloneHtml } from './exportHtml.js';
import {
  uid, clone, copyText, downloadBlob, fileKind, highlightLine, byteSize, curlCommand, cleanLab,
  substituteSegments, isKeyLine, termRegex,
} from './utils.js';
import { LabBadge, FileIcon, duo } from './icons.jsx';

/* ------------------------------------------------------------------ */
/* constants                                                           */
/* ------------------------------------------------------------------ */
const KeyRoundD = duo(KeyRound);
const TrophyD = duo(Trophy);
const FlagD = duo(Flag);
const LightbulbD = duo(Lightbulb);
const GaugeD = duo(Gauge);
const ClockD = duo(Clock);
const LayersD = duo(Layers);
const TerminalD = duo(Terminal);
const CompassD = duo(Compass);

const ICONS = {
  container: Container, cloud: Cloud, rocket: Rocket, database: Database, activity: Activity,
  flask: FlaskConical, server: Server, shield: ShieldCheck, gauge: Gauge,
};
const LabIcon = ({ name, className = 'h-8 w-8' }) => <LabBadge name={name} className={className} />;
const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];
const STORE_KEY = 'kraftlab-studio-v1';

const blankStep = () => ({
  id: uid(), title: '', instructions: '', code: '', expectedOutput: '', thinkQuestion: '', thinkAnswer: '', concepts: [], checks: [''], files: [],
});
const blankLab = () => ({
  id: uid(), isNew: true, icon: 'flask', title: '', hook: '', difficulty: 'Beginner', time: '20 min',
  filesBase: 'https://labs.example.com/my-lab', vars: [], steps: [blankStep()], quiz: [],
});

function loadStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.labs) && d.labs.length) {
        // migrate labs saved by an older build (no Key Passport / expected output fields)
        d.labs = d.labs.map((l) => {
          const stale = l.vars === undefined || l.steps.some((st) => st.thinkQuestion === undefined || st.concepts === undefined);
          if (!stale) return l;
          const fresh = SAMPLE_LABS.find((x) => x.id === l.id);
          if (fresh) return clone(fresh);
          return {
            ...l,
            vars: l.vars || [],
            steps: l.steps.map((st) => ({ ...st, thinkQuestion: st.thinkQuestion === undefined ? st.hint || '' : st.thinkQuestion, thinkAnswer: st.thinkAnswer || '', concepts: st.concepts || [] })),
          };
        });
        // newly added sample labs show up for returning users too
        SAMPLE_LABS.forEach((sl) => { if (!d.labs.some((l) => l.id === sl.id)) d.labs.push(clone(sl)); });
        return d;
      }
    }
  } catch (e) { /* storage unavailable */ }
  return null;
}

const pill = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold';
const btnIce =
  'inline-flex items-center justify-center gap-2 rounded-full bg-ice px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-ice2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:opacity-50';
const btnDark =
  'inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primaryh focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50';
const inputCls =
  'w-full rounded-xl border border-transparent bg-ice px-4 py-2.5 text-sm text-ink placeholder:text-gray-400 transition focus:border-primary/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky2'
const areaCls = inputCls;
const labelCls = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-mute';

/* ------------------------------------------------------------------ */
/* small shared pieces                                                 */
/* ------------------------------------------------------------------ */
function Toast({ msg }) {
  if (!msg) return null;
  return (
    <div role="status" className="pop pointer-events-none fixed bottom-6 left-1/2 z-[70] -translate-x-1/2">
      <div className="flex items-center gap-2 rounded-xl bg-tile px-4 py-2.5 text-sm font-medium text-white shadow-lg">
        <Check className="h-4 w-4 text-ok" /> {msg}
      </div>
    </div>
  );
}

const TOKEN = { cm: 'text-[#8B949E] italic', str: 'text-[#A5D6FF]', num: 'text-[#F2CC60]', kw: 'text-[#FF7B72]', key: 'text-[#79C0FF]', '': 'text-[#E6EDF3]' };

function Highlighted({ text, name, numbers = false }) {
  const { comment } = fileKind(name);
  const lines = (text || '').replace(/\n$/, '').split('\n');
  return (
    <pre className="scroll-dark overflow-auto font-mono text-[13px] leading-6">
      <code>
        {lines.map((ln, i) => (
          <div key={i} className="flex">
            {numbers && (
              <span className="mr-4 inline-block w-8 shrink-0 select-none text-right text-[#6E7681]">{i + 1}</span>
            )}
            <span className="whitespace-pre">
              {ln === '' ? ' ' : highlightLine(ln, comment).map((p, j) => (
                <span key={j} className={TOKEN[p.c]}>{p.t}</span>
              ))}
            </span>
          </div>
        ))}
      </code>
    </pre>
  );
}

function CopyButton({ text, onCopied, label = 'Copy', dark = true }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await copyText(text);
        if (ok) { setDone(true); setTimeout(() => setDone(false), 1400); }
        onCopied && onCopied(ok ? 'Copied to clipboard' : 'Copy failed - select the text manually');
      }}
      className={
        dark
          ? 'inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20'
          : btnIce
      }
    >
      {done ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? 'Copied' : label}
    </button>
  );
}

function CodeBlock({ code, values, toast }) {
  const segs = substituteSegments(code, values);
  const text = segs.map((g) => g.t).join('');
  const applied = segs.filter((g) => g.sub).length;
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl bg-code">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="flex items-center gap-2 font-mono text-xs text-[#8B949E]">
          <TerminalD className="h-3.5 w-3.5" /> terminal
          {applied > 0 && <span className="rounded-full bg-primary/25 px-2 py-0.5 font-sans text-[10px] font-semibold text-[#93C5FD]">{applied} value{applied > 1 ? 's' : ''} applied</span>}
        </span>
        <CopyButton text={text} onCopied={toast} />
      </div>
      <div className="min-h-0 flex-1 p-4">
        <pre className="scroll-dark overflow-auto font-mono text-[13px] leading-6 text-[#E6EDF3]">
          <code>{segs.map((g, i) => (g.sub ? <span key={i} className="rounded bg-primary/25 px-0.5 text-[#93C5FD]">{g.t}</span> : <span key={i}>{g.t}</span>))}</code>
        </pre>
      </div>
    </div>
  );
}

function ExpectedOutput({ text }) {
  const lines = text.replace(/\n$/, '').split('\n');
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl bg-code">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="flex items-center gap-2 font-mono text-xs text-[#8B949E]"><FileText className="h-3.5 w-3.5" /> Expected Output</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-ok/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
          <CheckBadge className="h-3 w-3" /> Verify output
        </span>
      </div>
      <div className="scroll-dark min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-3 font-mono text-[13px] leading-5 text-[#9DA7B3]">
        {lines.map((ln, i) => (
          <div key={i} className={`-mx-4 whitespace-pre-wrap break-words [overflow-wrap:anywhere] border-l-2 px-4 py-1 ${isKeyLine(ln) ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300' : 'border-transparent'}`}>{ln === '' ? ' ' : ln}</div>
        ))}
      </div>
    </div>
  );
}

const ConceptCtx = createContext(null);
const XP_VALUES = { concept: 15, think: 10, file: 10, var: 15, step: 25, quiz: 20 };

function ConceptTerm({ text, concept, stepId }) {
  const ctx = useContext(ConceptCtx);
  const found = !!(ctx && ctx.discovered[`${stepId}:${concept.term}`]);
  return (
    <button type="button" data-concept-term onClick={(e) => ctx && ctx.open(stepId, concept, e.currentTarget)}
      aria-label={`${found ? 'Discovered concept' : 'Undiscovered concept'}: ${concept.term}`}
      className="inline-flex items-center gap-1 rounded px-0.5 align-baseline font-medium text-ink transition hover:bg-sky/70">
      <span className={`border-b border-dotted ${found ? 'border-ok' : 'border-primary/70'}`}>{text}</span>
      {found
        ? <Check className="h-3 w-3 text-ok" strokeWidth={3.5} />
        : <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />}
    </button>
  );
}

// Plain text with the first occurrence of each (not yet used) concept term turned into a pill.
function plainWithConcepts(text, concepts, used, stepId, keyBase) {
  const out = [];
  let rest = text;
  let n = 0;
  while (rest) {
    let best = null;
    for (const c of concepts) {
      if (used.has(c.term)) continue;
      const m = termRegex(c.term).exec(rest);
      if (m && (!best || m.index < best.m.index)) best = { c, m };
    }
    if (!best) { out.push(rest); break; }
    if (best.m.index > 0) out.push(rest.slice(0, best.m.index));
    used.add(best.c.term);
    out.push(<ConceptTerm key={`${keyBase}-${n++}`} text={best.m[0]} concept={best.c} stepId={stepId} />);
    rest = rest.slice(best.m.index + best.m[0].length);
  }
  return out;
}

function Inline({ text, concepts = [], stepId, used }) {
  const pool = used || new Set();
  return text.split(/(`[^`]+`)/g).map((p, i) => (
    p.length > 2 && p.startsWith('`') && p.endsWith('`')
      ? <code key={i} className="rounded-md bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[12.5px] text-[#111827]">{p.slice(1, -1)}</code>
      : <span key={i}>{concepts.length ? plainWithConcepts(p, concepts, pool, stepId, i) : p}</span>
  ));
}

// Tiny formatter: `inline code` pills, "- " bullet lists, blank-line-free paragraphs.
function RichText({ text, className = '', concepts = [], stepId }) {
  const used = new Set();
  const blocks = [];
  (text || '').split('\n').forEach((raw) => {
    const line = raw.trimEnd();
    const m = line.match(/^\s*-\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (m) {
      if (last && last.type === 'ul') last.items.push(m[1]);
      else blocks.push({ type: 'ul', items: [m[1]] });
    } else if (line.trim()) blocks.push({ type: 'p', text: line.trim() });
  });
  return (
    <div className={`max-w-[68ch] space-y-2 text-sm leading-[1.6] ${className}`}>
      {blocks.map((b, i) => (b.type === 'ul' ? (
        <ul key={i} className="list-disc space-y-1 pl-5 marker:text-gray-400">
          {b.items.map((it, j) => <li key={j}><Inline text={it} concepts={concepts} stepId={stepId} used={used} /></li>)}
        </ul>
      ) : <p key={i}><Inline text={b.text} concepts={concepts} stepId={stepId} used={used} /></p>))}
    </div>
  );
}

function FileChip({ file, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(file)}
      className="inline-flex items-center gap-2 rounded-lg bg-ice px-3 py-1.5 font-mono text-xs text-ink transition hover:bg-ice2"
    >
      <FileIcon name={file.name} className="h-4 w-4" /> {file.name}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* File preview modal                                                  */
/* ------------------------------------------------------------------ */
function FileModal({ file, lab, onClose, toast }) {
  const kind = fileKind(file.name);
  const curl = curlCommand(lab, file);
  const closeRef = useRef(null);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    closeRef.current && closeRef.current.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fade fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label={`Preview of ${file.name}`}
        className="pop flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-[18px] border-0 bg-white shadow-2xl">
        <div className="flex items-center gap-3 px-5 py-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ice">
            <FileIcon name={file.name} className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-mono text-base font-semibold text-ink">{file.name}</h2>
              <span className="rounded-md bg-ice px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink">{kind.label}</span>
            </div>
            <p className="text-xs text-mute">{byteSize(file.content)} - {(file.content || '').split('\n').length} lines</p>
          </div>
          <button ref={closeRef} type="button" aria-label="Close preview" onClick={onClose}
            className="rounded-xl p-2 text-mute transition hover:bg-ice hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto bg-code p-5 scroll-dark">
          <Highlighted text={file.content} name={file.name} numbers />
        </div>

        <div className="bg-white px-5 py-3.5">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnDark}
              onClick={() => { downloadBlob(file.name, file.content); toast(`Downloaded ${file.name}`); }}>
              <Download className="h-4 w-4" /> Download File
            </button>
            <CopyButton dark={false} label="Copy Content" text={file.content} onCopied={toast} />
            <CopyButton dark={false} label="Copy curl Command" text={curl} onCopied={toast} />
          </div>
          <p className="mt-3 flex items-start gap-2 font-mono text-xs text-mute">
            <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="break-all">{curl}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Concept popover + XP                                                */
/* ------------------------------------------------------------------ */
function ConceptPopover({ data, onClose }) {
  const { concept, rect } = data;
  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onClose();
    const down = (e) => { if (!e.target.closest('[data-concept-card]') && !e.target.closest('[data-concept-term]')) onClose(); };
    window.addEventListener('keydown', key);
    document.addEventListener('mousedown', down);
    window.addEventListener('scroll', onClose, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('mousedown', down);
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);
  const W = 384;
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - Math.min(W, window.innerWidth - 24) - 12));
  const flip = rect.bottom + 320 > window.innerHeight && rect.top > 320;
  const style = flip ? { left, bottom: window.innerHeight - rect.top + 8 } : { left, top: rect.bottom + 8 };
  return (
    <div data-concept-card role="dialog" aria-label={`Concept: ${concept.term}`} style={style}
      className="pop fixed z-[55] w-[calc(100vw-24px)] max-w-sm rounded-2xl bg-white p-4 shadow-[0_16px_40px_-8px_rgba(17,24,39,0.28)] ring-1 ring-black/5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold leading-tight text-ink">{concept.term}</h3>
          <span className={`${pill} mt-1.5 bg-emerald-50 !py-0.5 text-[11px] text-emerald-700`}><Sparkles className="h-3 w-3" /> Concept Unlocked</span>
        </div>
        <button type="button" aria-label="Close concept" onClick={onClose} className="rounded-full p-1.5 text-mute transition hover:bg-ice hover:text-ink"><X className="h-4 w-4" /></button>
      </div>
      <div className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-gray-700">
        <div><p className="text-[11px] font-bold uppercase tracking-wide text-mute">What it is</p><p className="mt-0.5">{concept.what}</p></div>
        <div><p className="text-[11px] font-bold uppercase tracking-wide text-mute">Why it matters here</p><p className="mt-0.5">{concept.whyHere}</p></div>
        {concept.trap && (
          <div className="flex items-start gap-2 rounded-xl bg-amberbg px-3 py-2 text-amberfg">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amberic" />
            <p><span className="font-semibold">Common trap: </span>{concept.trap}</p>
          </div>
        )}
      </div>
    </div>
  );
}

const RANKS = [
  { name: 'Observer', min: 0, Icon: Eye },
  { name: 'Explorer', min: 40, Icon: Compass },
  { name: 'Deep Diver', min: 100, Icon: Telescope },
  { name: 'Lab Master', min: 180, Icon: Crown },
];
const rankFor = (xp) => RANKS.reduce((r, x) => (xp >= x.min ? x : r), RANKS[0]);

function XpBar({ xp }) {
  const rank = rankFor(xp);
  const next = RANKS[RANKS.indexOf(rank) + 1];
  const pct = next ? Math.min(100, ((xp - rank.min) / (next.min - rank.min)) * 100) : 100;
  const RIcon = rank.Icon;
  return (
    <div className="rounded-xl bg-sky/70 px-3 py-2" title={next ? `${next.min - xp} XP to ${next.name}` : 'Top rank reached'}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-primaryh"><RIcon className="h-4 w-4 shrink-0" strokeWidth={1.75} /> <span className="truncate">{rank.name}</span></span>
        <span className="shrink-0 text-[12px] font-bold text-ink" aria-label="Explorer XP">{xp} XP</span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/80">
        <div className="h-full rounded-full bg-primary transition-all duration-700 ease-out" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function XpPops({ pops }) {
  return (
    <div className="pointer-events-none fixed right-8 top-[84px] z-[65] flex flex-col items-end gap-1.5" aria-live="polite">
      {pops.map((p) => (
        <div key={p.id} className="xp-pop inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-white shadow-lg">
          <Sparkles className="h-3.5 w-3.5" /> {p.text}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Key Passport                                                        */
/* ------------------------------------------------------------------ */
function KeyPassport({ lab, values, setValue, clearAll, onClose }) {
  const vars = lab.vars || [];
  const filled = vars.filter((v) => (values[v.name] || '').trim()).length;
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const th = 'px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-mute';
  const td = 'px-3 py-3 align-top text-[13px] leading-relaxed text-gray-700';
  return (
    <div className="fade fixed inset-0 z-50 flex justify-end bg-[#111827]/40 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label="Key Passport"
        className="slide flex h-full w-[860px] max-w-full flex-col rounded-l-[18px] bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-gray-100 px-6 py-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky text-primary"><KeyRoundD className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-ink">Key Passport</h2>
            <p className="text-xs text-mute">Paste your own values. They are substituted live into the step commands. {vars.length > 0 && `${filled} of ${vars.length} set.`}</p>
          </div>
          {filled > 0 && <button type="button" onClick={clearAll} className={btnIce}><RotateCcw className="h-4 w-4" /> Clear values</button>}
          <button type="button" aria-label="Close Key Passport" onClick={onClose} className="rounded-full p-2 text-mute transition hover:bg-ice hover:text-ink"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-6 scroll-thin">
          {vars.length === 0 ? (
            <div className="rounded-xl bg-ice px-5 py-8 text-center text-sm text-mute">This lab has no key variables. Trainers can add them in Author mode.</div>
          ) : (
            <table className="w-full min-w-[760px] border-collapse">
              <thead><tr className="border-b border-gray-100">
                {['Variable', 'Born in', 'Where to find', 'Used in', 'If wrong', 'Your value'].map((h) => <th key={h} className={th}>{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-gray-100">
                {vars.map((v) => (
                  <tr key={v.name}>
                    <td className={td}><code className="rounded-md bg-sky px-1.5 py-0.5 font-mono text-xs font-semibold text-primaryh">${v.name}</code></td>
                    <td className={td}>{v.bornIn}</td>
                    <td className={td}>{v.whereToFind}</td>
                    <td className={td}>{v.usedIn}</td>
                    <td className={td}>{v.ifWrong}</td>
                    <td className={`${td} w-52`}>
                      <input aria-label={`Value for ${v.name}`} className={`${inputCls} font-mono !py-2 text-xs`} placeholder={`value for $${v.name}`}
                        value={values[v.name] || ''} onChange={(e) => setValue(v.name, e.target.value)} spellCheck={false} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Top bar + lab switcher                                              */
/* ------------------------------------------------------------------ */
function LabSwitcher({ labs, active, onSelect, onNew }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const key = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  return (
    <div className="relative min-w-0 shrink" ref={ref}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}
        className="group flex items-center gap-2.5 rounded-full py-1.5 pl-2 pr-3 text-left transition hover:bg-ice">
        <LabIcon name={active.icon} className="h-7 w-7" />
        <span className="min-w-0">
          <span className="block whitespace-nowrap text-base font-semibold tracking-tight text-ink">{active.title || 'Untitled Lab'}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-mute transition ${open ? 'rotate-180 opacity-100' : 'opacity-40 group-hover:opacity-100'}`} />
      </button>
      {open && (
        <div role="listbox" className="pop absolute left-0 top-full z-40 mt-2 w-[22rem] max-w-[90vw] rounded-2xl border border-gray-100 bg-white p-2 shadow-xl">
          {labs.map((l) => (
            <button key={l.id} type="button" role="option" aria-selected={l.id === active.id}
              onClick={() => { onSelect(l.id); setOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${l.id === active.id ? 'bg-ice' : 'hover:bg-ice/60'}`}>
              <LabIcon name={l.icon} className="h-9 w-9" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{l.title}</span>
                <span className="block text-xs text-mute">{l.steps.length} steps - {l.difficulty} - {l.time}</span>
              </span>
              {l.id === active.id && <Check className="h-4 w-4 text-ok" />}
            </button>
          ))}
          <div className="my-1 border-t border-gray-100" />
          <button type="button" onClick={() => { onNew(); setOpen(false); }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-ink transition hover:bg-ice/60">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-dashed border-gray-300 text-mute">
              <Plus className="h-4 w-4" />
            </span>
            Create a new lab
          </button>
        </div>
      )}
    </div>
  );
}

function TopBar({ labs, active, mode, setMode, onSelect, onNew, onPassport, filled, sidebarOpen, toggleSidebar }) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 rounded-[18px] bg-white px-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="shrink-0 font-serif text-2xl font-bold tracking-tight text-brand">LabsKraft</span>
        <button type="button" onClick={toggleSidebar} aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'} aria-expanded={sidebarOpen}
          className="shrink-0 rounded-lg p-1.5 text-mute transition hover:bg-ice hover:text-ink">
          {sidebarOpen ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeftOpen className="h-5 w-5" />}
        </button>
        <span aria-hidden className="h-5 w-px shrink-0 bg-gray-200" />
        <div className="flex min-w-0 items-center gap-2">
          <LabSwitcher labs={labs} active={active} onSelect={onSelect} onNew={onNew} />
          <button type="button" onClick={onPassport} aria-label="Open Key Passport"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-sky py-1.5 pl-3 pr-2 text-sm font-semibold text-primaryh transition hover:bg-sky2">
            <KeyRoundD className="h-4 w-4" /> <span className="hidden sm:inline">Key Passport</span>
            <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold leading-none text-white" title={`${filled} of ${(active.vars || []).length} values set`}>{(active.vars || []).length}</span>
          </button>
        </div>
      </div>
      <div role="tablist" aria-label="Mode" className="flex shrink-0 rounded-full bg-ice p-0.5">
        {[['learner', 'Learner', Eye], ['author', 'Author', Pencil]].map(([k, label, I]) => (
          <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)}
            className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition ${mode === k ? 'bg-primary text-white shadow-sm' : 'text-mute hover:text-ink'}`}>
            <I className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */
function StatusIcon({ done, active, n }) {
  if (done) return <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-ok text-white"><Check className="h-2.5 w-2.5" strokeWidth={3.5} /></span>;
  if (active) return <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center"><span className="h-2 w-2 rounded-full bg-primary" /></span>;
  return <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-[11px] font-medium leading-none text-mute">{n}</span>;
}

function ProgressRing({ done, total }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const frac = total ? done / total : 0;
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" className="shrink-0" role="img" aria-label={`${Math.round(frac * 100)}% complete`}>
      <circle cx="16" cy="16" r={r} fill="none" stroke="#E5E7EB" strokeWidth="2.5" />
      <circle cx="16" cy="16" r={r} fill="none" stroke={frac === 1 ? '#10B981' : '#2563EB'} strokeWidth="2.5" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - frac)} transform="rotate(-90 16 16)" style={{ transition: 'stroke-dashoffset .4s ease' }} />
    </svg>
  );
}

function FileTree({ files, onOpen }) {
  return (
    <ul className="mb-1 ml-[18px]" aria-label="Attached files">
      {files.map((f, i) => {
        const last = i === files.length - 1;
        return (
          <li key={f.name + i} className="relative flex h-7 items-center pl-5">
            {!last && <span aria-hidden className="absolute bottom-0 left-0 top-0 border-l border-branch" />}
            <span aria-hidden className="absolute left-0 top-0 h-3.5 w-4 rounded-bl-lg border-b border-l border-branch" />
            <button type="button" onClick={() => onOpen(f)} title={f.name}
              className="flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-[11.5px] text-ink/80 transition hover:bg-ice hover:text-ink">
              <FileIcon name={f.name} className="h-4 w-4" />
              <span className="truncate">{f.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Sidebar({ lab, cursor, goTo, openFile, isDone, doneCount, quizScore, quizAnswered, xp }) {
  const [listOpen, setListOpen] = useState(true);
  const [closedFiles, setClosedFiles] = useState({});
  const total = lab.steps.length;
  const hasQuiz = lab.quiz && lab.quiz.length > 0;
  const shell = 'flex h-full shrink-0 flex-col rounded-[18px] bg-white';

  return (
    <aside className={`${shell} w-[272px]`} aria-label="Lab sidebar">
      <div className="px-3 pt-3">
        <button type="button" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}
          className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-mute transition hover:bg-ice/60">
          Lab Steps
          <ChevronDown className={`h-4 w-4 transition ${listOpen ? '' : '-rotate-90'}`} />
        </button>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 scroll-thin" aria-label="Lab steps">
        {listOpen && (
          <ul className="space-y-0.5">
            {lab.steps.map((s, i) => {
              const hasFiles = s.files && s.files.length > 0;
              const active = cursor === i;
              const filesOpen = !closedFiles[s.id];
              return (
                <li key={s.id}>
                  <div className={`flex items-center rounded-lg transition ${active ? 'bg-sky' : 'hover:bg-ice'}`}>
                    <button type="button" onClick={() => goTo(i)} aria-current={active ? 'step' : undefined}
                      className="flex min-w-0 flex-1 items-start gap-2 px-2 py-1.5 text-left">
                      <StatusIcon done={isDone(s)} active={active} n={i + 1} />
                      <span className={`text-[12.5px] leading-snug ${active ? 'font-semibold text-primaryh' : 'text-ink/80'}`}>{s.title}</span>
                    </button>
                    {hasFiles && (
                      <button type="button" aria-label={filesOpen ? 'Hide files' : 'Show files'} aria-expanded={filesOpen}
                        onClick={() => setClosedFiles({ ...closedFiles, [s.id]: filesOpen })}
                        className="mr-1 mt-1 self-start rounded-md p-1 text-mute transition hover:bg-white hover:text-ink">
                        <ChevronRight className={`h-4 w-4 transition ${filesOpen ? 'rotate-90' : ''}`} />
                      </button>
                    )}
                  </div>
                  {hasFiles && filesOpen && <FileTree files={s.files} onOpen={openFile} />}
                </li>
              );
            })}
            {hasQuiz && (
              <li>
                <button type="button" onClick={() => goTo('quiz')} aria-current={cursor === 'quiz' ? 'step' : undefined}
                  className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition ${cursor === 'quiz' ? 'bg-sky' : 'hover:bg-ice'}`}>
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center"><FlagD className="h-4 w-4 text-amberic" /></span>
                  <span className={`min-w-0 flex-1 text-[12.5px] leading-snug ${cursor === 'quiz' ? 'font-semibold text-primaryh' : 'text-ink/80'}`}>End-of-Lab Quick Check</span>
                  {quizAnswered > 0 && <span className={`${pill} bg-amberbg !px-2 !py-0.5 text-amberfg`}>{quizScore}/{lab.quiz.length}</span>}
                </button>
              </li>
            )}
          </ul>
        )}
      </nav>

      <div className="space-y-2.5 border-t border-gray-100 p-3">
        <div className="flex items-center gap-3">
          <ProgressRing done={doneCount} total={total} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="whitespace-nowrap text-sm font-semibold text-ink">{doneCount} / {total} steps</p>
            <p className="text-xs text-mute">{total ? Math.round((doneCount / total) * 100) : 0}% complete</p>
          </div>
        </div>
        <XpBar xp={xp} />
        <button type="button" disabled={!hasQuiz} onClick={() => goTo('quiz')} aria-label="Jump to Quick Check"
          className="flex w-full items-center justify-center gap-1.5 rounded-full bg-ice px-3 py-2 text-xs font-semibold text-ink transition hover:bg-ice2 disabled:opacity-50">
          <TrophyD className="h-4 w-4 text-amberic" /> {hasQuiz ? 'Jump to Quick Check' : 'No quick check'}
        </button>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Learner workspace                                                   */
/* ------------------------------------------------------------------ */
function MissionHeader({ lab, step }) {
  return (
    <section className="border-b border-gray-100 pb-4">
      <p className="line-clamp-3 max-w-[68ch] text-sm leading-[1.6] text-mute"><Inline text={lab.hook} concepts={step ? step.concepts || [] : []} stepId={step ? step.id : ""} used={new Set()} /></p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className={`${pill} bg-ice text-ink`}><GaugeD className="h-4 w-4 text-amberic" /> {lab.difficulty}</span>
        <span className={`${pill} bg-ice text-ink`}><ClockD className="h-4 w-4 text-primary" /> {lab.time}</span>
        <span className={`${pill} bg-ice text-ink`}><LayersD className="h-4 w-4 text-violet-600" /> {lab.steps.length} steps</span>
      </div>
    </section>
  );
}

function StepCard({ lab, step, index, progress, values, discovered, award, toggleCheck, toggleManual, isDone, goTo, openFile, toast }) {
  const [hintOpen, setHintOpen] = useState(false);
  const done = isDone(step);
  const last = index === lab.steps.length - 1;
  const hasQuiz = lab.quiz && lab.quiz.length > 0;
  const hasChecks = step.checks && step.checks.length > 0;
  const checked = step.checks.filter((_, i) => progress.checks[`${step.id}:${i}`]).length;
  const concepts = step.concepts || [];
  const foundCount = concepts.filter((c) => discovered[`${step.id}:${c.term}`]).length;
  const textAll = `${step.instructions || ''}\n${lab.hook || ''}`;
  const unmatched = concepts.filter((c) => !termRegex(c.term).test(textAll));

  return (
    <section className="pt-5">
      <div className="mb-1 flex items-center justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-mute">Step {index + 1} of {lab.steps.length}</span>
          {concepts.length > 0 && (
            <span className={`${pill} !py-0.5 text-[11px] transition-colors ${foundCount === concepts.length ? 'bg-emerald-50 text-emerald-700' : 'bg-sky text-primaryh'}`}>
              {foundCount === concepts.length ? <Sparkles className="h-3.5 w-3.5" /> : <CompassD className="h-3.5 w-3.5" />}
              {foundCount}/{concepts.length} concepts discovered
            </span>
          )}
        </div>
        {done && <span className={`${pill} bg-emerald-50 text-emerald-700`}><Check className="h-3.5 w-3.5" strokeWidth={3} /> Complete</span>}
      </div>
      <h2 className="text-xl font-semibold tracking-tight text-ink">{step.title}</h2>
      {step.instructions && <RichText text={step.instructions} concepts={concepts} stepId={step.id} className="mt-2 text-gray-700" />}
      {unmatched.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mute">
          Also unlock: {unmatched.map((c) => <ConceptTerm key={c.term} text={c.term} concept={c} stepId={step.id} />)}
        </p>
      )}

      {(step.code || step.expectedOutput) && (
        <div className={`mt-5 grid items-stretch gap-3 ${step.code && step.expectedOutput ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
          {step.code && <CodeBlock code={step.code} values={values} toast={toast} />}
          {step.expectedOutput && <ExpectedOutput text={step.expectedOutput} />}
        </div>
      )}

      {step.files && step.files.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-mute"><Paperclip className="h-3.5 w-3.5" /> Files for this step</p>
          <div className="flex flex-wrap gap-2">{step.files.map((f, i) => <FileChip key={f.name + i} file={f} onOpen={openFile} />)}</div>
        </div>
      )}

      {(step.thinkQuestion || step.thinkAnswer) && (
        <div className="mt-5 rounded-xl bg-canvas p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amberbg"><LightbulbD className="h-[18px] w-[18px] text-amberic" /></span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">Pause &amp; Think</p>
                {step.thinkQuestion && <RichText text={step.thinkQuestion} className="mt-1 text-gray-700" />}
              </div>
            </div>
            {step.thinkAnswer && (
              <button type="button" aria-expanded={hintOpen} onClick={() => { if (!hintOpen) award(`think:${step.id}`, XP_VALUES.think, 'Answer revealed'); setHintOpen(!hintOpen); }} className={`${btnIce} shrink-0`}>
                {hintOpen ? 'Hide Answer' : 'Reveal Answer'}
                <ChevronDown className={`h-4 w-4 transition ${hintOpen ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>
          {step.thinkAnswer && (
            <div aria-hidden={!hintOpen} className={`grid transition-[grid-template-rows,visibility] duration-300 ease-out ${hintOpen ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'}`}>
              <div className="overflow-hidden">
                <div className="mt-3 rounded-xl bg-amberbg px-4 py-3">
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-amberic">Answer</p>
                  <RichText text={step.thinkAnswer} className="!max-w-none text-amberfg" />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-5 border-t border-gray-100 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink"><ListChecks className="h-4 w-4 text-mute" /> Check Before Moving On</p>
          {hasChecks && <span className="text-xs font-semibold text-mute">{checked}/{step.checks.length}</span>}
        </div>
        {hasChecks ? (
          <ul className="space-y-1">
            {step.checks.map((c, i) => {
              const on = !!progress.checks[`${step.id}:${i}`];
              return (
                <li key={i}>
                  <label className="relative flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 transition hover:bg-ice/60">
                    <input type="checkbox" className="peer sr-only" checked={on} onChange={() => toggleCheck(step.id, i)} />
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40 ${on ? 'border-primary bg-primary' : 'border-gray-300 bg-white'}`}>
                      {on && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
                    </span>
                    <span className={`text-sm leading-relaxed ${on ? 'text-mute line-through decoration-gray-300' : 'text-ink'}`}>{c}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        ) : (
          <button type="button" onClick={() => toggleManual(step.id)} className={btnIce}>
            <Check className="h-4 w-4" /> {done ? 'Marked complete' : 'Mark step complete'}
          </button>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <button type="button" disabled={index === 0} onClick={() => goTo(index - 1)} className={btnIce}>
          <ArrowLeft className="h-4 w-4" /> Previous
        </button>
        {last ? (
          <button type="button" onClick={() => hasQuiz && goTo('quiz')} disabled={!hasQuiz}
            className={done ? btnDark : btnIce}>
            {hasQuiz ? 'Go to Quick Check' : 'Last step'} <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" onClick={() => goTo(index + 1)}
            className={`${done ? 'bg-primary text-white shadow-md ring-4 ring-primary/20 hover:bg-primaryh' : 'bg-ice text-ink hover:bg-ice2'} inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all`}>
            Next Step <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </section>
  );
}

const PAPER = ['#EFF6FF', '#FEF9E7', '#F5F3FF', '#ECFDF5'];

function ScoreRing({ score, total }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const frac = total ? score / total : 0;
  return (
    <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={`Score ${score} of ${total}`}>
      <circle cx="66" cy="66" r={r} fill="none" stroke="#E5E7EB" strokeWidth="9" />
      <circle cx="66" cy="66" r={r} fill="none" stroke={frac === 1 ? '#10B981' : '#2563EB'} strokeWidth="9" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - frac)} transform="rotate(-90 66 66)" style={{ transition: 'stroke-dashoffset .8s ease' }} />
      <text x="66" y="62" textAnchor="middle" className="fill-[#111827]" style={{ font: '700 30px Inter, system-ui, sans-serif' }}>{score} / {total}</text>
      <text x="66" y="84" textAnchor="middle" className="fill-[#6B7280]" style={{ font: '500 12px Inter, system-ui, sans-serif' }}>{Math.round(frac * 100)}% correct</text>
    </svg>
  );
}

const ACCENT = ['#2563EB', '#D97706', '#7C3AED', '#10B981'];
const DOTS = { backgroundImage: 'radial-gradient(rgba(17,24,39,0.06) 1px, transparent 1px)', backgroundSize: '16px 16px' };

function QuizCard({ lab, answers, answer, reset, score }) {
  const qs = lab.quiz || [];
  const n = qs.length;
  const firstOpen = qs.findIndex((_, i) => answers[i] === undefined);
  const [idx, setIdx] = useState(firstOpen === -1 ? n : firstOpen);
  const [flipped, setFlipped] = useState(false);
  const q = qs[idx];
  const chosen = q ? answers[idx] : undefined;
  const has = chosen !== undefined;
  const correct = has && chosen === q.answer;
  const paper = PAPER[idx % PAPER.length];
  const accent = ACCENT[idx % ACCENT.length];

  const pick = (oi) => { if (has) return; answer(idx, oi); setFlipped(true); };
  const next = () => { setFlipped(false); setIdx(idx + 1); };
  const playAgain = () => { reset(); setFlipped(false); setIdx(0); };

  const header = (
    <div className="mx-auto flex max-w-[520px] items-center justify-between gap-3">
      <span className="text-xs font-bold uppercase tracking-[0.14em] text-mute">End-of-Lab Quick Check</span>
      <span className={`${pill} bg-amberbg !px-3 !py-1.5 text-sm text-amberfg`} aria-live="polite">
        <TrophyD className="h-4 w-4 text-amberic" /> Score {score} / {n}
      </span>
    </div>
  );

  if (idx >= n) {
    return (
      <section className="pt-5">
        {header}
        <div className="mx-auto mt-5 max-w-[520px]">
          <div className="flipin flex flex-col items-center rounded-2xl bg-sky px-8 py-9 text-center shadow-[0_10px_30px_-12px_rgba(17,24,39,0.25)]" style={DOTS}>
            <ScoreRing score={score} total={n} />
            <h3 className="mt-4 text-xl font-semibold text-[#111827]">{score === n ? 'Perfect score' : score >= n / 2 ? 'Nice work' : 'Keep practicing'}</h3>
            <p className="mt-1 max-w-sm text-sm text-gray-600">
              {score === n ? 'You answered every scenario correctly. This lab is complete.' : `You got ${score} of ${n} right. Replay the deck to lock in the explanations.`}
            </p>
            <button type="button" onClick={playAgain} className={`${btnDark} mt-5`}><RotateCcw className="h-4 w-4" /> Play Again</button>
          </div>
        </div>
      </section>
    );
  }

  const faceBase = 'flip-face relative overflow-hidden rounded-2xl p-6 text-[#111827] shadow-[0_10px_28px_-12px_rgba(17,24,39,0.35)] ring-1 ring-black/5';
  const bar = (c) => <span aria-hidden className="absolute inset-x-0 top-0 h-[3px]" style={{ background: c }} />;

  return (
    <section className="pt-5">
      {header}
      <div className="mx-auto mt-5 max-w-[520px] px-2">
        <div className="relative pb-3">
          {/* peek-out cards behind the active one */}
          <div aria-hidden className="absolute inset-0 -rotate-2 translate-y-2 rounded-2xl opacity-60 shadow-md ring-1 ring-black/5" style={{ background: PAPER[(idx + 2) % PAPER.length] }} />
          <div aria-hidden className="absolute inset-0 rotate-1 translate-y-1 rounded-2xl opacity-80 shadow-md ring-1 ring-black/5" style={{ background: PAPER[(idx + 1) % PAPER.length] }} />

          <div key={idx} className="deal flip-scene relative">
            <div className="flip-inner" style={{ transform: flipped ? 'rotateY(180deg)' : 'none' }}>
              {/* FRONT */}
              <div className={faceBase} style={{ backgroundColor: paper, ...DOTS, pointerEvents: flipped ? 'none' : 'auto' }} aria-hidden={flipped}>
                {bar(accent)}
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-[#111827] ring-1 ring-black/5">Question {idx + 1} of {n}</span>
                  <div className="flex items-center gap-1.5" aria-hidden>
                    {qs.map((_, i) => (
                      <span key={i} className={`h-2 w-2 rounded-full ${i === idx ? 'bg-primary' : answers[i] !== undefined ? 'bg-ok' : 'bg-black/15'}`} />
                    ))}
                  </div>
                </div>
                <p className="mt-3.5 text-[16px] font-semibold leading-snug">{q.q}</p>
                <div className="mt-4 space-y-2">
                  {q.options.map((o, oi) => {
                    const isRight = oi === q.answer;
                    const isChosen = chosen === oi;
                    let cls = 'border-black/5 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md';
                    if (has && isRight) cls = 'border-ok ring-1 ring-ok';
                    else if (has && isChosen) cls = 'border-rose-400 ring-1 ring-rose-400';
                    else if (has) cls = 'border-black/5 opacity-60';
                    return (
                      <button key={oi} type="button" disabled={has} tabIndex={flipped ? -1 : 0} onClick={() => pick(oi)}
                        className={`group flex w-full items-start gap-2.5 rounded-xl border bg-white px-3.5 py-2.5 text-left text-[13.5px] shadow-[0_1px_2px_rgba(17,24,39,0.06)] transition ${cls}`}>
                        <span className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition ${has ? 'bg-ice text-[#111827]' : 'bg-ice text-[#111827] group-hover:bg-primary group-hover:text-white'}`}>{String.fromCharCode(65 + oi)}</span>
                        <span className="flex-1 leading-snug">{o}</span>
                        {has && isRight && <CircleCheck className="h-[18px] w-[18px] shrink-0 text-ok" />}
                        {has && isChosen && !isRight && <CircleX className="h-[18px] w-[18px] shrink-0 text-rose-500" />}
                      </button>
                    );
                  })}
                </div>
                {has && (
                  <div className="mt-4 flex justify-end">
                    <button type="button" tabIndex={flipped ? -1 : 0} onClick={() => setFlipped(true)} className={btnDark}>See verdict <ArrowRight className="h-4 w-4" /></button>
                  </div>
                )}
              </div>

              {/* BACK */}
              <div className={`${faceBase} flip-back flex flex-col`}
                style={{ backgroundColor: has ? (correct ? '#ECFDF5' : '#FFF1F2') : paper, ...DOTS, pointerEvents: flipped ? 'auto' : 'none' }} aria-hidden={!flipped}>
                {bar(has ? (correct ? '#10B981' : '#F43F5E') : accent)}
                {has && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold text-white shadow-sm ${correct ? 'bg-ok' : 'bg-rose-500'}`}>
                        {correct ? <CircleCheck className="h-4 w-4" strokeWidth={2.5} /> : <CircleX className="h-4 w-4" strokeWidth={2.5} />}
                        {correct ? 'Correct!' : 'Not quite'}
                      </span>
                      <span className="text-xs font-semibold text-gray-500">Question {idx + 1} of {n}</span>
                    </div>
                    <div className="mt-3.5 rounded-xl bg-white p-4 text-[13.5px] shadow-sm ring-1 ring-black/5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-mute">Your answer</p>
                      <p className="mt-0.5 font-medium leading-snug">{String.fromCharCode(65 + chosen)}. {q.options[chosen]}</p>
                      {!correct && (
                        <div className="mt-2.5 rounded-lg bg-emerald-100 px-3 py-2 ring-1 ring-ok/60">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Correct answer</p>
                          <p className="mt-0.5 font-semibold leading-snug text-emerald-900">{String.fromCharCode(65 + q.answer)}. {q.options[q.answer]}</p>
                        </div>
                      )}
                      <p className="mt-3 border-t border-gray-100 pt-3 leading-relaxed text-gray-700">{q.explain}</p>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                      <button type="button" tabIndex={flipped ? 0 : -1} onClick={() => setFlipped(false)} className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-ink shadow-sm ring-1 ring-black/5 transition hover:bg-gray-50">
                        <RotateCcw className="h-4 w-4" /> Flip Back
                      </button>
                      <button type="button" tabIndex={flipped ? 0 : -1} onClick={next} className={btnDark}>
                        {idx === n - 1 ? 'See Final Score' : 'Next Card'} <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Author mode                                                         */
/* ------------------------------------------------------------------ */
function AttachFile({ step, onAdd, toast }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const fileRef = useRef(null);

  const add = () => {
    const clean = name.trim().replace(/[\\/]+/g, '-');
    if (!clean) { toast('Enter a file name first'); return; }
    if (step.files.some((f) => f.name === clean)) { toast(`${clean} is already attached`); return; }
    onAdd({ name: clean, content });
    setName(''); setContent(''); setOpen(false);
    toast(`Attached ${clean}`);
  };

  const upload = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { setName(f.name); setContent(String(r.result || '')); };
    r.onerror = () => toast('Could not read that file');
    r.readAsText(f);
    e.target.value = '';
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={btnIce}>
        <Plus className="h-4 w-4" /> Attach File to Step
      </button>
    );
  }
  return (
    <div className="pop rounded-xl bg-canvas p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div>
          <label className={labelCls} htmlFor={`fn-${step.id}`}>File name</label>
          <input id={`fn-${step.id}`} className={`${inputCls} font-mono`} placeholder="config.yaml" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="flex items-end">
          <input ref={fileRef} type="file" className="hidden" onChange={upload} aria-label="Upload a local file" />
          <button type="button" onClick={() => fileRef.current && fileRef.current.click()} className={btnIce}>
            <Upload className="h-4 w-4" /> Upload local file
          </button>
        </div>
      </div>
      <label className={`${labelCls} mt-3`} htmlFor={`fc-${step.id}`}>File content</label>
      <textarea id={`fc-${step.id}`} rows={6} className={`${areaCls} font-mono text-[13px]`} placeholder="Paste the file content here..." value={content} onChange={(e) => setContent(e.target.value)} />
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={add} className={btnDark}><Paperclip className="h-4 w-4" /> Add file</button>
        <button type="button" onClick={() => { setOpen(false); setName(''); setContent(''); }} className={btnIce}>Cancel</button>
      </div>
    </div>
  );
}

function StepEditor({ step, index, count, update, remove, toast }) {
  const setCheck = (i, v) => update({ checks: step.checks.map((c, j) => (j === i ? v : c)) });
  return (
    <section className="border-b border-gray-100 py-6" aria-label={`Step ${index + 1} editor`}>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{index + 1}</span>
          <h3 className="text-base font-bold text-ink">Step {index + 1}</h3>
        </div>
        <button type="button" disabled={count <= 1} onClick={remove} aria-label={`Delete step ${index + 1}`}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-danger transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40">
          <Trash2 className="h-4 w-4" /> Delete
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <label className={labelCls}>Step title</label>
          <input className={inputCls} placeholder="e.g. Enable the required APIs" value={step.title} onChange={(e) => update({ title: e.target.value })} />
        </div>
        <div>
          <label className={labelCls}>Instructions</label>
          <p className="-mt-1 mb-1.5 text-xs text-mute">Tip: wrap code in `backticks` and start a line with "- " for a bullet list.</p>
          <textarea rows={3} className={areaCls} placeholder="Short, concrete instructions for the learner." value={step.instructions} onChange={(e) => update({ instructions: e.target.value })} />
        </div>
        <div>
          <label className={labelCls}>CLI / code snippet</label>
          <textarea rows={4} className={`${areaCls} font-mono text-[13px]`} placeholder="gcloud services enable run.googleapis.com" value={step.code} onChange={(e) => update({ code: e.target.value })} />
        </div>
        <div>
          <label className={labelCls}>Expected output (optional)</label>
          <textarea rows={3} className={`${areaCls} font-mono text-[13px]`} placeholder="What the learner should see, e.g. STATUS: SUCCESS. Lines with SUCCESS, %, Index Scan etc. are highlighted." value={step.expectedOutput || ''} onChange={(e) => update({ expectedOutput: e.target.value })} />
        </div>
        <div>
          <label className={labelCls}>Pause &amp; Think Question</label>
          <textarea rows={2} className={areaCls} placeholder="A question learners should think about first. Always visible." value={step.thinkQuestion || ''} onChange={(e) => update({ thinkQuestion: e.target.value })} />
        </div>
        <div>
          <label className={labelCls}>Answer to Reveal</label>
          <textarea rows={2} className={areaCls} placeholder="A clear 1-2 sentence answer, shown when the learner clicks Reveal Answer." value={step.thinkAnswer || ''} onChange={(e) => update({ thinkAnswer: e.target.value })} />
        </div>

        <div>
          <label className={labelCls}>Concept Discovery Pills (Fog of War)</label>
          <p className="-mt-1 mb-2 text-xs text-mute">If the Term appears in the instructions it becomes a clickable pill there; otherwise it shows under the instructions.</p>
          <div className="space-y-2.5">
            {(step.concepts || []).map((c, i) => {
              const setC = (patch) => update({ concepts: step.concepts.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              return (
                <div key={i} className="rounded-xl bg-canvas p-3.5">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div><label className={labelCls}>Term</label><input className={`${inputCls} bg-white`} placeholder="Artifact Registry" value={c.term} onChange={(e) => setC({ term: e.target.value })} /></div>
                    <div><label className={labelCls}>What it is</label><input className={`${inputCls} bg-white`} placeholder="One crisp sentence" value={c.what} onChange={(e) => setC({ what: e.target.value })} /></div>
                    <div><label className={labelCls}>Why it matters</label><input className={`${inputCls} bg-white`} placeholder="Why it matters in this lab" value={c.whyHere} onChange={(e) => setC({ whyHere: e.target.value })} /></div>
                    <div><label className={labelCls}>Common trap</label><input className={`${inputCls} bg-white`} placeholder="A mistake to avoid" value={c.trap} onChange={(e) => setC({ trap: e.target.value })} /></div>
                  </div>
                  <button type="button" aria-label={`Delete concept ${i + 1}`} onClick={() => update({ concepts: step.concepts.filter((_, j) => j !== i) })}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-danger transition hover:bg-red-50"><Trash2 className="h-4 w-4" /> Delete</button>
                </div>
              );
            })}
          </div>
          <button type="button" onClick={() => update({ concepts: [...(step.concepts || []), { term: '', what: '', whyHere: '', trap: '' }] })} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:underline">
            <Plus className="h-4 w-4" /> Add Concept
          </button>
        </div>

        <div>
          <label className={labelCls}>Checkpoint items</label>
          <div className="space-y-2">
            {step.checks.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <input className={inputCls} placeholder={`Checkpoint ${i + 1}`} value={c} onChange={(e) => setCheck(i, e.target.value)} />
                <button type="button" aria-label={`Remove checkpoint ${i + 1}`} onClick={() => update({ checks: step.checks.filter((_, j) => j !== i) })}
                  className="rounded-xl p-2.5 text-mute transition hover:bg-red-50 hover:text-danger"><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => update({ checks: [...step.checks, ''] })} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:underline">
            <Plus className="h-4 w-4" /> Add checkpoint
          </button>
        </div>

        <div>
          <label className={labelCls}>Attached files</label>
          {step.files.length > 0 && (
            <ul className="mb-3 space-y-2">
              {step.files.map((f, i) => (
                <li key={f.name + i} className="flex items-center gap-3 rounded-lg bg-canvas px-3 py-2">
                  <FileIcon name={f.name} className="h-4 w-4" />
                  <span className="flex-1 truncate font-mono text-sm text-ink">{f.name}</span>
                  <span className="text-xs text-mute">{byteSize(f.content)}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => update({ files: step.files.filter((_, j) => j !== i) })}
                    className="rounded-lg p-1.5 text-mute transition hover:bg-red-50 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
          <AttachFile step={step} toast={toast} onAdd={(f) => update({ files: [...step.files, f] })} />
        </div>
      </div>
    </section>
  );
}

function AuthorView({ draft, setDraft, startFrom, onSave, onExport, toast }) {
  const set = (patch) => setDraft({ ...draft, ...patch });
  const updateStep = (id, patch) => set({ steps: draft.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const addStep = () => { set({ steps: [...draft.steps, blankStep()] }); toast('Step added'); };
  const delStep = (id) => set({ steps: draft.steps.filter((s) => s.id !== id) });

  return (
    <div className="mx-auto max-w-4xl px-8 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">{draft.isNew ? 'Create a new lab' : 'Edit lab'}</h1>
          <p className="text-sm text-mute">Fill in the blanks - no code required. Learners see changes as soon as you save.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => startFrom('current')} className={btnIce}><RotateCcw className="h-4 w-4" /> Reload current lab</button>
          <button type="button" onClick={() => startFrom('new')} className={btnIce}><Plus className="h-4 w-4" /> New blank lab</button>
        </div>
      </div>

      <section className="border-b border-gray-100 py-6">
        <h2 className="mb-4 text-sm font-semibold text-ink">Lab metadata</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="m-title">Title</label>
            <input id="m-title" className={inputCls} placeholder="e.g. Deploy a Containerized Microservice on Cloud Run" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="m-hook">Scenario hook</label>
            <textarea id="m-hook" rows={3} className={areaCls} placeholder="Two sentences of real-world context that make the lab matter." value={draft.hook} onChange={(e) => set({ hook: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="m-diff">Difficulty</label>
            <select id="m-diff" className={inputCls} value={draft.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
              {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="m-time">Estimated time</label>
            <input id="m-time" className={inputCls} placeholder="30 min" value={draft.time} onChange={(e) => set({ time: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="m-icon">Lab icon</label>
            <select id="m-icon" className={inputCls} value={draft.icon} onChange={(e) => set({ icon: e.target.value })}>
              {Object.keys(ICONS).map((k) => <option key={k} value={k}>{k[0].toUpperCase() + k.slice(1)}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="m-base">Files base URL (for curl)</label>
            <input id="m-base" className={`${inputCls} font-mono`} placeholder="https://example.com/my-lab" value={draft.filesBase || ''} onChange={(e) => set({ filesBase: e.target.value })} />
          </div>
        </div>
      </section>

      <section className="border-b border-gray-100 py-6" aria-label="Key Passport Variables">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><KeyRoundD className="h-4 w-4 text-primary" /> Key Passport Variables <span className="text-mute">({(draft.vars || []).length})</span></h2>
          <button type="button" onClick={() => set({ vars: [...(draft.vars || []), { name: '', bornIn: '', whereToFind: '', usedIn: '', ifWrong: '' }] })} className={btnIce}><Plus className="h-4 w-4" /> Add Variable</button>
        </div>
        {(draft.vars || []).length === 0 && <p className="text-sm text-mute">Define values learners must carry between steps (like PROJECT_ID). Use them in commands as $NAME.</p>}
        <div className="space-y-3">
          {(draft.vars || []).map((v, i) => {
            const setVar = (patch) => set({ vars: draft.vars.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
            return (
              <div key={i} className="rounded-xl bg-canvas p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><label className={labelCls}>Name</label><input className={`${inputCls} bg-white font-mono`} placeholder="PROJECT_ID" value={v.name} onChange={(e) => setVar({ name: e.target.value.replace(/[^A-Za-z0-9_]/g, '') })} /></div>
                  <div><label className={labelCls}>Born in</label><input className={`${inputCls} bg-white`} placeholder="Step 1" value={v.bornIn} onChange={(e) => setVar({ bornIn: e.target.value })} /></div>
                  <div className="sm:col-span-2"><label className={labelCls}>Where to find</label><input className={`${inputCls} bg-white`} placeholder="Where the learner gets the real value" value={v.whereToFind} onChange={(e) => setVar({ whereToFind: e.target.value })} /></div>
                  <div><label className={labelCls}>Used in</label><input className={`${inputCls} bg-white`} placeholder="Steps 1, 3" value={v.usedIn} onChange={(e) => setVar({ usedIn: e.target.value })} /></div>
                  <div><label className={labelCls}>If wrong</label><input className={`${inputCls} bg-white`} placeholder="What breaks" value={v.ifWrong} onChange={(e) => setVar({ ifWrong: e.target.value })} /></div>
                </div>
                <button type="button" onClick={() => set({ vars: draft.vars.filter((_, j) => j !== i) })} aria-label={`Delete variable ${i + 1}`}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-danger transition hover:bg-red-50"><Trash2 className="h-4 w-4" /> Delete</button>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex items-center justify-between pt-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><LayersD className="h-4 w-4 text-violet-600" /> Steps <span className="text-mute">({draft.steps.length})</span></h2>
        <button type="button" onClick={addStep} className={btnIce}><Plus className="h-4 w-4" /> Add Step</button>
      </div>

      {draft.steps.map((s, i) => (
        <StepEditor key={s.id} step={s} index={i} count={draft.steps.length}
          update={(p) => updateStep(s.id, p)} remove={() => delStep(s.id)} toast={toast} />
      ))}

      <button type="button" onClick={addStep}
        className="my-5 flex w-full items-center justify-center gap-2 rounded-xl bg-canvas py-4 text-sm font-semibold text-mute transition hover:bg-ice hover:text-ink">
        <Plus className="h-4 w-4" /> Add Step
      </button>

      {draft.quiz && draft.quiz.length > 0 && (
        <p className="mb-5 flex items-center gap-2 rounded-xl bg-ice px-4 py-3 text-sm text-ink">
          <TrophyD className="h-4 w-4 text-amberic" /> This lab keeps its {draft.quiz.length}-question Quick Check.
        </p>
      )}

      <div className="sticky bottom-0 z-30 -mx-8 border-t border-gray-100 bg-white/95 backdrop-blur">
        <div className="flex flex-wrap items-center justify-end gap-2 px-8 py-3">
          <button type="button" onClick={onExport} className={btnIce}><FileDown className="h-4 w-4" /> Export Standalone HTML</button>
          <button type="button" onClick={onSave} className={btnDark}><Save className="h-4 w-4" /> Save &amp; Preview Lab</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */
export default function App() {
  const stored = useMemo(loadStore, []);
  const [labs, setLabs] = useState(() => (stored ? stored.labs : clone(SAMPLE_LABS)));
  const [activeId, setActiveId] = useState(() => (stored && stored.labs.some((l) => l.id === stored.activeId) ? stored.activeId : (stored ? stored.labs[0].id : SAMPLE_LABS[0].id)));
  const [progressAll, setProgressAll] = useState(() => (stored && stored.progress) || {});
  const [mode, setMode] = useState('learner');
  const [cursor, setCursor] = useState(0);
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 900);
  const [modalFile, setModalFile] = useState(null);
  const [passportOpen, setPassportOpen] = useState(false);
  const [conceptOpen, setConceptOpen] = useState(null);
  const [xpPops, setXpPops] = useState([]);
  const xpKeys = useRef({});
  const [draft, setDraft] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimer = useRef(null);
  const mainRef = useRef(null);

  const lab = labs.find((l) => l.id === activeId) || labs[0];
  const progress = progressAll[lab.id] || { checks: {}, manual: {}, quiz: {} };

  const toast = (m) => {
    setToastMsg(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 2000);
  };

  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ labs, activeId, progress: progressAll })); } catch (e) { /* ignore */ }
  }, [labs, activeId, progressAll]);

  useEffect(() => { mainRef.current && mainRef.current.scrollTo({ top: 0 }); setConceptOpen(null); }, [cursor, mode, activeId]);

  const patchProgress = (fn) =>
    setProgressAll((all) => {
      const cur = all[lab.id] || { checks: {}, manual: {}, quiz: {} };
      return { ...all, [lab.id]: fn(cur) };
    });

  const isDone = (s) => {
    if (s.checks && s.checks.length) return s.checks.every((_, i) => progress.checks[`${s.id}:${i}`]);
    return !!progress.manual[s.id];
  };
  const doneCount = lab.steps.filter(isDone).length;
  const varValues = progress.vars || {};
  const setVarValue = (name, v) => {
    patchProgress((p) => ({ ...p, vars: { ...(p.vars || {}), [name]: v } }));
    if (String(v).trim()) award(`var:${name}`, XP_VALUES.var, 'Custom value applied');
  };
  const filledVars = (lab.vars || []).filter((v) => (varValues[v.name] || '').trim()).length;
  const quizAnswers = progress.quiz || {};
  const quizScore = (lab.quiz || []).reduce((n, q, i) => n + (quizAnswers[i] === q.answer ? 1 : 0), 0);
  const quizAnswered = Object.keys(quizAnswers).length;

  const discovered = progress.discovered || {};
  const xpEarned = progress.xp || {};
  const xpTotal = Object.values(xpEarned).reduce((a, b) => a + b, 0);

  const pushPop = (text) => {
    const id = uid();
    setXpPops((ps) => [...ps.slice(-2), { id, text }]);
    setTimeout(() => setXpPops((ps) => ps.filter((x) => x.id !== id)), 2000);
  };
  // Award XP once per unique key (per lab, persisted); never double-counts.
  const award = (key, amount, label) => {
    const seen = xpKeys.current[lab.id] || (xpKeys.current[lab.id] = new Set(Object.keys(xpEarned)));
    if (seen.has(key)) return;
    seen.add(key);
    patchProgress((p) => ({ ...p, xp: { ...(p.xp || {}), [key]: amount } }));
    pushPop(`+${amount} XP · ${label}`);
    const before = rankFor(xpTotal);
    const after = rankFor(xpTotal + amount);
    if (after.name !== before.name) setTimeout(() => pushPop(`Rank up · ${after.name}`), 350);
  };

  const openConcept = (stepId, concept, el) => {
    const key = `${stepId}:${concept.term}`;
    if (conceptOpen && conceptOpen.key === key) { setConceptOpen(null); return; }
    const r = el.getBoundingClientRect();
    setConceptOpen({ key, concept, rect: { top: r.top, bottom: r.bottom, left: r.left } });
    patchProgress((p) => ({ ...p, discovered: { ...(p.discovered || {}), [key]: true } }));
    award(`concept:${key}`, XP_VALUES.concept, 'Concept unlocked');
  };
  const openFile = (f) => { setModalFile(f); award(`file:${f.name}`, XP_VALUES.file, 'File inspected'); };

  const toggleCheck = (sid, i) => {
    const on = !progress.checks[`${sid}:${i}`];
    patchProgress((p) => ({ ...p, checks: { ...p.checks, [`${sid}:${i}`]: on } }));
    const st = lab.steps.find((x) => x.id === sid);
    if (on && st && st.checks.every((_, j) => j === i || progress.checks[`${sid}:${j}`])) award(`step:${sid}`, XP_VALUES.step, 'Step complete');
  };
  const toggleManual = (sid) => {
    if (!progress.manual[sid]) award(`step:${sid}`, XP_VALUES.step, 'Step complete');
    patchProgress((p) => ({ ...p, manual: { ...p.manual, [sid]: !p.manual[sid] } }));
  };

  const goTo = (c) => setCursor(c);
  const safeCursor = cursor === 'quiz' && (lab.quiz || []).length ? 'quiz' : Math.min(typeof cursor === 'number' ? cursor : 0, lab.steps.length - 1);

  const selectLab = (id) => {
    const target = labs.find((l) => l.id === id);
    if (!target) return;
    setActiveId(id);
    setCursor(0);
    if (mode === 'author') setDraft(clone(target));
  };

  const enterMode = (m) => {
    if (m === 'author' && (!draft || (!draft.isNew && draft.id !== lab.id))) setDraft(clone(lab));
    setMode(m);
  };

  const newLab = () => { setDraft(blankLab()); setMode('author'); };
  const startFrom = (what) => setDraft(what === 'new' ? blankLab() : clone(lab));

  const validate = () => {
    if (!draft.title.trim()) { toast('Give your lab a title first'); return false; }
    if (!draft.steps.length) { toast('Add at least one step'); return false; }
    const bad = draft.steps.findIndex((s) => !s.title.trim());
    if (bad >= 0) { toast(`Step ${bad + 1} needs a title`); return false; }
    return true;
  };

  const saveDraft = () => {
    if (!validate()) return;
    const saved = cleanLab(draft);
    setLabs((ls) => (ls.some((l) => l.id === saved.id) ? ls.map((l) => (l.id === saved.id ? saved : l)) : [...ls, saved]));
    setActiveId(saved.id);
    setCursor(0);
    setDraft(null);
    setMode('learner');
    toast('Lab saved - previewing as learner');
  };

  const exportDraft = () => {
    if (!validate()) return;
    const slug = (draft.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lab');
    downloadBlob(`${slug}.html`, buildStandaloneHtml(draft), 'text/html');
    toast('Exported standalone HTML');
  };

  const goToAny = (c) => { if (mode !== 'learner') setMode('learner'); setCursor(c); };

  return (
    <ConceptCtx.Provider value={{ discovered, open: openConcept }}>
    <div className="flex h-full flex-col gap-2.5 bg-canvas p-2.5 text-ink">
      <TopBar labs={labs} active={lab} mode={mode} setMode={enterMode} onSelect={selectLab} onNew={newLab}
        onPassport={() => setPassportOpen(true)} filled={filledVars} sidebarOpen={!collapsed} toggleSidebar={() => setCollapsed(!collapsed)} />
      <div className="flex min-h-0 flex-1">
        <div className={`shrink-0 overflow-hidden transition-[width,visibility] duration-300 ease-out ${collapsed ? 'invisible w-0' : 'visible w-[282px]'}`} aria-hidden={collapsed}>
          <div className="h-full w-[282px] pr-2.5">
            <Sidebar lab={lab} cursor={mode === 'learner' ? safeCursor : null} goTo={goToAny}
              openFile={openFile} isDone={isDone} doneCount={doneCount} quizScore={quizScore} quizAnswered={quizAnswered} xp={xpTotal} />
          </div>
        </div>
        <main ref={mainRef} className="relative min-h-0 flex-1 overflow-y-auto rounded-[18px] bg-white scroll-thin">
          {mode === 'learner' ? (
            <div className="mx-auto max-w-5xl px-8 py-6">
              <MissionHeader lab={lab} step={safeCursor === 'quiz' ? null : lab.steps[safeCursor]} />
              {safeCursor === 'quiz' ? (
                <QuizCard key={lab.id} lab={lab} answers={quizAnswers} score={quizScore}
                  answer={(qi, oi) => {
                    patchProgress((p) => ({ ...p, quiz: { ...p.quiz, [qi]: oi } }));
                    if (oi === lab.quiz[qi].answer) award(`quiz:${qi}`, XP_VALUES.quiz, 'Correct answer');
                  }}
                  reset={() => patchProgress((p) => ({ ...p, quiz: {} }))} />
              ) : (
                <StepCard key={lab.steps[safeCursor].id} lab={lab} step={lab.steps[safeCursor]} index={safeCursor}
                  progress={progress} values={varValues} toggleCheck={toggleCheck} toggleManual={toggleManual}
                  isDone={isDone} goTo={goTo} openFile={openFile} toast={toast} discovered={discovered} award={award} />
              )}
            </div>
          ) : (
            draft && <AuthorView draft={draft} setDraft={setDraft} startFrom={startFrom} onSave={saveDraft} onExport={exportDraft} toast={toast} />
          )}
        </main>
      </div>

      {passportOpen && <KeyPassport lab={lab} values={varValues} setValue={setVarValue} clearAll={() => patchProgress((p) => ({ ...p, vars: {} }))} onClose={() => setPassportOpen(false)} />}
      {modalFile && <FileModal file={modalFile} lab={lab} onClose={() => setModalFile(null)} toast={toast} />}
      {conceptOpen && <ConceptPopover data={conceptOpen} onClose={() => setConceptOpen(null)} />}
      <XpPops pops={xpPops} />
      <Toast msg={toastMsg} />
    </div>
    </ConceptCtx.Provider>
  );
}

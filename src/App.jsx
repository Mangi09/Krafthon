import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Container, Cloud, Rocket, Database, Activity, FileCode2, Check, ChevronDown, ChevronRight,
  PanelLeftClose, PanelLeftOpen, Copy, Download, Terminal, Lightbulb, X, Plus, Trash2, Upload,
  Eye, Pencil, Sparkles, Clock, ListChecks, FlaskConical, RotateCcw, ArrowRight, ArrowLeft,
  Link2, CircleCheck, CircleX, FileText, Save, FileDown, Layers, Trophy, Server, ShieldCheck,
  Gauge, Paperclip, Flag,
} from 'lucide-react';
import { SAMPLE_LABS } from './data.js';
import { buildStandaloneHtml } from './exportHtml.js';
import {
  uid, clone, copyText, downloadBlob, fileKind, highlightLine, byteSize, curlCommand, cleanLab,
} from './utils.js';

/* ------------------------------------------------------------------ */
/* constants                                                           */
/* ------------------------------------------------------------------ */
const ICONS = {
  container: Container, cloud: Cloud, rocket: Rocket, database: Database, activity: Activity,
  flask: FlaskConical, server: Server, shield: ShieldCheck, gauge: Gauge,
};
const LabIcon = ({ name, className = 'h-5 w-5' }) => {
  const I = ICONS[name] || FlaskConical;
  return <I className={className} strokeWidth={2} />;
};
const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];
const STORE_KEY = 'kraftlab-studio-v1';

const blankStep = () => ({
  id: uid(), title: '', instructions: '', code: '', hint: '', checks: [''], files: [],
});
const blankLab = () => ({
  id: uid(), isNew: true, icon: 'flask', title: '', hook: '', difficulty: 'Beginner', time: '20 min',
  filesBase: 'https://labs.example.com/my-lab', steps: [blankStep()], quiz: [],
});

function loadStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.labs) && d.labs.length) return d;
    }
  } catch (e) { /* storage unavailable */ }
  return null;
}

const pill = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold';
const btnIce =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-ice px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ice2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:opacity-50';
const btnDark =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-tile px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-black focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:opacity-50';
const inputCls =
  'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-gray-400 transition focus:border-gray-400 focus:outline-none focus:ring-2 focus:ring-ice2';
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
    <pre className="scroll-thin overflow-auto font-mono text-[13px] leading-6">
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

function CodeBlock({ code, toast }) {
  return (
    <div className="overflow-hidden rounded-xl bg-code">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="flex items-center gap-2 font-mono text-xs text-[#8B949E]">
          <Terminal className="h-3.5 w-3.5" /> terminal
        </span>
        <CopyButton text={code} onCopied={toast} />
      </div>
      <div className="p-4">
        <pre className="scroll-thin overflow-auto font-mono text-[13px] leading-6 text-[#E6EDF3]">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}

function FileChip({ file, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(file)}
      className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 font-mono text-[13px] text-ink transition hover:border-gray-300 hover:bg-ice"
    >
      <FileCode2 className="h-4 w-4 text-mute" /> {file.name}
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
        className="pop flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-6 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tile text-white">
            <FileCode2 className="h-5 w-5" />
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

        <div className="min-h-0 flex-1 overflow-auto bg-code p-5 scroll-thin">
          <Highlighted text={file.content} name={file.name} numbers />
        </div>

        <div className="border-t border-line bg-white px-6 py-4">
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
    <div className="relative min-w-0" ref={ref}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex max-w-[22rem] items-center gap-3 rounded-xl border border-line bg-white px-3 py-2 text-left transition hover:bg-ice">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-tile text-white">
          <LabIcon name={active.icon} className="h-4 w-4" />
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-mute">Active lab</span>
          <span className="block truncate text-sm font-semibold text-ink">{active.title || 'Untitled Lab'}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-mute transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="listbox" className="pop absolute left-0 top-full z-40 mt-2 w-[22rem] max-w-[90vw] rounded-2xl border border-line bg-white p-2 shadow-xl">
          {labs.map((l) => (
            <button key={l.id} type="button" role="option" aria-selected={l.id === active.id}
              onClick={() => { onSelect(l.id); setOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${l.id === active.id ? 'bg-ice' : 'hover:bg-ice/60'}`}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tile text-white">
                <LabIcon name={l.icon} className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{l.title}</span>
                <span className="block text-xs text-mute">{l.steps.length} steps - {l.difficulty} - {l.time}</span>
              </span>
              {l.id === active.id && <Check className="h-4 w-4 text-ok" />}
            </button>
          ))}
          <div className="my-1 border-t border-line" />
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

function TopBar({ labs, active, mode, setMode, onSelect, onNew }) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-white px-5">
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tile text-white"><FlaskConical className="h-5 w-5" /></span>
          <span className="hidden text-[15px] font-bold tracking-tight text-ink md:block">KraftLab Studio</span>
          <span className={`${pill} hidden bg-amberbg text-amberfg md:inline-flex`}>
            <Sparkles className="h-3.5 w-3.5 text-amberic" /> Pro
          </span>
        </div>
        <span className="hidden h-6 w-px bg-line md:block" />
        <LabSwitcher labs={labs} active={active} onSelect={onSelect} onNew={onNew} />
      </div>
      <div role="tablist" aria-label="Mode" className="flex shrink-0 rounded-xl bg-ice p-1">
        {[['learner', 'Learner', Eye], ['author', 'Author', Pencil]].map(([k, label, I]) => (
          <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${mode === k ? 'bg-white text-ink shadow-sm' : 'text-mute hover:text-ink'}`}>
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
  if (done) return <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ok text-white"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>;
  if (active) return <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink"><span className="h-2 w-2 rounded-full bg-ink" /></span>;
  return <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-xs font-semibold text-mute">{n}</span>;
}

function FileTree({ files, onOpen }) {
  return (
    <ul className="ml-6 mb-1 mt-0.5" aria-label="Attached files">
      {files.map((f, i) => {
        const last = i === files.length - 1;
        return (
          <li key={f.name + i} className="relative flex h-8 items-center pl-6">
            {!last && <span aria-hidden className="absolute bottom-0 left-0 top-0 border-l border-branch" />}
            <span aria-hidden className="absolute left-0 top-0 h-4 w-5 rounded-bl-lg border-b border-l border-branch" />
            <button type="button" onClick={() => onOpen(f)} title={f.name}
              className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-1 font-mono text-xs text-ink transition hover:bg-ice">
              <FileCode2 className="h-3.5 w-3.5 shrink-0 text-mute" />
              <span className="truncate">{f.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Sidebar({ lab, collapsed, setCollapsed, cursor, goTo, openFile, isDone, doneCount, quizScore, quizAnswered }) {
  const [listOpen, setListOpen] = useState(true);
  const [closedFiles, setClosedFiles] = useState({});
  const total = lab.steps.length;
  const hasQuiz = lab.quiz && lab.quiz.length > 0;

  if (collapsed) {
    return (
      <aside className="flex w-[72px] shrink-0 flex-col items-center gap-3 border-r border-line bg-white py-4">
        <button type="button" aria-label="Expand sidebar" onClick={() => setCollapsed(false)}
          className="rounded-xl p-2 text-mute transition hover:bg-ice hover:text-ink"><PanelLeftOpen className="h-5 w-5" /></button>
        <div className="flex flex-col items-center gap-2 overflow-y-auto scroll-thin">
          {lab.steps.map((s, i) => (
            <button key={s.id} type="button" title={s.title} aria-label={`Step ${i + 1}: ${s.title}`} onClick={() => goTo(i)}
              className={`rounded-xl p-2 ${cursor === i ? 'bg-ice' : 'hover:bg-ice/60'}`}>
              <StatusIcon done={isDone(s)} active={cursor === i} n={i + 1} />
            </button>
          ))}
          {hasQuiz && (
            <button type="button" title="End-of-Lab Quick Check" aria-label="End-of-Lab Quick Check" onClick={() => goTo('quiz')}
              className={`rounded-xl p-2 ${cursor === 'quiz' ? 'bg-ice' : 'hover:bg-ice/60'}`}>
              <Trophy className="h-5 w-5 text-amberic" />
            </button>
          )}
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-r border-line bg-white">
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <span className="truncate pr-2 text-xs font-semibold text-mute">{lab.title}</span>
        <button type="button" aria-label="Collapse sidebar" onClick={() => setCollapsed(true)}
          className="rounded-xl p-2 text-mute transition hover:bg-ice hover:text-ink"><PanelLeftClose className="h-5 w-5" /></button>
      </div>

      <div className="px-3">
        <button type="button" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}
          className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-mute transition hover:bg-ice/60">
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
                  <div className={`flex items-center rounded-xl transition ${active ? 'bg-ice' : 'hover:bg-ice/60'}`}>
                    <button type="button" onClick={() => goTo(i)} aria-current={active ? 'step' : undefined}
                      className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left">
                      <StatusIcon done={isDone(s)} active={active} n={i + 1} />
                      <span className={`truncate text-sm ${active ? 'font-semibold text-ink' : 'font-medium text-ink/90'}`}>{s.title}</span>
                    </button>
                    {hasFiles && (
                      <button type="button" aria-label={filesOpen ? 'Hide files' : 'Show files'} aria-expanded={filesOpen}
                        onClick={() => setClosedFiles({ ...closedFiles, [s.id]: filesOpen })}
                        className="mr-1.5 rounded-lg p-1.5 text-mute transition hover:bg-white hover:text-ink">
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
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${cursor === 'quiz' ? 'bg-ice' : 'hover:bg-ice/60'}`}>
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amberbg"><Flag className="h-3.5 w-3.5 text-amberic" /></span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">End-of-Lab Quick Check</span>
                  {quizAnswered > 0 && <span className={`${pill} bg-amberbg !py-0.5 text-amberfg`}>{quizScore}/{lab.quiz.length}</span>}
                </button>
              </li>
            )}
          </ul>
        )}
      </nav>

      <div className="border-t border-line p-4">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="font-semibold text-ink">{doneCount} of {total} steps done</span>
          <span className="text-xs text-mute">{total ? Math.round((doneCount / total) * 100) : 0}%</span>
        </div>
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-ice">
          <div className="h-full rounded-full bg-ok transition-all" style={{ width: `${total ? (doneCount / total) * 100 : 0}%` }} />
        </div>
        <button type="button" disabled={!hasQuiz} onClick={() => goTo('quiz')} className={`${btnIce} w-full`}>
          <Trophy className="h-4 w-4 text-amberic" /> {hasQuiz ? 'Jump to Quick Check' : 'No quick check in this lab'}
        </button>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Learner workspace                                                   */
/* ------------------------------------------------------------------ */
function MissionCard({ lab, doneCount }) {
  const total = lab.steps.length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;
  return (
    <section className="rounded-2xl border border-line bg-white p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-tile text-white"><LabIcon name={lab.icon} className="h-6 w-6" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight text-ink">{lab.title}</h1>
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-mute">{lab.hook}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={`${pill} bg-ice text-ink`}><Gauge className="h-3.5 w-3.5" /> {lab.difficulty}</span>
            <span className={`${pill} bg-ice text-ink`}><Clock className="h-3.5 w-3.5" /> {lab.time}</span>
            <span className={`${pill} bg-ice text-ink`}><Layers className="h-3.5 w-3.5" /> {total} steps</span>
          </div>
        </div>
      </div>
      <div className="mt-5">
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
          <span className="text-mute">Progress</span><span className={pct === 100 ? 'text-ok' : 'text-ink'}>{pct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-ice" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-ok transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </section>
  );
}

function StepCard({ lab, step, index, progress, toggleCheck, toggleManual, isDone, goTo, openFile, toast }) {
  const [hintOpen, setHintOpen] = useState(false);
  const done = isDone(step);
  const last = index === lab.steps.length - 1;
  const hasQuiz = lab.quiz && lab.quiz.length > 0;
  const hasChecks = step.checks && step.checks.length > 0;
  const checked = step.checks.filter((_, i) => progress.checks[`${step.id}:${i}`]).length;

  return (
    <section className="rounded-2xl border border-line bg-white p-6 sm:p-8">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-mute">Step {index + 1} of {lab.steps.length}</span>
        {done && <span className={`${pill} bg-emerald-50 text-emerald-700`}><Check className="h-3.5 w-3.5" strokeWidth={3} /> Complete</span>}
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-ink">{step.title}</h2>
      {step.instructions && <p className="mt-3 text-[15px] leading-relaxed text-gray-700">{step.instructions}</p>}

      {step.code && <div className="mt-5"><CodeBlock code={step.code} toast={toast} /></div>}

      {step.files && step.files.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-mute"><Paperclip className="h-3.5 w-3.5" /> Files for this step</p>
          <div className="flex flex-wrap gap-2">{step.files.map((f, i) => <FileChip key={f.name + i} file={f} onOpen={openFile} />)}</div>
        </div>
      )}

      {step.hint && (
        <div className="mt-6 rounded-xl border border-line bg-canvas p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amberbg"><Lightbulb className="h-4 w-4 text-amberic" /></span>
              <div>
                <p className="text-sm font-semibold text-ink">Pause &amp; Think</p>
                <p className="text-xs text-mute">Try to answer in your head before revealing.</p>
              </div>
            </div>
            <button type="button" aria-expanded={hintOpen} onClick={() => setHintOpen(!hintOpen)} className={btnIce}>
              {hintOpen ? 'Hide Hint' : 'Reveal Hint'}
              <ChevronDown className={`h-4 w-4 transition ${hintOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>
          {hintOpen && (
            <p className="pop mt-3 rounded-xl bg-amberbg px-4 py-3 text-sm leading-relaxed text-amberfg">{step.hint}</p>
          )}
        </div>
      )}

      <div className="mt-6 rounded-xl border border-line p-4">
        <div className="mb-3 flex items-center justify-between">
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
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition peer-focus-visible:ring-2 peer-focus-visible:ring-ink/30 ${on ? 'border-ok bg-ok' : 'border-gray-300 bg-white'}`}>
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

      <div className="mt-6 flex items-center justify-between gap-3">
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
            className={`${done ? 'bg-tile text-white shadow-md ring-4 ring-ok/20 hover:bg-black' : 'bg-ice text-ink hover:bg-ice2'} inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all`}>
            Next Step <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </section>
  );
}

function QuizCard({ lab, answers, answer, reset, score }) {
  const qs = lab.quiz || [];
  const answered = Object.keys(answers).length;
  const complete = answered === qs.length;
  return (
    <section className="rounded-2xl border border-line bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-mute">End-of-Lab Quick Check</span>
          <h2 className="text-2xl font-bold tracking-tight text-ink">Apply what you learned</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className={`${pill} bg-amberbg !px-3 !py-1.5 text-sm text-amberfg`} aria-live="polite">
            <Trophy className="h-4 w-4 text-amberic" /> Score {score} / {qs.length}
          </span>
          <button type="button" onClick={reset} className={btnIce}><RotateCcw className="h-4 w-4" /> Reset</button>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        {qs.map((q, qi) => {
          const chosen = answers[qi];
          const has = chosen !== undefined;
          return (
            <div key={qi} className="rounded-xl border border-line p-5">
              <p className="mb-3 text-[15px] font-semibold leading-relaxed text-ink"><span className="mr-2 text-mute">{qi + 1}.</span>{q.q}</p>
              <div className="space-y-2">
                {q.options.map((o, oi) => {
                  const isRight = oi === q.answer;
                  const isChosen = chosen === oi;
                  let cls = 'border-line bg-white hover:bg-ice';
                  if (has && isRight) cls = 'border-ok bg-emerald-50';
                  else if (has && isChosen) cls = 'border-rose-400 bg-rose-50';
                  else if (has) cls = 'border-line bg-white opacity-60';
                  return (
                    <button key={oi} type="button" disabled={has} onClick={() => answer(qi, oi)}
                      className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${cls}`}>
                      <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-ice text-xs font-bold text-ink">{String.fromCharCode(65 + oi)}</span>
                      <span className="flex-1 leading-relaxed text-ink">{o}</span>
                      {has && isRight && <CircleCheck className="h-5 w-5 shrink-0 text-ok" />}
                      {has && isChosen && !isRight && <CircleX className="h-5 w-5 shrink-0 text-rose-500" />}
                    </button>
                  );
                })}
              </div>
              {has && (
                <div className={`pop mt-3 rounded-xl px-4 py-3 text-sm leading-relaxed ${chosen === q.answer ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                  <strong>{chosen === q.answer ? 'Correct.' : 'Not quite.'}</strong> {q.explain}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {complete && (
        <div className="pop mt-6 flex items-center gap-3 rounded-xl bg-ice px-5 py-4">
          <Trophy className="h-6 w-6 text-amberic" />
          <p className="text-sm font-semibold text-ink">
            {score === qs.length ? 'Perfect score - lab complete.' : `You scored ${score} of ${qs.length}. Review the explanations, then reset to try again.`}
          </p>
        </div>
      )}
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
    <div className="pop rounded-xl border border-line bg-canvas p-4">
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
      <textarea id={`fc-${step.id}`} rows={6} className={`${inputCls} font-mono text-[13px]`} placeholder="Paste the file content here..." value={content} onChange={(e) => setContent(e.target.value)} />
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
    <section className="rounded-2xl border border-line bg-white p-6" aria-label={`Step ${index + 1} editor`}>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-tile text-sm font-bold text-white">{index + 1}</span>
          <h3 className="text-base font-bold text-ink">Step {index + 1}</h3>
        </div>
        <button type="button" disabled={count <= 1} onClick={remove} aria-label={`Delete step ${index + 1}`}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40">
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
          <textarea rows={3} className={inputCls} placeholder="Short, concrete instructions for the learner." value={step.instructions} onChange={(e) => update({ instructions: e.target.value })} />
        </div>
        <div>
          <label className={labelCls}>CLI / code snippet</label>
          <textarea rows={4} className={`${inputCls} font-mono text-[13px]`} placeholder="gcloud services enable run.googleapis.com" value={step.code} onChange={(e) => update({ code: e.target.value })} />
        </div>
        <div>
          <label className={labelCls}>Hint (Pause &amp; Think)</label>
          <textarea rows={2} className={inputCls} placeholder="A question that makes the learner think before moving on." value={step.hint} onChange={(e) => update({ hint: e.target.value })} />
        </div>

        <div>
          <label className={labelCls}>Checkpoint items</label>
          <div className="space-y-2">
            {step.checks.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <input className={inputCls} placeholder={`Checkpoint ${i + 1}`} value={c} onChange={(e) => setCheck(i, e.target.value)} />
                <button type="button" aria-label={`Remove checkpoint ${i + 1}`} onClick={() => update({ checks: step.checks.filter((_, j) => j !== i) })}
                  className="rounded-xl p-2.5 text-mute transition hover:bg-rose-50 hover:text-rose-600"><X className="h-4 w-4" /></button>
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
                <li key={f.name + i} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                  <FileCode2 className="h-4 w-4 text-mute" />
                  <span className="flex-1 truncate font-mono text-sm text-ink">{f.name}</span>
                  <span className="text-xs text-mute">{byteSize(f.content)}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => update({ files: step.files.filter((_, j) => j !== i) })}
                    className="rounded-lg p-1.5 text-mute transition hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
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
    <div className="mx-auto max-w-3xl space-y-5 px-6 py-8 pb-32">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{draft.isNew ? 'Create a new lab' : 'Edit lab'}</h1>
          <p className="text-sm text-mute">Fill in the blanks - no code required. Learners see changes as soon as you save.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => startFrom('current')} className={btnIce}><RotateCcw className="h-4 w-4" /> Reload current lab</button>
          <button type="button" onClick={() => startFrom('new')} className={btnIce}><Plus className="h-4 w-4" /> New blank lab</button>
        </div>
      </div>

      <section className="rounded-2xl border border-line bg-white p-6">
        <h2 className="mb-4 text-base font-bold text-ink">Lab metadata</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="m-title">Title</label>
            <input id="m-title" className={inputCls} placeholder="e.g. Deploy a Containerized Microservice on Cloud Run" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="m-hook">Scenario hook</label>
            <textarea id="m-hook" rows={3} className={inputCls} placeholder="Two sentences of real-world context that make the lab matter." value={draft.hook} onChange={(e) => set({ hook: e.target.value })} />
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

      <div className="flex items-center justify-between pt-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink"><Layers className="h-4 w-4 text-mute" /> Steps <span className="text-mute">({draft.steps.length})</span></h2>
        <button type="button" onClick={addStep} className={btnIce}><Plus className="h-4 w-4" /> Add Step</button>
      </div>

      {draft.steps.map((s, i) => (
        <StepEditor key={s.id} step={s} index={i} count={draft.steps.length}
          update={(p) => updateStep(s.id, p)} remove={() => delStep(s.id)} toast={toast} />
      ))}

      <button type="button" onClick={addStep}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-gray-300 bg-white py-5 text-sm font-semibold text-mute transition hover:border-gray-400 hover:bg-ice hover:text-ink">
        <Plus className="h-4 w-4" /> Add Step
      </button>

      {draft.quiz && draft.quiz.length > 0 && (
        <p className="flex items-center gap-2 rounded-xl bg-ice px-4 py-3 text-sm text-ink">
          <Trophy className="h-4 w-4 text-amberic" /> This lab keeps its {draft.quiz.length}-question Quick Check.
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-end gap-2 px-6 py-3">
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

  useEffect(() => { mainRef.current && mainRef.current.scrollTo({ top: 0 }); }, [cursor, mode, activeId]);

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
  const quizAnswers = progress.quiz || {};
  const quizScore = (lab.quiz || []).reduce((n, q, i) => n + (quizAnswers[i] === q.answer ? 1 : 0), 0);
  const quizAnswered = Object.keys(quizAnswers).length;

  const toggleCheck = (sid, i) =>
    patchProgress((p) => ({ ...p, checks: { ...p.checks, [`${sid}:${i}`]: !p.checks[`${sid}:${i}`] } }));
  const toggleManual = (sid) => patchProgress((p) => ({ ...p, manual: { ...p.manual, [sid]: !p.manual[sid] } }));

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

  return (
    <div className="flex h-full flex-col bg-canvas text-ink">
      <TopBar labs={labs} active={lab} mode={mode} setMode={enterMode} onSelect={selectLab} onNew={newLab} />

      {mode === 'learner' ? (
        <div className="flex min-h-0 flex-1">
          <Sidebar lab={lab} collapsed={collapsed} setCollapsed={setCollapsed} cursor={safeCursor} goTo={goTo}
            openFile={setModalFile} isDone={isDone} doneCount={doneCount} quizScore={quizScore} quizAnswered={quizAnswered} />
          <main ref={mainRef} className="relative min-w-0 flex-1 overflow-y-auto scroll-thin">
            <div className="mx-auto max-w-3xl space-y-5 px-6 py-8">
              <MissionCard lab={lab} doneCount={doneCount} />
              {safeCursor === 'quiz' ? (
                <QuizCard lab={lab} answers={quizAnswers} score={quizScore}
                  answer={(qi, oi) => patchProgress((p) => ({ ...p, quiz: { ...p.quiz, [qi]: oi } }))}
                  reset={() => patchProgress((p) => ({ ...p, quiz: {} }))} />
              ) : (
                <StepCard key={lab.steps[safeCursor].id} lab={lab} step={lab.steps[safeCursor]} index={safeCursor}
                  progress={progress} toggleCheck={toggleCheck} toggleManual={toggleManual}
                  isDone={isDone} goTo={goTo} openFile={setModalFile} toast={toast} />
              )}
            </div>
          </main>
        </div>
      ) : (
        <main ref={mainRef} className="relative min-h-0 flex-1 overflow-y-auto scroll-thin">
          {draft && <AuthorView draft={draft} setDraft={setDraft} startFrom={startFrom} onSave={saveDraft} onExport={exportDraft} toast={toast} />}
        </main>
      )}

      {modalFile && <FileModal file={modalFile} lab={lab} onClose={() => setModalFile(null)} toast={toast} />}
      <Toast msg={toastMsg} />
    </div>
  );
}

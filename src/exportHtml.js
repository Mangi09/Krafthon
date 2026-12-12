import { cleanLab } from './utils.js';

// Builds a clean, dependency-free HTML file containing the lab as embedded JSON
// plus a tiny vanilla renderer (works offline, no build step).
export function buildStandaloneHtml(rawLab) {
  const lab = cleanLab(rawLab);
  const json = JSON.stringify(lab, null, 2).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' ');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

  const script = `
var LAB = JSON.parse(document.getElementById('lab-data').textContent);
var app = document.getElementById('app');
function h(tag, cls, text){ var e=document.createElement(tag); if(cls) e.className=cls; if(text!=null) e.textContent=text; return e; }
function inline(el, t){ t.split(String.fromCharCode(96)).forEach(function(part,i){ if(i%2){ var c=document.createElement('code'); c.textContent=part; el.appendChild(c); } else { el.appendChild(document.createTextNode(part)); } }); }
function rich(text){
  var box=h('div','rich'); var ul=null;
  String(text||'').split('\\n').forEach(function(line){
    var m=line.match(/^\\s*-\\s+(.*)$/);
    if(m){ if(!ul){ ul=h('ul'); box.appendChild(ul); } var li=h('li'); inline(li,m[1]); ul.appendChild(li); }
    else if(line.trim()){ ul=null; var p=h('p'); inline(p,line.trim()); box.appendChild(p); }
  }); return box;
}
function copy(t, btn){
  var done=function(){ var o=btn.textContent; btn.textContent='Copied'; setTimeout(function(){btn.textContent=o;},1200); };
  if(navigator.clipboard){ navigator.clipboard.writeText(t).then(done, done); } else { done(); }
}
function dl(name, content){
  var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([content],{type:'text/plain'})); a.download=name; document.body.appendChild(a); a.click(); a.remove();
}
var head=h('header','head'); head.appendChild(h('h1',null,LAB.title)); head.appendChild(h('p','hook',LAB.hook||''));
var meta=h('div','meta'); meta.appendChild(h('span','pill',LAB.difficulty||'')); meta.appendChild(h('span','pill',LAB.time||'')); head.appendChild(meta);
var bar=h('div','bar'); var fill=h('i'); bar.appendChild(fill); head.appendChild(bar);
var prog=h('p','small'); head.appendChild(prog); app.appendChild(head);
if(LAB.vars && LAB.vars.length){
  var kp=h('section','card'); kp.appendChild(h('h2',null,'Key Passport'));
  var tb=document.createElement('table'); tb.className='tbl';
  var hr=document.createElement('tr'); ['Variable','Born in','Where to find','Used in','If wrong'].forEach(function(t){ hr.appendChild(h('th',null,t)); }); tb.appendChild(hr);
  LAB.vars.forEach(function(v){ var r=document.createElement('tr'); [ '$'+v.name, v.bornIn, v.whereToFind, v.usedIn, v.ifWrong ].forEach(function(t){ r.appendChild(h('td',null,t||'')); }); tb.appendChild(r); });
  kp.appendChild(tb); app.appendChild(kp);
}
var total=0, done=0;
LAB.steps.forEach(function(s,i){
  var card=h('section','card'); card.appendChild(h('h2',null,(i+1)+'. '+s.title));
  if(s.instructions) card.appendChild(rich(s.instructions));
  if(s.code){ var w=h('div','code'); var b=h('button','btn','Copy'); b.onclick=function(){copy(s.code,b)}; w.appendChild(b); w.appendChild(h('pre',null,s.code)); card.appendChild(w); }
  (s.concepts||[]).forEach(function(c){ var d=h('details','concept'); d.appendChild(h('summary',null,'Concept: '+c.term)); d.appendChild(h('p',null,'What it is: '+c.what)); d.appendChild(h('p',null,'Why it matters here: '+c.whyHere)); if(c.trap) d.appendChild(h('p',null,'Common trap: '+c.trap)); card.appendChild(d); });
  if(s.expectedOutput){ card.appendChild(h('p','small','Expected output')); card.appendChild(h('pre','codeblock',s.expectedOutput)); }
  (s.files||[]).forEach(function(f){
    var d=h('details','file'); d.appendChild(h('summary',null,f.name));
    var row=h('div','row'); var b1=h('button','btn dark','Download'); b1.onclick=function(){dl(f.name,f.content)};
    var b2=h('button','btn dark','Copy'); b2.onclick=function(){copy(f.content,b2)}; row.appendChild(b1); row.appendChild(b2); d.appendChild(row);
    d.appendChild(h('pre','codeblock',f.content)); card.appendChild(d);
  });
  if(s.thinkQuestion||s.thinkAnswer){ var tb=h('div','think'); tb.appendChild(h('strong',null,'Pause & Think')); if(s.thinkQuestion) tb.appendChild(rich(s.thinkQuestion)); if(s.thinkAnswer){ var hd=h('details'); hd.appendChild(h('summary',null,'Reveal answer')); hd.appendChild(rich(s.thinkAnswer)); tb.appendChild(hd); } card.appendChild(tb); }
  (s.checks||[]).forEach(function(c){
    total++; var l=h('label','check'); var cb=document.createElement('input'); cb.type='checkbox';
    cb.onchange=function(){ done+=cb.checked?1:-1; update(); };
    l.appendChild(cb); l.appendChild(h('span',null,c)); card.appendChild(l);
  });
  app.appendChild(card);
});
if(LAB.quiz && LAB.quiz.length){
  var q=h('section','card'); q.appendChild(h('h2',null,'Quick Check')); var score=h('p','small','Score: 0 / '+LAB.quiz.length); q.appendChild(score); var sc=0;
  LAB.quiz.forEach(function(item,qi){
    var box=h('div','q'); box.appendChild(h('p','qt',(qi+1)+'. '+item.q)); var fb=h('p','small'); var locked=false;
    item.options.forEach(function(o,oi){
      var b=h('button','opt',o); b.onclick=function(){
        if(locked) return; locked=true;
        if(oi===item.answer){ b.className='opt good'; sc++; fb.textContent='Correct. '+item.explain; } else { b.className='opt bad'; fb.textContent='Not quite. '+item.explain; }
        score.textContent='Score: '+sc+' / '+LAB.quiz.length;
      }; box.appendChild(b);
    }); box.appendChild(fb); q.appendChild(box);
  });
  app.appendChild(q);
}
function update(){ var p=total?Math.round(done/total*100):0; fill.style.width=p+'%'; prog.textContent=done+' of '+total+' checkpoints complete'; }
update();
`;

  const css = `
*{box-sizing:border-box}body{margin:0;background:#F6F7F9;color:#111827;font:15px/1.55 'Google Sans','Plus Jakarta Sans',system-ui,sans-serif}
#app{max-width:820px;margin:0 auto;padding:32px 20px 64px;display:flex;flex-direction:column;gap:16px}
.head,.card{background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:24px}
h1{margin:0 0 6px;font-size:24px;letter-spacing:-.01em}h2{margin:0 0 8px;font-size:18px}p{margin:0 0 12px;color:#374151}.hook,.small{color:#6B7280}.small{font-size:13px;margin:8px 0 0}
.meta{display:flex;gap:8px;margin:8px 0 14px}.pill{background:#EEF1F8;border-radius:999px;padding:3px 12px;font-size:12px;font-weight:600}
.bar{height:8px;background:#EEF1F8;border-radius:99px;overflow:hidden}.bar i{display:block;height:100%;width:0;background:#10B981;transition:width .3s}
.code{position:relative;margin:12px 0}.code pre,.codeblock{background:#161B22;color:#E6EDF3;border-radius:12px;padding:16px;overflow:auto;font:13px/1.6 'JetBrains Mono',ui-monospace,monospace;margin:0;white-space:pre}
.code .btn{position:absolute;top:8px;right:8px}.btn{border:0;border-radius:8px;padding:5px 12px;font:600 12px Inter,system-ui,sans-serif;background:#EEF1F8;cursor:pointer;color:#111827}.btn:hover{background:#E2E8F5}.btn.dark{background:#1E242B;color:#fff}
details{margin:10px 0}summary{cursor:pointer;font-weight:600}.file summary{font-family:'JetBrains Mono',monospace;font-size:13px;background:#EEF1F8;border-radius:10px;padding:8px 12px;list-style:none}
.row{display:flex;gap:8px;margin:8px 0}.think{background:#FEF6E4;border-radius:12px;padding:12px 16px;color:#9A6700;margin:12px 0}.think p,.think summary{color:#9A6700}.think details{margin:8px 0 0}
.check{display:flex;gap:10px;align-items:center;padding:8px 0}.check input{width:18px;height:18px;accent-color:#10B981}
.rich{max-width:68ch;line-height:1.6}.rich p{margin:0 0 8px}.rich ul{margin:0 0 8px;padding-left:20px}.rich code{background:#F3F4F6;color:#111827;font:12.5px 'JetBrains Mono',monospace;padding:2px 6px;border-radius:6px}.concept{background:#EFF6FF;border-radius:12px;padding:8px 14px;margin:8px 0}.concept summary{color:#1D4ED8}.concept p{margin:6px 0;font-size:13px}.tbl{border-collapse:collapse;width:100%;font-size:13px}.tbl th,.tbl td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid #E5E7EB}.tbl th{color:#6B7280;font-size:11px;text-transform:uppercase}.q{margin-top:14px}.qt{font-weight:600;color:#111827}.opt{display:block;width:100%;text-align:left;margin:6px 0;padding:10px 14px;border:1px solid #E5E7EB;border-radius:12px;background:#fff;font:inherit;cursor:pointer}.opt:hover{background:#EEF1F8}.opt.good{border-color:#10B981;background:#ECFDF5}.opt.bad{border-color:#E11D48;background:#FFF1F2}
`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(lab.title)}</title>
<style>${css}</style>
</head>
<body>
<div id="app"></div>
<script type="application/json" id="lab-data">${json}<\/script>
<script>${script}<\/script>
</body>
</html>
`;
}

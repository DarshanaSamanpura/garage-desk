/* Structure check for the course content. Run from the repo root: node docs/manual/course/check_course.js . */
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=process.argv[2], course=path.join(root,'docs/manual/course');
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(course,'lessons.js'),'utf8'),ctx);
for(let n=2;n<=14;n++) vm.runInContext(fs.readFileSync(path.join(course,`lessons/l${n}.js`),'utf8').replace(/\bCOURSE_LESSON\(/,'window.COURSE_LESSON('),ctx);
const C=ctx.window.COURSE; let errs=[], steps=0, qs=0;
const anchors={};
function hasAnchor(file,id){ const p=path.join(root,'docs/manual',file); if(!fs.existsSync(p)) return false; if(!id) return true;
  anchors[p]=anchors[p]||fs.readFileSync(p,'utf8'); return anchors[p].includes(`id="${id}"`);}
for(const l of C.lessons){
  if(!l.ready){errs.push(`${l.id} not ready`);continue;}
  const sids=new Set();
  for(const s of l.steps){ steps++;
    if(sids.has(s.id)) errs.push(`${l.id}/${s.id} dup step id`); sids.add(s.id);
    if(!s.checks||!s.checks.length) errs.push(`${l.id}/${s.id} no checks`);
    const qids=new Set();
    for(const q of s.checks||[]){ qs++;
      if(q.type!=='mc') errs.push(`${l.id}/${s.id}/${q.id} type ${q.type}`);
      if(qids.has(q.id)) errs.push(`${l.id}/${s.id}/${q.id} dup q id`); qids.add(q.id);
      const ok=(q.options||[]).filter(o=>o.ok).length; if(ok!==1) errs.push(`${l.id}/${s.id}/${q.id} ok=${ok}`);
      (q.options||[]).forEach((o,i)=>{ if(!o.why||!o.why.trim()) errs.push(`${l.id}/${s.id}/${q.id} opt${i} no why`);});
    }
    for(const r of s.read||[]){ const m=r.href.match(/^\.\.\/([^#]+)(?:#(.+))?$/); if(!m||!hasAnchor(m[1],m[2])) errs.push(`${l.id}/${s.id} bad link ${r.href}`);}
    for(const h of s.hood||[]){ const p=h.path.split(/[ :(]/)[0]; if(!fs.existsSync(path.join(root,p))) errs.push(`${l.id}/${s.id} missing hood path ${h.path}`);}
  }
  console.log(`${l.id}: ${l.steps.length} steps, ${l.steps.reduce((a,s)=>a+s.checks.length,0)} questions, ${l.minutes} min`);
}
console.log(`TOTAL ${steps} steps, ${qs} questions`); console.log(errs.length?errs.join('\n'):'NO ERRORS');

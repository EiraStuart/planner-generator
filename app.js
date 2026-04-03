// Simple Planner Generator app.js
const STORAGE_KEY = 'pg_tasks_v1';
const SETTINGS_KEY = 'pg_settings_v1';

function qs(id){return document.getElementById(id)}

function load(){
  const t = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')
  return {tasks:t, settings:s}
}

function save(tasks){ localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)) }
function saveSettings(s){ localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)) }

function renderTasks(){
  const {tasks} = load();
  const ul = qs('taskList'); ul.innerHTML = '';
  tasks.forEach(task=>{
    const li = document.createElement('li');
    li.textContent = `${task.title} — ${task.minutes}m — diff ${task.difficulty}${task.time?(' — @'+task.time):''}${task.category?(' — '+task.category):''}`;
    const del = document.createElement('button'); del.textContent='Delete'; del.className='button-inline';
    del.onclick = ()=>{ removeTask(task.id) }
    li.appendChild(del);
    ul.appendChild(li);
  })
}

function addTask(){
  const title = qs('title').value.trim();
  const minutes = parseInt(qs('minutes').value,10);
  const difficulty = parseInt(qs('difficulty').value,10);
  const time = qs('time').value.trim();
  const category = qs('category').value.trim();
  if(!title || !minutes || minutes<=0){ alert('Enter title and minutes'); return }
  const {tasks} = load();
  tasks.push({id:Date.now().toString(), title, minutes, difficulty, time: time||null, category:category||null});
  save(tasks); renderTasks();
  qs('title').value=''; qs('minutes').value=''; qs('time').value=''; qs('category').value='';
}

function removeTask(id){ const {tasks} = load(); const next = tasks.filter(t=>t.id!==id); save(next); renderTasks(); }

function parseHM(hm){ if(!hm) return null; const m = hm.match(/^(\d{1,2}):(\d{2})$/); if(!m) return null; const hh = parseInt(m[1],10), mm=parseInt(m[2],10); return hh*60+mm }
function formatHM(mins){ const hh = Math.floor(mins/60); const mm = mins%60; return ('0'+hh).slice(-2)+ ':' + ('0'+mm).slice(-2) }

function generate(){
  const data = load(); const tasks = data.tasks.slice();
  const start = parseHM(qs('startTime').value) || 9*60;
  const end = parseHM(qs('endTime').value) || 17*60;
  saveSettings({start:qs('startTime').value, end:qs('endTime').value});
  if(end<=start){ alert('End must be after start'); return }

  // Fixed tasks (with a time)
  const fixed = tasks.filter(t=>t.time && parseHM(t.time)!==null).map(t=>({...t, startM:parseHM(t.time)})).sort((a,b)=>a.startM-b.startM);
  const flex = tasks.filter(t=>!t.time || parseHM(t.time)===null);
  // sort flex by difficulty desc, then minutes desc
  flex.sort((a,b)=> (b.difficulty - a.difficulty) || (b.minutes - a.minutes) );

  const schedule = [];
  // add fixed tasks, but clip if outside day
  fixed.forEach(f=>{ if(f.startM < start || f.startM >= end) return; schedule.push({start:f.startM, end: f.startM + f.minutes, title:f.title, category:f.category}) })
  // sort schedule by start
  schedule.sort((a,b)=>a.start-b.start);

  // build free windows between start and end taking fixed tasks into account
  const windows = [];
  let cursor = start;
  for(const s of schedule){ if(s.start>cursor) windows.push({start:cursor,end:s.start}); cursor = Math.max(cursor, s.end); }
  if(cursor<end) windows.push({start:cursor,end:end});

  // fill windows with flex tasks
  const used = new Set();
  for(const w of windows){ let cur = w.start;
    for(const t of flex){ if(used.has(t.id)) continue; if(cur + t.minutes <= w.end){ schedule.push({start:cur, end:cur + t.minutes, title:t.title, category:t.category}); cur += t.minutes; used.add(t.id); } }
  }

  // any remaining tasks that didn't fit are listed as unscheduled
  const unscheduled = flex.filter(t=>!used.has(t.id));

  // finalize schedule sort
  schedule.sort((a,b)=>a.start-b.start);

  renderSchedule(schedule, unscheduled);
}

function renderSchedule(schedule, unscheduled){ const el = qs('schedule'); el.innerHTML='';
  schedule.forEach(s=>{
    const d = document.createElement('div'); d.className='slot';
    d.innerHTML = `<strong>${formatHM(s.start)} - ${formatHM(s.end)}</strong><div class="meta">${s.title}${s.category?(' — '+s.category):''}</div>`;
    el.appendChild(d);
  });
  if(unscheduled && unscheduled.length){ const h = document.createElement('div'); h.style.marginTop='12px'; h.innerHTML = '<strong>Unscheduled (no time left):</strong>';
    unscheduled.forEach(u=>{ const p=document.createElement('div'); p.textContent = `${u.title} — ${u.minutes}m — diff ${u.difficulty}`; h.appendChild(p)}); el.appendChild(h);
  }
}

function clearAll(){ if(!confirm('Clear all tasks?')) return; localStorage.removeItem(STORAGE_KEY); renderTasks(); qs('schedule').innerHTML=''; }

// init
qs('addBtn').addEventListener('click', addTask);
qs('generateBtn').addEventListener('click', generate);
qs('clearBtn').addEventListener('click', clearAll);

// load settings
const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); if(settings.start) qs('startTime').value = settings.start; if(settings.end) qs('endTime').value = settings.end;
renderTasks();

// expose for debugging
window._pg = {load, generate}

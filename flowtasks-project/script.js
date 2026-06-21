// ─── State ─────────────────────────────────────────────────────────────────
let tasks = JSON.parse(localStorage.getItem('flowtasks') || '[]');
let editId = null;
let currentFilter = 'all';

// Seed demo tasks if empty
if(tasks.length === 0){
  const now = Date.now();
  tasks = [
    {id:'t1',title:'Finalize UI Architecture',desc:'Review state management and design tokens integration.',priority:'critical',category:'System Architecture',due: new Date(now+3600000).toISOString(),done:false,createdAt:now},
    {id:'t2',title:'Content Strategy Review',desc:'Sync with the creative team for Q4 social campaign.',priority:'medium',category:'Marketing',due: new Date(now+95400000).toISOString(),done:false,createdAt:now},
    {id:'t3',title:'Server Infrastructure Update',desc:'',priority:'high',category:'Operations',due: new Date(now-3600000).toISOString(),done:false,createdAt:now},
  ];
  save();
}

function save(){localStorage.setItem('flowtasks',JSON.stringify(tasks))}

// ─── Clock ──────────────────────────────────────────────────────────────────
function updateClock(){
  const n=new Date();
  document.getElementById('clock').textContent=
    n.toLocaleTimeString('en-US',{hour12:false});
}
setInterval(updateClock,1000);updateClock();

// ─── Neural Noise WebGL Background ──────────────────────────────────────────
(function initNeuralNoise(){
  const canvas = document.getElementById('bg');
  const dpr = Math.min(window.devicePixelRatio, 2);
  let gl, uniforms;
  const pointer = { x: 0, y: 0, tX: 0.5, tY: 0.5 };

  const vsSource = `
    precision mediump float;
    varying vec2 vUv;
    attribute vec2 a_position;
    void main(){
      vUv = 0.5*(a_position+1.0);
      gl_Position = vec4(a_position,0.0,1.0);
    }`;

  const fsSource = `
    precision mediump float;
    varying vec2 vUv;
    uniform float u_time;
    uniform float u_ratio;
    uniform vec2  u_pointer_position;
    uniform vec3  u_color;
    uniform float u_speed;
    vec2 rotate(vec2 uv, float th){
      return mat2(cos(th),sin(th),-sin(th),cos(th))*uv;
    }
    float neuro_shape(vec2 uv, float t, float p){
      vec2 sine_acc=vec2(0.0);
      vec2 res=vec2(0.0);
      float scale=8.0;
      for(int j=0;j<15;j++){
        uv=rotate(uv,1.0);
        sine_acc=rotate(sine_acc,1.0);
        vec2 layer=uv*scale+float(j)+sine_acc-t;
        sine_acc+=sin(layer)+2.4*p;
        res+=(0.5+0.5*cos(layer))/scale;
        scale*=1.2;
      }
      return res.x+res.y;
    }
    void main(){
      vec2 uv=0.5*vUv;
      uv.x*=u_ratio;
      vec2 ptr=vUv-u_pointer_position;
      ptr.x*=u_ratio;
      float p=clamp(length(ptr),0.0,1.0);
      p=0.5*pow(1.0-p,2.0);
      float t=u_speed*u_time;
      float noise=neuro_shape(uv,t,p);
      noise=1.2*pow(noise,3.0);
      noise+=pow(noise,10.0);
      noise=max(0.0,noise-0.5);
      noise*=(1.0-length(vUv-0.5));
      vec3 col=u_color*noise;
      gl_FragColor=vec4(col,noise*0.92);
    }`;

  function createShader(type, src){
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){
      console.error('Shader error:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  function getUniforms(prog){
    const u = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){
      const name = gl.getActiveUniform(prog,i).name;
      u[name] = gl.getUniformLocation(prog, name);
    }
    return u;
  }

  function resize(){
    canvas.width  = window.innerWidth  * dpr;
    canvas.height = window.innerHeight * dpr;
    if(gl){
      gl.viewport(0, 0, canvas.width, canvas.height);
      if(uniforms && uniforms.u_ratio)
        gl.uniform1f(uniforms.u_ratio, canvas.width/canvas.height);
    }
  }

  // Init WebGL
  gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: false });
  if(!gl){ console.warn('WebGL not supported, falling back to 2D lines'); initFallbackBg(); return; }

  const vs = createShader(gl.VERTEX_SHADER,  vsSource);
  const fs = createShader(gl.FRAGMENT_SHADER, fsSource);
  if(!vs || !fs) return;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog, gl.LINK_STATUS)){ console.error('Link error'); return; }

  uniforms = getUniforms(prog);
  const verts = new Float32Array([-1,-1, 1,-1, -1,1, 1,1]);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.useProgram(prog);
  const pos = gl.getAttribLocation(prog, 'a_position');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

  // Indigo-violet color to match design system
  gl.uniform3f(uniforms.u_color, 0.38, 0.39, 1.0);
  gl.uniform1f(uniforms.u_speed, 0.0008);

  resize();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  window.addEventListener('resize', resize);

  // Pointer tracking
  const onMove = e => { pointer.tX = e.clientX; pointer.tY = e.clientY; };
  const onTouch = e => { if(e.targetTouches[0]){ pointer.tX=e.targetTouches[0].clientX; pointer.tY=e.targetTouches[0].clientY; }};
  window.addEventListener('pointermove', onMove);
  window.addEventListener('touchmove', onTouch);

  // Render loop
  function render(){
    pointer.x += (pointer.tX - pointer.x) * 0.08;
    pointer.y += (pointer.tY - pointer.y) * 0.08;
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uniforms.u_time, performance.now());
    gl.uniform2f(uniforms.u_pointer_position,
      pointer.x / window.innerWidth,
      1 - pointer.y / window.innerHeight
    );
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(render);
  }
  render();
})();

// ─── Fallback 2D bg (if WebGL not available) ─────────────────────────────────
function initFallbackBg(){
  const canvas=document.getElementById('bg');
  const ctx=canvas.getContext('2d');
  let lines=[];
  function initLines(){
    canvas.width=window.innerWidth;canvas.height=window.innerHeight;
    lines=Array.from({length:25},(_,i)=>({
      x:Math.random()*canvas.width,y:Math.random()*canvas.height,
      len:Math.random()*280+80,speed:Math.random()*.25+.08,
      angle:Math.random()*Math.PI*2,
      color:i%2===0?'#6366f1':'#c0c1ff',op:Math.random()*.12+.04
    }));
  }
  function drawLines(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    lines.forEach(l=>{
      l.x+=Math.cos(l.angle)*l.speed;l.y+=Math.sin(l.angle)*l.speed;
      if(l.x<-l.len)l.x=canvas.width;if(l.x>canvas.width+l.len)l.x=0;
      if(l.y<-l.len)l.y=canvas.height;if(l.y>canvas.height+l.len)l.y=0;
      ctx.beginPath();ctx.moveTo(l.x,l.y);
      ctx.lineTo(l.x+Math.cos(l.angle)*l.len,l.y+Math.sin(l.angle)*l.len);
      ctx.strokeStyle=l.color;ctx.globalAlpha=l.op;ctx.lineWidth=1.2;ctx.stroke();
    });
    requestAnimationFrame(drawLines);
  }
  window.addEventListener('resize',initLines);initLines();drawLines();
}

// ─── Priority config ─────────────────────────────────────────────────────────
const P={
  critical:{color:'var(--error)',bg:'rgba(255,180,171,.15)',border:'rgba(255,180,171,.3)',borderLeft:'var(--error)',label:'Critical',timerColor:'var(--error)'},
  high:    {color:'#ff9a7a',   bg:'rgba(255,154,122,.07)', border:'rgba(255,154,122,.2)',borderLeft:'#ff9a7a',   label:'High',    timerColor:'var(--tertiary)'},
  medium:  {color:'var(--tertiary)',bg:'rgba(255,183,131,.07)',border:'rgba(255,183,131,.2)',borderLeft:'var(--tertiary)',label:'Medium', timerColor:'var(--tertiary)'},
  low:     {color:'var(--on-surface-variant)',bg:'rgba(199,196,215,.05)',border:'rgba(199,196,215,.15)',borderLeft:'var(--outline)',label:'Low',timerColor:'var(--on-surface-variant)'},
};

// ─── Timer map ───────────────────────────────────────────────────────────────
const timerIntervals={};

function startTimer(id,due,el){
  if(timerIntervals[id])clearInterval(timerIntervals[id]);
  function tick(){
    const diff=new Date(due)-Date.now();
    if(!document.contains(el)){clearInterval(timerIntervals[id]);delete timerIntervals[id];return}
    if(diff<=0){el.textContent='EXPIRED';el.style.color='var(--error)';clearInterval(timerIntervals[id]);return}
    const h=Math.floor(diff/3600000);
    const m=Math.floor((diff%3600000)/60000);
    const s=Math.floor((diff%60000)/1000);
    el.textContent=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }
  tick();
  timerIntervals[id]=setInterval(tick,1000);
}

// ─── Stats ───────────────────────────────────────────────────────────────────
function updateStats(){
  const now=Date.now();
  const total=tasks.length;
  const done=tasks.filter(t=>t.done).length;
  const overdue=tasks.filter(t=>!t.done&&t.due&&new Date(t.due)<now).length;
  const pending=total-done-overdue;
  document.getElementById('stat-total').textContent=total;
  document.getElementById('stat-done').textContent=done;
  document.getElementById('stat-pending').textContent=Math.max(0,pending);
  document.getElementById('stat-overdue').textContent=overdue;
}

// ─── Filter / Render ─────────────────────────────────────────────────────────
function setFilter(btn,f){
  currentFilter=f;
  document.querySelectorAll('[data-filter]').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  renderTasks();
}

function renderTasks(){
  const list=document.getElementById('task-list');
  const now=Date.now();
  const q=(document.getElementById('search-input')?.value||'').toLowerCase();

  let filtered=tasks.filter(t=>{
    if(q&&!t.title.toLowerCase().includes(q)&&!t.desc.toLowerCase().includes(q))return false;
    if(currentFilter==='active')return !t.done&&!(t.due&&new Date(t.due)<now);
    if(currentFilter==='completed')return t.done;
    if(currentFilter==='overdue')return !t.done&&t.due&&new Date(t.due)<now;
    if(currentFilter==='critical')return t.priority==='critical'&&!t.done;
    return true;
  });

  // Clear old timers
  Object.keys(timerIntervals).forEach(id=>clearInterval(timerIntervals[id]));

  list.innerHTML='';
  if(filtered.length===0){
    list.innerHTML='<div style="text-align:center;color:rgba(199,196,215,.35);padding:3rem 0;font-size:.875rem">No tasks here</div>';
    return;
  }

  filtered.forEach(task=>{
    const p=P[task.priority]||P.medium;
    const isOverdue=!task.done&&task.due&&new Date(task.due)<now;
    const card=document.createElement('div');
    card.className='task-card';
    card.dataset.id=task.id;
    card.style.borderLeft=`4px solid ${isOverdue?'var(--error)':p.borderLeft}`;
    if(isOverdue)card.style.background='rgba(255,180,171,.04)';
    if(task.done){card.style.opacity='.55';card.style.filter='grayscale(.4)'}

    let timerHtml='';
    if(task.due&&!task.done){
      const diff=new Date(task.due)-now;
      timerHtml=`
        <div style="text-align:right">
          <div class="mono" style="font-size:10px;text-transform:uppercase;letter-spacing:.1em;opacity:.5;margin-bottom:.15rem">${isOverdue?'Overdue':'Remaining'}</div>
          ${isOverdue
            ?'<span style="font-size:11px;background:var(--error-container);color:var(--error);padding:2px 10px;border-radius:9999px;font-weight:700;letter-spacing:.05em;text-transform:uppercase" class="mono">OVERDUE</span>'
            :`<div class="mono timer-el" data-id="${task.id}" data-due="${task.due}" style="font-size:1rem;font-weight:600;color:${p.timerColor}">--:--:--</div>`
          }
        </div>`;
    }

    let actionBtns='';
    if(task.done){
      actionBtns=`
        <button class="btn-glass" style="padding:.5rem 1rem;border-radius:.75rem;font-size:.8rem;display:flex;align-items:center;gap:.35rem;color:var(--tertiary);border-color:rgba(255,183,131,.3)" onclick="undoTask('${task.id}')" data-magnetic>
          <span class="material-symbols-outlined" style="font-size:16px">undo</span>Undo
        </button>
        <button class="btn-glass btn-delete" style="width:38px;height:38px;border-radius:.75rem;display:flex;align-items:center;justify-content:center;color:var(--error);border-color:rgba(255,180,171,.25)" onclick="deleteTask('${task.id}')" title="Delete" data-magnetic>
          <span class="material-symbols-outlined" style="font-size:16px">delete</span>
        </button>`;
    } else if(isOverdue){
      actionBtns=`
        <button class="btn-primary pulse-anim" style="padding:.5rem 1.25rem;border-radius:.75rem;font-size:.8rem;display:flex;align-items:center;gap:.35rem;background:linear-gradient(135deg,#ff9a7a,var(--error-container));color:var(--on-surface);border:none" onclick="completeTask('${task.id}')" data-magnetic>
          <span class="material-symbols-outlined" style="font-size:16px">priority_high</span>Urgent Fix Required
        </button>
        <button class="btn-glass" style="width:38px;height:38px;border-radius:.75rem;display:flex;align-items:center;justify-content:center;color:rgba(199,196,215,.5)" onclick="openEditModal('${task.id}')" title="Edit" data-magnetic>
          <span class="material-symbols-outlined" style="font-size:16px">edit</span>
        </button>
        <button class="btn-glass btn-delete" style="width:38px;height:38px;border-radius:.75rem;display:flex;align-items:center;justify-content:center;color:var(--error);border-color:rgba(255,180,171,.25)" onclick="deleteTask('${task.id}')" title="Delete" data-magnetic>
          <span class="material-symbols-outlined" style="font-size:16px">delete</span>
        </button>`;
    } else {
      actionBtns=`
        <button class="btn-glass" style="width:38px;height:38px;border-radius:.75rem;display:flex;align-items:center;justify-content:center;color:rgba(199,196,215,.5)" onclick="openEditModal('${task.id}')" title="Edit" data-magnetic>
          <span class="material-symbols-outlined" style="font-size:16px">edit</span>
        </button>
        <button class="btn-glass" style="width:38px;height:38px;border-radius:.75rem;display:flex;align-items:center;justify-content:center;color:rgba(199,196,215,.5)" onclick="duplicateTask('${task.id}')" title="Duplicate" data-magnetic>
          <span class="material-symbols-outlined" style="font-size:16px">content_copy</span>
        </button>
        <button class="btn-glass btn-delete" style="width:38px;height:38px;border-radius:.75rem;display:flex;align-items:center;justify-content:center;color:var(--error);border-color:rgba(255,180,171,.25)" onclick="deleteTask('${task.id}')" title="Delete" data-magnetic>
          <span class="material-symbols-outlined" style="font-size:16px">delete</span>
        </button>
        <button class="btn-primary" style="padding:.5rem 1.1rem;border-radius:.75rem;font-size:.8rem;display:flex;align-items:center;gap:.35rem;border:none" onclick="completeTask('${task.id}')" data-magnetic>
          <span class="material-symbols-outlined" style="font-size:16px">check_circle</span>Complete
        </button>`;
    }

    card.innerHTML=`
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:.75rem;margin-bottom:.875rem">
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.375rem;flex-wrap:wrap">
            <span class="tag" style="background:${p.bg};color:${p.color};border:1px solid ${p.border}">${p.label}</span>
            ${task.category?`<span class="mono" style="font-size:10px;color:rgba(199,196,215,.5)">${task.category}</span>`:''}
            ${task.done?'<span class="tag" style="background:rgba(255,185,95,.12);color:var(--secondary);border:1px solid rgba(255,185,95,.25)">Done</span>':''}
          </div>
          <h3 style="font-size:1.1rem;font-weight:600;color:var(--on-surface);${task.done?'text-decoration:line-through;opacity:.6':''}">${escHtml(task.title)}</h3>
          ${task.desc?`<p style="font-size:.8rem;color:rgba(199,196,215,.7);margin-top:.25rem;overflow:hidden;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical">${escHtml(task.desc)}</p>`:''}
        </div>
        ${timerHtml}
      </div>
      <div style="display:flex;justify-content:flex-end;align-items:center;gap:.5rem;flex-wrap:wrap">
        ${actionBtns}
      </div>`;

    list.appendChild(card);
    // Start timers
    const timerEl=card.querySelector('.timer-el');
    if(timerEl)startTimer(task.id,task.due,timerEl);
  });
  updateStats();
}

function escHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── Task actions ─────────────────────────────────────────────────────────────
function completeTask(id){
  const card=document.querySelector(`[data-id="${id}"]`);
  if(card){card.classList.add('completing');setTimeout(()=>{_complete(id)},380)}
  else _complete(id);
}
function _complete(id){
  const t=tasks.find(t=>t.id===id);if(!t)return;
  t.done=true;t.doneAt=Date.now();save();renderTasks();
  if(currentView==='analytics') renderAnalytics();
  showToast('✅ Task marked complete!');
}
function undoTask(id){
  const t=tasks.find(t=>t.id===id);if(!t)return;
  t.done=false;delete t.doneAt;save();renderTasks();
  showToast('↩️ Task restored');
}
function deleteTask(id){
  const card=document.querySelector(`[data-id="${id}"]`);
  if(card){card.classList.add('deleting');setTimeout(()=>{_delete(id)},330)}
  else _delete(id);
}
function _delete(id){
  tasks=tasks.filter(t=>t.id!==id);save();renderTasks();
  showToast('🗑️ Task deleted');
}
function duplicateTask(id){
  const t=tasks.find(t=>t.id===id);if(!t)return;
  const copy={...t,id:'t'+Date.now(),title:'Copy of '+t.title,done:false,createdAt:Date.now()};
  tasks.unshift(copy);save();renderTasks();
  showToast('📋 Task duplicated');
}

// ─── Modal ────────────────────────────────────────────────────────────────────
function openAddModal(){
  editId=null;
  document.getElementById('modal-title').textContent='New Task';
  document.getElementById('modal-save-label').textContent='Create Task';
  document.getElementById('f-title').value='';
  document.getElementById('f-desc').value='';
  document.getElementById('f-priority').value='medium';
  document.getElementById('f-cat').value='';
  document.getElementById('f-due').value='';
  document.getElementById('modal').classList.add('open');
  setTimeout(()=>document.getElementById('f-title').focus(),300);
}
function openEditModal(id){
  const t=tasks.find(t=>t.id===id);if(!t)return;
  editId=id;
  document.getElementById('modal-title').textContent='Edit Task';
  document.getElementById('modal-save-label').textContent='Save Changes';
  document.getElementById('f-title').value=t.title;
  document.getElementById('f-desc').value=t.desc||'';
  document.getElementById('f-priority').value=t.priority;
  document.getElementById('f-cat').value=t.category||'';
  if(t.due){
    const d=new Date(t.due);
    const local=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
    document.getElementById('f-due').value=local;
  } else document.getElementById('f-due').value='';
  document.getElementById('modal').classList.add('open');
  setTimeout(()=>document.getElementById('f-title').focus(),300);
}
function closeModal(){document.getElementById('modal').classList.remove('open')}
function closeModalIfOutside(e){if(e.target===document.getElementById('modal'))closeModal()}

function saveTask(){
  const title=document.getElementById('f-title').value.trim();
  if(!title){
    document.getElementById('f-title').style.borderColor='var(--error)';
    document.getElementById('f-title').focus();
    showToast('⚠️ Title is required');
    setTimeout(()=>document.getElementById('f-title').style.borderColor='',1500);
    return;
  }
  const due=document.getElementById('f-due').value;
  const data={
    title,
    desc:document.getElementById('f-desc').value.trim(),
    priority:document.getElementById('f-priority').value,
    category:document.getElementById('f-cat').value.trim(),
    due:due?new Date(due).toISOString():'',
  };
  if(editId){
    const t=tasks.find(t=>t.id===editId);
    if(t){Object.assign(t,data);save();renderTasks();showToast('✏️ Task updated!')}
  } else {
    tasks.unshift({...data,id:'t'+Date.now(),done:false,createdAt:Date.now()});
    save();renderTasks();showToast('✅ Task created!');
  }
  calAddDate = null;
  closeModal();
  // If calendar view is open, re-render it
  if(currentView==='calendar') renderCalendar();
}

// ─── Keyboard: Enter to save, Esc to close ────────────────────────────────────
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeModal();
  if(e.key==='Enter'&&e.ctrlKey&&document.getElementById('modal').classList.contains('open'))saveTask();
});

// ─── Search ───────────────────────────────────────────────────────────────────
function toggleSearch(){
  const bar=document.getElementById('search-bar');
  if(bar.style.display==='none'){
    bar.style.display='block';
    document.getElementById('search-input').focus();
  } else {
    bar.style.display='none';
    document.getElementById('search-input').value='';
    renderTasks();
  }
}

// ─── Theme toggle ─────────────────────────────────────────────────────────────
let lightMode=false;
function toggleTheme(){
  lightMode=!lightMode;
  if(lightMode){
    document.body.style.background='#f5f5f0';document.body.style.color='#1a1a1a';
    document.getElementById('theme-btn').querySelector('span').textContent='light_mode';
  } else {
    document.body.style.background='';document.body.style.color='';
    document.getElementById('theme-btn').querySelector('span').textContent='dark_mode';
  }
}

// ─── View switching ───────────────────────────────────────────────────────────
let currentView = 'tasks';
function setNav(btn, view){
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  currentView = view;

  const mainEl      = document.querySelector('main');
  const calEl       = document.getElementById('calendar-view');
  const analyticsEl = document.getElementById('analytics-view');
  const fabEl       = document.getElementById('add-fab');

  mainEl.style.display      = 'none';
  calEl.style.display       = 'none';
  analyticsEl.style.display = 'none';
  fabEl.style.display       = 'none';

  if(view === 'tasks'){
    mainEl.style.display = '';
    fabEl.style.display  = '';
  } else if(view === 'calendar'){
    calEl.style.display = 'block';
    renderCalendar();
  } else if(view === 'analytics'){
    analyticsEl.style.display = 'block';
    setTimeout(renderAnalytics, 80);
  } else {
    mainEl.style.display = '';
    fabEl.style.display  = '';
    showToast('🚧 '+view.charAt(0).toUpperCase()+view.slice(1)+' view coming soon');
    setTimeout(()=>{
      document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
      document.querySelector('[title="Tasks"]').classList.add('active');
      currentView='tasks';
    }, 1800);
  }
}

// ─── Calendar State ───────────────────────────────────────────────────────────
let calDate      = new Date();   // pivot date (month/week view)
let calSelected  = new Date();   // currently selected day
let calViewMode  = 'month';      // 'month' | 'week'
let calAddDate   = null;         // date pre-filled when adding task from calendar

const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const PCOLOR = { critical:'#ffb4ab', high:'#ff9a7a', medium:'#ffb783', low:'#908fa0' };

// ─── Calendar helpers ─────────────────────────────────────────────────────────
function sameDay(a,b){
  return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
}
function startOfDay(d){ const x=new Date(d); x.setHours(0,0,0,0); return x; }
function endOfDay(d){   const x=new Date(d); x.setHours(23,59,59,999); return x; }

function getTasksForDay(d){
  const s=startOfDay(d).getTime(), e=endOfDay(d).getTime();
  return tasks.filter(t=>{
    if(!t.due) return false;
    const ts=new Date(t.due).getTime();
    return ts>=s && ts<=e;
  });
}

function setCalView(mode){
  calViewMode = mode;
  document.getElementById('cal-week-btn').classList.toggle('active', mode==='week');
  document.getElementById('cal-month-btn').classList.toggle('active', mode==='month');
  document.getElementById('cal-week-btn').style.color = mode==='week' ? '' : 'rgba(199,196,215,.5)';
  document.getElementById('cal-month-btn').style.color = mode==='month' ? '' : 'rgba(199,196,215,.5)';
  renderCalendar();
}

function calPrev(){
  if(calViewMode==='month'){
    calDate = new Date(calDate.getFullYear(), calDate.getMonth()-1, 1);
  } else {
    calDate = new Date(calDate.getTime() - 7*86400000);
  }
  renderCalendar();
}
function calNext(){
  if(calViewMode==='month'){
    calDate = new Date(calDate.getFullYear(), calDate.getMonth()+1, 1);
  } else {
    calDate = new Date(calDate.getTime() + 7*86400000);
  }
  renderCalendar();
}
function calGoToday(){
  calDate = new Date();
  calSelected = new Date();
  renderCalendar();
  renderCalDetail(calSelected);
}

// ─── Render calendar grid ─────────────────────────────────────────────────────
function renderCalendar(){
  const namesEl = document.getElementById('cal-daynames');
  const gridEl  = document.getElementById('cal-grid');
  const labelEl = document.getElementById('cal-month-label');
  const today   = new Date();

  // Month label
  if(calViewMode==='month'){
    labelEl.textContent = MONTH_NAMES[calDate.getMonth()] + ' ' + calDate.getFullYear();
  } else {
    // Week: show "Jun 1 – 7"
    const mon = getWeekStart(calDate);
    const sun = new Date(mon.getTime()+6*86400000);
    labelEl.textContent = MONTH_NAMES[mon.getMonth()].slice(0,3)+' '+mon.getDate()+
      ' – '+MONTH_NAMES[sun.getMonth()].slice(0,3)+' '+sun.getDate()+', '+sun.getFullYear();
  }

  // Day name headers
  namesEl.innerHTML = DAY_NAMES.map(d=>`<div class="cal-day-name">${d}</div>`).join('');

  // Build cells array
  let cells = [];
  if(calViewMode==='month'){
    const y = calDate.getFullYear(), m = calDate.getMonth();
    const firstDay = new Date(y,m,1).getDay();
    const daysInMonth = new Date(y,m+1,0).getDate();
    const daysInPrev  = new Date(y,m,0).getDate();
    // leading blanks from prev month
    for(let i=firstDay-1;i>=0;i--){
      cells.push({ date: new Date(y,m-1,daysInPrev-i), otherMonth:true });
    }
    for(let d=1;d<=daysInMonth;d++){
      cells.push({ date: new Date(y,m,d), otherMonth:false });
    }
    // trailing blanks
    const trail = 42 - cells.length;
    for(let d=1;d<=trail;d++){
      cells.push({ date: new Date(y,m+1,d), otherMonth:true });
    }
  } else {
    // Week view: Mon-Sun
    const ws = getWeekStart(calDate);
    for(let i=0;i<7;i++){
      cells.push({ date: new Date(ws.getTime()+i*86400000), otherMonth:false });
    }
    // week view: single row, but use same grid
  }

  gridEl.innerHTML = cells.map(cell=>{
    const isToday    = sameDay(cell.date, today);
    const isSel      = sameDay(cell.date, calSelected);
    const dayTasks   = getTasksForDay(cell.date);
    const hasTasks   = dayTasks.length > 0;

    let cls = 'cal-cell';
    if(isToday)      cls += ' today';
    if(isSel)        cls += ' selected';
    if(cell.otherMonth) cls += ' other-month';
    if(hasTasks)     cls += ' has-tasks';

    // up to 3 dots
    const dots = dayTasks.slice(0,3).map(t=>
      `<div class="cal-dot" style="background:${PCOLOR[t.priority]||'#908fa0'};${t.done?'opacity:.4':''}"></div>`
    ).join('');

    const dateStr = cell.date.toISOString();
    return `<div class="${cls}" onclick="calSelectDay('${dateStr}')" data-magnetic>
      <span class="cal-day-num">${cell.date.getDate()}</span>
      ${hasTasks?`<div class="cal-dots">${dots}</div>`:''}
    </div>`;
  }).join('');

  // Re-bind magnetic on new cells
  document.querySelectorAll('#cal-grid .cal-cell').forEach(el=>{
    if(window._magBind) window._magBind(el);
  });

  renderCalDetail(calSelected);
}

function getWeekStart(d){
  const day = d.getDay(); // 0=Sun
  const diff = d.getDate() - day;
  return new Date(d.getFullYear(), d.getMonth(), diff);
}

function calSelectDay(isoStr){
  calSelected = new Date(isoStr);
  renderCalendar();
}

// ─── Day detail panel ─────────────────────────────────────────────────────────
function renderCalDetail(d){
  const titleEl = document.getElementById('cal-detail-title');
  const tasksEl = document.getElementById('cal-detail-tasks');
  const today   = new Date();
  const isToday = sameDay(d, today);
  const opts    = { weekday:'long', month:'long', day:'numeric' };
  titleEl.textContent = isToday ? 'Today — '+d.toLocaleDateString('en-US',{month:'long',day:'numeric'})
                                 : d.toLocaleDateString('en-US', opts);

  const dayTasks = getTasksForDay(d);
  if(dayTasks.length === 0){
    tasksEl.innerHTML = `<div style="text-align:center;color:rgba(199,196,215,.3);font-size:.8rem;padding:1.5rem 0">No tasks due this day</div>`;
    return;
  }

  tasksEl.innerHTML = dayTasks.map(t=>{
    const p = PCOLOR[t.priority]||'#908fa0';
    return `<div class="cal-task-item ${t.done?'done-item':''}" onclick="openEditModal('${t.id}'); setNav(document.querySelector('[title=\\'Tasks\\']'),'tasks')" data-magnetic>
      <div style="width:3px;height:32px;border-radius:9999px;background:${p};flex-shrink:0"></div>
      <div style="flex:1;min-width:0">
        <div style="font-size:.85rem;font-weight:600;${t.done?'text-decoration:line-through;opacity:.5':''};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(t.title)}</div>
        <div class="mono" style="font-size:10px;color:rgba(199,196,215,.45);margin-top:.15rem">${new Date(t.due).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})}</div>
      </div>
      ${t.done
        ? '<span class="material-symbols-outlined" style="font-size:16px;color:var(--secondary)">check_circle</span>'
        : `<button class="btn-primary" style="padding:.3rem .7rem;border-radius:.6rem;font-size:.75rem;border:none;white-space:nowrap" onclick="event.stopPropagation();completeFromCal('${t.id}')">Done</button>`
      }
    </div>`;
  }).join('');

  // bind magnetic on detail items
  document.querySelectorAll('#cal-detail-tasks [data-magnetic]').forEach(el=>{
    if(window._magBind) window._magBind(el);
  });
}

function completeFromCal(id){
  const t=tasks.find(t=>t.id===id); if(!t)return;
  t.done=true; t.doneAt=Date.now(); save();
  renderCalDetail(calSelected);
  renderCalendar();
  showToast('✅ Task marked complete!');
}

function openAddModalForDate(){
  calAddDate = calSelected;
  openAddModal();
  // Pre-fill due date to selected calendar day at 09:00
  const d = new Date(calSelected);
  d.setHours(9,0,0,0);
  const local = new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  document.getElementById('f-due').value = local;
}

// ─── Toast ────────────────────────────────────────────────────────────────────
let toastTimer=null;
function showToast(msg){
  const t=document.getElementById('toast');
  t.textContent=msg;t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove('show'),2500);
}

// ─── Seed rich 7-day demo history if first time ──────────────────────────────
(function seedHistory(){
  const existing = JSON.parse(localStorage.getItem('flowtasks') || '[]');
  const hasHistory = existing.some(t => t.doneAt);
  if(hasHistory) return; // already have real data

  const now = Date.now();
  const DAY = 86400000;
  const cats = ['Design','Engineering','Marketing','Operations','Research'];
  const pris = ['low','medium','high','critical'];
  const titles = [
    'Design landing page mockup','Fix login API bug','Write blog post draft',
    'Update server dependencies','User interview session','Code review sprint',
    'Database schema migration','Social media scheduling','Competitor analysis',
    'QA testing round 1','Deploy staging build','Weekly team standup',
    'Client proposal deck','Refactor auth module','SEO keyword research',
    'Performance audit report','Integration testing','Newsletter copy',
    'Dashboard wireframes','Backup & restore test'
  ];
  const extra = [];
  let tid = 2000;
  // Generate tasks over past 7 days — some done, some pending
  for(let d = 6; d >= 0; d--){
    const dayBase = now - d * DAY;
    const count = 2 + Math.floor(Math.random() * 3); // 2-4 tasks per day
    for(let i = 0; i < count; i++){
      const title = titles[(tid + i) % titles.length];
      const isDone = d > 0 ? Math.random() > 0.3 : Math.random() > 0.5;
      const cat = cats[Math.floor(Math.random() * cats.length)];
      const pri = pris[Math.floor(Math.random() * pris.length)];
      const due = new Date(dayBase + 9*3600000 + i*3600000).toISOString();
      const task = {
        id: 'seed_' + tid++,
        title, desc: '', priority: pri, category: cat,
        due, done: isDone, createdAt: dayBase - 3600000,
        doneAt: isDone ? dayBase + (8 + i) * 3600000 : undefined
      };
      extra.push(task);
    }
  }
  // Merge: keep existing 3 demo tasks + add history
  const merged = [...extra, ...existing];
  localStorage.setItem('flowtasks', JSON.stringify(merged));
  tasks = merged;
})();

// ─── Analytics State ──────────────────────────────────────────────────────────
let analyticsRange = 'weekly'; // 'weekly' | 'monthly'

function setAnalyticsRange(btn, range){
  analyticsRange = range;
  document.querySelectorAll('.analytics-tab').forEach(b=>{
    b.classList.remove('active');
    b.style.color = 'rgba(199,196,215,.5)';
  });
  btn.classList.add('active');
  btn.style.color = '';
  renderAnalytics();
}

// ─── Analytics Engine ─────────────────────────────────────────────────────────
function renderAnalytics(){
  const days  = analyticsRange === 'weekly' ? 7 : 30;
  const now   = Date.now();
  const DAY   = 86400000;

  // Build per-day buckets
  const buckets = [];
  for(let i = days - 1; i >= 0; i--){
    const dayStart = new Date(now - i * DAY); dayStart.setHours(0,0,0,0);
    const dayEnd   = new Date(dayStart.getTime() + DAY - 1);
    const added    = tasks.filter(t => t.createdAt >= dayStart && t.createdAt <= dayEnd).length;
    const done     = tasks.filter(t => t.doneAt && t.doneAt >= dayStart && t.doneAt <= dayEnd).length;
    const label    = dayStart.toLocaleDateString('en-US',{weekday:'short',month:'numeric',day:'numeric'});
    const shortLbl = days <= 7
      ? dayStart.toLocaleDateString('en-US',{weekday:'short'})
      : dayStart.getDate()+'';
    buckets.push({ label, shortLbl, added, done, date: dayStart });
  }

  // KPI totals
  const totalDone  = buckets.reduce((s,b)=>s+b.done,0);
  const totalAdded = buckets.reduce((s,b)=>s+b.added,0);
  const rate       = totalAdded > 0 ? Math.round(totalDone / totalAdded * 100) : 0;

  document.getElementById('an-done').textContent     = totalDone;
  document.getElementById('an-rate').textContent     = rate + '%';
  document.getElementById('an-done-sub').textContent = analyticsRange === 'weekly' ? 'this week' : 'this month';
  document.getElementById('an-chart-label').textContent =
    `Tasks Completed — Last ${days} Days`;

  // Streak: consecutive days with ≥1 done ending today
  let streak = 0;
  for(let i = 0; i < days; i++){
    const b = buckets[buckets.length - 1 - i];
    if(b.done > 0) streak++; else break;
  }
  document.getElementById('an-streak').textContent = streak + '🔥';

  // Best day
  const best = [...buckets].sort((a,b)=>b.done-a.done)[0];
  document.getElementById('an-best-day').textContent =
    best && best.done > 0
      ? best.date.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'}) + ' — ' + best.done + ' tasks'
      : 'No completed tasks yet';

  // Draw area chart
  drawAreaChart(buckets);

  // Priority bars
  drawPriorityBars(days, now, DAY);

  // Donut chart
  drawDonutChart(days, now, DAY);
}

// ── Area Chart ────────────────────────────────────────────────────────────────
function drawAreaChart(buckets){
  const canvas = document.getElementById('an-area-canvas');
  if(!canvas) return;
  const W = canvas.parentElement.clientWidth - 40;
  canvas.width  = W * (window.devicePixelRatio || 1);
  canvas.height = 110 * (window.devicePixelRatio || 1);
  canvas.style.width  = W + 'px';
  canvas.style.height = '110px';
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  ctx.scale(dpr, dpr);

  const w = W, h = 110;
  const pad = { top:12, right:8, bottom:28, left:28 };
  const cw = w - pad.left - pad.right;
  const ch = h - pad.top  - pad.bottom;

  const maxVal = Math.max(...buckets.map(b => Math.max(b.done, b.added)), 1);
  const n = buckets.length;
  const xStep = cw / (n - 1 || 1);

  function xOf(i){ return pad.left + i * xStep; }
  function yOf(v){ return pad.top + ch - (v / maxVal) * ch; }

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,.06)';
  ctx.lineWidth = 1;
  for(let g = 0; g <= 4; g++){
    const y = pad.top + (g/4) * ch;
    ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + cw, y); ctx.stroke();
  }

  // Draw filled area — Added (background)
  ctx.beginPath();
  ctx.moveTo(xOf(0), yOf(buckets[0].added));
  buckets.forEach((b,i) => { if(i>0) ctx.lineTo(xOf(i), yOf(b.added)); });
  ctx.lineTo(xOf(n-1), pad.top+ch);
  ctx.lineTo(xOf(0),   pad.top+ch);
  ctx.closePath();
  const grad2 = ctx.createLinearGradient(0, pad.top, 0, pad.top+ch);
  grad2.addColorStop(0,   'rgba(255,180,171,.25)');
  grad2.addColorStop(1,   'rgba(255,180,171,.02)');
  ctx.fillStyle = grad2; ctx.fill();

  // Draw line — Added
  ctx.beginPath();
  buckets.forEach((b,i) => i===0 ? ctx.moveTo(xOf(i),yOf(b.added)) : ctx.lineTo(xOf(i),yOf(b.added)));
  ctx.strokeStyle = 'rgba(255,180,171,.55)'; ctx.lineWidth = 1.5; ctx.stroke();

  // Draw filled area — Done (foreground)
  ctx.beginPath();
  ctx.moveTo(xOf(0), yOf(buckets[0].done));
  buckets.forEach((b,i) => { if(i>0) ctx.lineTo(xOf(i), yOf(b.done)); });
  ctx.lineTo(xOf(n-1), pad.top+ch);
  ctx.lineTo(xOf(0),   pad.top+ch);
  ctx.closePath();
  const grad1 = ctx.createLinearGradient(0, pad.top, 0, pad.top+ch);
  grad1.addColorStop(0,   'rgba(192,193,255,.35)');
  grad1.addColorStop(1,   'rgba(192,193,255,.02)');
  ctx.fillStyle = grad1; ctx.fill();

  // Draw line — Done
  ctx.beginPath();
  buckets.forEach((b,i) => i===0 ? ctx.moveTo(xOf(i),yOf(b.done)) : ctx.lineTo(xOf(i),yOf(b.done)));
  ctx.strokeStyle = '#c0c1ff'; ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(192,193,255,.5)'; ctx.shadowBlur = 6;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Dots on done line
  buckets.forEach((b,i) => {
    ctx.beginPath();
    ctx.arc(xOf(i), yOf(b.done), 3, 0, Math.PI*2);
    ctx.fillStyle = '#c0c1ff';
    ctx.strokeStyle = '#131313'; ctx.lineWidth = 1.5;
    ctx.fill(); ctx.stroke();
  });

  // X axis labels
  ctx.fillStyle = 'rgba(199,196,215,.4)';
  ctx.font = `${9 * dpr / dpr}px JetBrains Mono, monospace`;
  ctx.textAlign = 'center';
  const step = n <= 7 ? 1 : Math.ceil(n / 7);
  buckets.forEach((b,i) => {
    if(i % step === 0 || i === n-1)
      ctx.fillText(b.shortLbl, xOf(i), h - 6);
  });

  // Y axis labels
  ctx.textAlign = 'right';
  for(let g = 0; g <= 2; g++){
    const v = Math.round(maxVal * (1 - g/2));
    ctx.fillText(v, pad.left - 4, pad.top + (g/2)*ch + 4);
  }
}

// ── Priority Bars ─────────────────────────────────────────────────────────────
function drawPriorityBars(days, now, DAY){
  const el = document.getElementById('an-priority-bars');
  if(!el) return;
  const cutoff = now - days * DAY;
  const inRange = tasks.filter(t => t.createdAt >= cutoff);
  const total = inRange.length || 1;

  const pData = [
    { key:'critical', label:'Critical', color:'#ffb4ab' },
    { key:'high',     label:'High',     color:'#ff9a7a' },
    { key:'medium',   label:'Medium',   color:'#ffb783' },
    { key:'low',      label:'Low',      color:'#908fa0' },
  ];

  el.innerHTML = pData.map(p => {
    const count    = inRange.filter(t => t.priority === p.key).length;
    const doneCount= inRange.filter(t => t.priority === p.key && t.done).length;
    const pct      = Math.round(count / total * 100);
    return `<div class="bar-row">
      <div style="width:52px;font-size:10px;color:rgba(199,196,215,.6);text-align:right;flex-shrink:0">${p.label}</div>
      <div class="bar-bg">
        <div class="bar-fill" style="width:${pct}%;background:${p.color}"></div>
      </div>
      <div class="mono" style="font-size:10px;color:rgba(199,196,215,.5);width:38px;text-align:right;flex-shrink:0">${count} <span style="color:rgba(199,196,215,.3)">/ ${doneCount}✓</span></div>
    </div>`;
  }).join('');
}

// ── Donut Chart ───────────────────────────────────────────────────────────────
function drawDonutChart(days, now, DAY){
  const canvas = document.getElementById('an-donut-canvas');
  const legend = document.getElementById('an-donut-legend');
  if(!canvas || !legend) return;

  const cutoff  = now - days * DAY;
  const inRange = tasks.filter(t => t.createdAt >= cutoff && t.category);

  // Group by category
  const catMap = {};
  inRange.forEach(t => {
    const cat = t.category || 'Other';
    catMap[cat] = (catMap[cat] || 0) + 1;
  });
  const entries = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);
  const total   = entries.reduce((s,[,v])=>s+v,0) || 1;

  const COLORS = ['#c0c1ff','#ffb95f','#ffb783','#ffb4ab','#80c3ff','#b5e853','#ff9a7a','#a78bfa'];

  const dpr = window.devicePixelRatio || 1;
  const SIZE = 160;
  canvas.width  = SIZE * dpr;
  canvas.height = SIZE * dpr;
  canvas.style.width  = SIZE + 'px';
  canvas.style.height = SIZE + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const cx = SIZE/2, cy = SIZE/2, R = 62, r = 38;
  let angle = -Math.PI / 2;

  if(entries.length === 0){
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI*2);
    ctx.arc(cx, cy, r, 0, Math.PI*2, true);
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fill();
    ctx.fillStyle = 'rgba(199,196,215,.3)';
    ctx.font = '11px Inter,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No data', cx, cy+4);
    legend.innerHTML = '';
    return;
  }

  entries.forEach(([cat, count], idx) => {
    const slice = (count / total) * Math.PI * 2;
    const color = COLORS[idx % COLORS.length];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, angle, angle + slice);
    ctx.arc(cx, cy, r, angle + slice, angle, true);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur  = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
    // Gap
    angle += slice + 0.015;
  });

  // Centre label
  ctx.fillStyle = 'rgba(199,196,215,.7)';
  ctx.font = `bold 18px Inter,sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(total, cx, cy + 2);
  ctx.font = `9px JetBrains Mono,monospace`;
  ctx.fillStyle = 'rgba(199,196,215,.35)';
  ctx.fillText('TASKS', cx, cy + 14);

  // Legend
  legend.innerHTML = entries.slice(0,6).map(([cat, count], idx) => {
    const color = COLORS[idx % COLORS.length];
    const pct   = Math.round(count/total*100);
    return `<div style="display:flex;align-items:center;gap:4px;font-size:10px;color:rgba(199,196,215,.6)">
      <span class="legend-dot" style="background:${color}"></span>${cat} <span class="mono" style="color:rgba(199,196,215,.35)">${pct}%</span>
    </div>`;
  }).join('');
}

// ─── Init ─────────────────────────────────────────────────────────────────────
renderTasks();
(function initMagneticCursor(){
  // Skip on touch devices
  if('ontouchstart' in window || navigator.maxTouchPoints > 0) return;

  const cursorEl = document.getElementById('magnetic-cursor');
  const CURSOR_SIZE = 28;
  const LERP = 0.1;
  const MAGNETIC_FACTOR = 0.42;
  const HOVER_PADDING = 14;
  const SPEED_MULT = 0.022;
  const MAX_SCALE_X = 1.0;
  const MAX_SCALE_Y = 0.28;
  const DETACH_DUR = 0.32;

  let posX = -200, posY = -200;
  let targetX = -200, targetY = -200;
  let prevX = -200, prevY = -200;
  let isHovered = false;
  let isDetaching = false;
  let rafId = null;

  // Set initial transform origin
  gsap.set(cursorEl, { xPercent: -50, yPercent: -50, x: -200, y: -200 });

  // ── Pointer move ──
  let initialized = false;
  window.addEventListener('pointermove', function onFirst(e){
    posX = prevX = e.clientX;
    posY = prevY = e.clientY;
    targetX = e.clientX; targetY = e.clientY;
    gsap.set(cursorEl, { x: e.clientX, y: e.clientY, opacity: 1 });
    initialized = true;
    window.removeEventListener('pointermove', onFirst);
  }, { once: true });

  window.addEventListener('pointermove', function(e){
    if(!initialized) return;
    targetX = e.clientX;
    targetY = e.clientY;
    const inView = e.clientX >= 0 && e.clientX <= window.innerWidth && e.clientY >= 0 && e.clientY <= window.innerHeight;
    gsap.to(cursorEl, { opacity: inView ? 1 : 0, duration: .2, overwrite: 'auto' });
  });

  document.addEventListener('mouseleave', () => gsap.to(cursorEl, { opacity: 0, duration: .3 }));
  document.addEventListener('mouseenter', () => gsap.to(cursorEl, { opacity: 1, duration: .3 }));

  // ── RAF loop ──
  function tick(){
    if(!isHovered){
      posX += (targetX - posX) * LERP;
      posY += (targetY - posY) * LERP;
      const dx = posX - prevX, dy = posY - prevY;
      prevX = posX; prevY = posY;

      if(isDetaching){
        gsap.set(cursorEl, { x: posX, y: posY, scaleX: 1, scaleY: 1, rotate: 0, overwrite: 'auto' });
      } else {
        const speed = Math.sqrt(dx*dx + dy*dy) * SPEED_MULT;
        gsap.set(cursorEl, {
          x: posX, y: posY,
          rotate: Math.atan2(dy, dx) * (180 / Math.PI),
          scaleX: 1 + Math.min(speed, MAX_SCALE_X),
          scaleY: 1 - Math.min(speed, MAX_SCALE_Y),
          overwrite: 'auto'
        });
      }
    }
    rafId = requestAnimationFrame(tick);
  }
  tick();

  // ── Bind magnetic elements (static + dynamic) ──
  const boundEls = new WeakSet();

  function bindMagnetic(el){
    if(boundEls.has(el)) return;
    boundEls.add(el);

    const xTo = gsap.quickTo(el, 'x', { duration: 1, ease: 'elastic.out(1, 0.3)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 1, ease: 'elastic.out(1, 0.3)' });

    el.addEventListener('pointerenter', () => {
      isHovered = true; isDetaching = false;
      const b = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      const pad = HOVER_PADDING * (1 + MAGNETIC_FACTOR);
      // Use red for delete buttons, default white for others
      const isDelete = el.classList.contains('btn-delete');
      const snapColor = isDelete ? '#c0152a' : 'white';
      gsap.killTweensOf(cursorEl);
      gsap.to(cursorEl, {
        x: b.left + b.width / 2,
        y: b.top + b.height / 2,
        width: b.width + pad * 2,
        height: b.height + pad * 2,
        borderRadius: cs.borderRadius,
        backgroundColor: snapColor,
        scaleX: 1, scaleY: 1, rotate: 0,
        duration: .28, ease: 'power3.out', overwrite: 'all'
      });
    });

    el.addEventListener('pointerleave', () => {
      // Snapshot position before releasing
      posX = parseFloat(gsap.getProperty(cursorEl, 'x'));
      posY = parseFloat(gsap.getProperty(cursorEl, 'y'));
      prevX = posX; prevY = posY;
      isHovered = false; isDetaching = true;
      gsap.killTweensOf(cursorEl);
      gsap.to(cursorEl, {
        width: CURSOR_SIZE, height: CURSOR_SIZE, borderRadius: '50%',
        backgroundColor: 'white',
        scaleX: 1, scaleY: 1,
        duration: DETACH_DUR, ease: 'power3.out', overwrite: 'all',
        onComplete(){ isDetaching = false; }
      });
      xTo(0); yTo(0);
    });

    let moveRaf = null;
    el.addEventListener('pointermove', (e) => {
      if(moveRaf) return;
      moveRaf = requestAnimationFrame(() => {
        const b = el.getBoundingClientRect();
        xTo((e.clientX - (b.left + b.width / 2)) * MAGNETIC_FACTOR);
        yTo((e.clientY - (b.top + b.height / 2)) * MAGNETIC_FACTOR);
        moveRaf = null;
      });
    });

    el.addEventListener('pointerout', () => { xTo(0); yTo(0); });
  }

  // Bind all existing [data-magnetic] elements
  document.querySelectorAll('[data-magnetic]').forEach(bindMagnetic);
  // Expose for dynamic elements (calendar cells etc.)
  window._magBind = bindMagnetic;

  // Re-bind after task list re-render (MutationObserver)
  const observer = new MutationObserver(() => {
    document.querySelectorAll('[data-magnetic]').forEach(bindMagnetic);
  });
  observer.observe(document.getElementById('task-list'), { childList: true, subtree: true });

})();

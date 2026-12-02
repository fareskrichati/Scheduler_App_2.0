/* 2.0 additions use the same authenticated planner model as 1.5.1. */
let v2CanvasPreference = null;
let v2CanvasBusy = false;
let v2TodayDate = '';
function showV2StartupError(error) {
  console.error('UniPlan startup failed', error);
  document.body.classList.remove('is-authenticated');
  const status=document.querySelector('#login-status');
  status.textContent=error.message || 'Unable to open your planner. Reload and try again.';
}
function setupV2() {
  v2TodayDate=todayString();
  setupV2Tutorial();
  document.querySelector('#open-customize').addEventListener('click',()=>{setActiveTab('settings');const panel=document.querySelector('.customization-dropdown');if(panel){panel.open=true;panel.scrollIntoView({behavior:'smooth',block:'start'});panel.querySelector('summary')?.focus()}});
  document.querySelectorAll('[data-v2-page]').forEach(b=>b.addEventListener('click',()=>setActiveTab(b.dataset.v2Page)));
  document.querySelector('[data-v2-calendar]').addEventListener('click',()=>{state.selectedDate=v2TodayDate;state.visibleMonth=startOfMonth(v2TodayDate);setActiveTab('calendar');render()});
  document.querySelectorAll('[data-v2-todo]').forEach(button=>button.addEventListener('click',()=>setActiveTab('todo')));
  document.querySelector('[data-v2-canvas]').addEventListener('click',()=>{setActiveTab('settings');const feed=elements.settingsCanvasFeed;for(let p=feed.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;feed.scrollIntoView({block:'center',behavior:'smooth'});feed.focus()});
  document.querySelector('#v2-save-import-mode').addEventListener('click',saveV2CanvasPreference);
  document.querySelector('#v2-import-now').addEventListener('click',runV2CanvasNow);
  document.querySelectorAll('[name="v2-canvas-mode"]').forEach(r=>r.addEventListener('change',()=>{document.querySelector('#v2-canvas-status').textContent='Choose Save import preference to apply this change.'}));
  let currentDate = v2TodayDate;
  setInterval(() => {
    const today = todayString();
    renderV2Date();
    if (today !== currentDate) {
      currentDate = today;
      v2TodayDate = today;
      renderTodoList();
    }
    renderV2Today();
    renderV2Sync();
  }, 30000);
  matchMedia("(max-width: 760px), (max-width: 1366px) and (any-pointer: coarse)").addEventListener("change",()=>renderCalendar());
  const attentionColumns=document.querySelector('.v2-today-columns');
  if(attentionColumns){const observer=new ResizeObserver(()=>requestAnimationFrame(balanceV2Attention));observer.observe(attentionColumns.firstElementChild);}
  renderV2Date();
}
function renderV2Date(){document.querySelector('#v2-date').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}
function renderV2Sync(){const el=document.querySelector('#v2-sync-status');el.textContent=authState.isAuthenticated?(lastCloudSyncMessage||'Connected to your planner'):'Sign in to sync your planner';document.querySelector('#v2-profile').textContent=getSettings().name||authState.profile?.email||''}
function renderV2Navigation(){
 const labels={photo:'Photo',study:'Study',today:'Today',calendar:'Calendar',todo:'To-Do',classes:'Classes',events:'Events',homework:'Homework',exams:'Exams',reminders:'Reminders',settings:'Settings',more:'More'};
 document.querySelector('#v2-current-section').textContent=labels[state.activeTab]||'Today';
 document.querySelector('#v2-section-description').textContent={study:'Class by class. Session by session. Your progress, in view.',today:'Your classes, plans, and deadlines. One place.',calendar:'See the week ahead. Make space for what matters.',todo:'Your homework, study sessions, and little things. Together.',settings:'Your planner, your preferences.',more:'All your planner tools, close by.'}[state.activeTab]||labels[state.activeTab];
 document.querySelectorAll('.v2-bottom-nav .tab-button').forEach(b=>{const active=b.dataset.tab===state.activeTab||(b.dataset.tab==='more'&&!['today','calendar','todo','classes'].includes(state.activeTab));b.classList.toggle('is-active',active);b.setAttribute('aria-selected',active)});
 renderV2Date();
}
function v2AppendItem(target,item,date=v2TodayDate){
 const row=document.createElement('article');row.className='v2-agenda-item'+(item.status==='done'?' is-complete':'');applyItemColor(row,item.color);
 const check=buildDayStatusButton(item);if(check){check.className='todo-check';check.textContent=item.status==='done'?'✓':'';check.setAttribute('aria-label',`${item.status==='done'?'Mark pending':'Complete'} ${item.title}`);row.append(check)}
 const body=document.createElement('button');body.type='button';body.className='v2-item-content';body.innerHTML=`<span class="v2-item-type">${escapeHtml(item.label||item.kind)}</span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.location || (["homework","exam"].includes(item.kind) ? (item.meta || "").split(" • ")[0] : ""))}</small>`;body.addEventListener('click',()=>openCalendarItemDetails(item,date));row.append(body);
 if(item.priority||item.overdueLabel){
  const badges=document.createElement('span');badges.className='planner-attention-badges';
  if(item.priority){const badge=document.createElement('span');badge.className='priority-label';badge.textContent='Priority';badges.append(badge)}
  if(item.overdueLabel){const badge=document.createElement('span');badge.className='todo-overdue';badge.textContent=item.overdueLabel;badges.append(badge)}
  body.append(badges);
 }
 const timing=document.createElement('div');timing.className='planner-today-time';
 const time=document.createElement('time');time.textContent=item.displayTime||'Any time';
 if(item.startTime)time.setAttribute('datetime',`${date}T${item.startTime}`);
 const dateLabel=document.createElement('span');dateLabel.textContent=formatShortDate(date,{weekday:'short'});
 timing.append(time,dateLabel);row.append(timing);target.append(row);
}
function balanceV2Attention(){
 const columns=document.querySelector('.v2-today-columns'),attention=document.querySelector('#v2-attention');
 if(!columns||!attention)return;
 const rows=[...attention.children];
 rows.forEach(row=>row.hidden=false);
 const stacked=getComputedStyle(columns).gridTemplateColumns.split(' ').length===1;
 const bottom=columns.firstElementChild.getBoundingClientRect().bottom-18;
 const visible=rows.map((row,index)=>index<5||(!stacked&&row.getBoundingClientRect().bottom<=bottom));
 rows.forEach((row,index)=>row.hidden=!visible[index]);
}
function renderV2Today(){
 if(!document.querySelector('#v2-day-list'))return;
 renderV2Date();renderV2Sync();
 const date=v2TodayDate||todayString(),anchor=new Date(date+'T12:00:00'),first=new Date(anchor);const weekStart=getSettings().customization.weekStart==='monday'?1:0;first.setDate(first.getDate()-(first.getDay()-weekStart+7)%7);
 const strip=document.querySelector('#v2-week-strip');strip.innerHTML='';for(let i=0;i<7;i++){const d=new Date(first);d.setDate(first.getDate()+i);const key=isoDate(d),b=document.createElement('button');b.type='button';b.className=key===date?'is-active':'';b.setAttribute('aria-pressed',key===date);b.innerHTML=`<span>${escapeHtml(d.toLocaleDateString(undefined,{weekday:'short'}))}</span><strong>${d.getDate()}</strong>`;b.addEventListener('click',()=>{v2TodayDate=key;renderV2Today()});strip.append(b)}
 document.querySelector('#v2-agenda-date').textContent=formatLongDate(date);
 const items=getItemsForDate(date),active=items.filter(i=>i.status!=='done'),completed=items.filter(i=>i.status==='done');
 const list=document.querySelector('#v2-day-list'),done=document.querySelector('#v2-day-completed');list.innerHTML='';done.innerHTML='';active.forEach(i=>v2AppendItem(list,i));completed.forEach(i=>v2AppendItem(done,i));if(!active.length)list.innerHTML='<p class="empty-state">Nothing scheduled or due. Add a class, event, or to-do to get started.</p>';if(!completed.length)done.innerHTML='<p class="empty-state">Completed items will stay here.</p>';document.querySelector('#v2-day-completed-count').textContent=`(${completed.length})`;
 const now = new Date();
 const upcoming = active.filter(item => v2IsUpcoming(item, date, now))
  .sort((a,b) => (a.sortKey || '23:59').localeCompare(b.sortKey || '23:59'));
 const up = document.querySelector('#v2-up-next'); up.replaceChildren();
 upcoming.slice(0, 3).forEach((item, index) => {
  const row = document.createElement('button'); row.type = 'button'; row.className = 'v2-preview-item';applyItemColor(row,item.color);
  const countdown = v2TimeUntil(date, item.sortKey, now, item.endTime);
  const timing = ['homework', 'exam'].includes(item.kind) ? countdown.replace('Starts in ', 'Due in ').replace('Starting now', 'Due now') : countdown;
  row.innerHTML = `<span class="v2-item-type">${v2IsOngoing(item, date, now) ? 'Now' : index === 0 ? 'Next' : 'Then'} · ${escapeHtml(timing)}</span><strong>${escapeHtml(item.title)}</strong><span class="settings-note">${escapeHtml(item.meta || item.displayTime || 'Any time')}</span>`;
  row.addEventListener('click', () => openCalendarItemDetails(item, date)); up.append(row);
 });
 if (!upcoming.length) up.innerHTML = '<h2>You’re all clear.</h2><p>No more upcoming items for this day.</p>';
 if (upcoming.length > 3) {
  const more = document.createElement('button'); more.type = 'button'; more.className = 'small-button';
  more.textContent = `View ${upcoming.length - 3} more in your full day ↓`;
  more.addEventListener('click', () => document.querySelector('.v2-full-day').scrollIntoView({behavior:'smooth',block:'start'})); up.append(more);
 }
 const attention=document.querySelector('#v2-attention');attention.innerHTML='';const todo=getTodoItems().filter(i=>i.status!=='done').sort(compareByDateTime);todo.forEach(item=>{const converted=getItemsForDate(item.date).find(x=>x.sourceId===item.id&&x.kind===item.kind);if(!converted)return;const row=document.createElement('div');v2AppendItem(row,{...converted,priority:item.priority,overdueLabel:getTodoOverdueLabel(item,todayString()),attentionDate:formatShortDate(item.date)},item.date);attention.append(row)});if(!todo.length)attention.innerHTML='<p class="empty-state">All caught up. Completed items are in To-Do.</p>';
 const deadlines = v2UpcomingCoursework();
 const coming = document.querySelector('#v2-next-exam'); coming.replaceChildren();
 deadlines.slice(0, 3).forEach((item, index) => {
  const row = document.createElement('button'); row.type = 'button'; row.className = 'v2-preview-item';applyItemColor(row,getStoredItemColor(item.kind==='homework'?'homework':'exams',item));
  row.innerHTML = `<span class="v2-item-type">${item.kind === 'homework' ? 'Homework' : 'Exam / quiz'}${index === 0 ? ' · Next due' : ''}</span><strong>${escapeHtml(item.title)}</strong><span class="settings-note">${item.course ? escapeHtml(item.course) + ' · ' : ''}${formatShortDate(item.date)}${item.time ? ' · ' + formatTime(item.time) : ''}</span>`;
  row.addEventListener('click', () => {
   const detail = getItemsForDate(item.date).find(candidate => candidate.sourceId === item.id && candidate.kind === item.kind);
   if (detail) openCalendarItemDetails(detail, item.date);
  }); coming.append(row);
 });
 if (!deadlines.length) coming.innerHTML = '<p class="settings-note">No upcoming homework, quizzes, or exams.</p>';
 requestAnimationFrame(balanceV2Attention);
 if (deadlines.length > 3) {
  const more = document.createElement('button'); more.type = 'button'; more.className = 'small-button'; more.textContent = 'All upcoming coursework ↗';
  more.addEventListener('click', () => setActiveTab('todo')); coming.append(more);
 }
}
async function v2CanvasRequest(action){
 const token=await getValidAccessToken();if(!token)throw new Error('Sign in before using Canvas imports.');
 const response=await fetch(`${window.DAILY_PLANNER_SUPABASE.url}/functions/v1/uniplan-canvas-v2`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,apikey:window.DAILY_PLANNER_SUPABASE.anonKey},body:JSON.stringify({action})});
 const data=await response.json();if(!response.ok)throw new Error(data.error||'Canvas sync could not finish. Please try again.');return data;
}
async function loadV2CanvasPreference(){
 try{const {data,error}=await supabaseClient.from('planner_canvas_automation').select('mode,last_checked_at,next_check_at,last_error').eq('user_id',authState.userId).maybeSingle();if(error)throw error;v2CanvasPreference=data;document.querySelector(`[name="v2-canvas-mode"][value="${data?.mode==='automatic'?'automatic':'manual'}"]`).checked=true;renderV2CanvasStatus()}catch{document.querySelector('#v2-canvas-status').textContent='Automatic imports need backend setup. Manual Canvas review is available below.'}
}
function renderV2CanvasStatus(){const p=v2CanvasPreference;document.querySelector('#v2-import-now').hidden=p?.mode!=='automatic';document.querySelector('#v2-canvas-status').textContent=p?.last_error?`Last check needs attention: ${p.last_error}`:p?.mode==='automatic'?`Automatic imports are on.${p.last_checked_at?' Last checked '+new Date(p.last_checked_at).toLocaleString()+'.':''}${p.next_check_at?' Next check by '+new Date(p.next_check_at).toLocaleString()+'.':''}`:'Manual mode. Use Check Canvas calendar below to review and add items.'}
async function saveV2CanvasPreference(){
 if(v2CanvasBusy)return;v2CanvasBusy=true;const status=document.querySelector('#v2-canvas-status'),b=document.querySelector('#v2-save-import-mode');b.disabled=true;
 try{if(!authState.isAuthenticated)throw new Error('Sign in first.');const mode=document.querySelector('[name="v2-canvas-mode"]:checked').value;const feed=elements.settingsCanvasFeed.value.trim();if(mode==='automatic'&&!isCanvasFeedUrl(feed))throw new Error('Add a valid Canvas calendar feed before turning on automatic imports.');if(feed&&!isCanvasFeedUrl(feed))throw new Error('Enter a valid Canvas feed URL.');state.data.settings.canvasFeedUrl=feed;saveDataLocally();if(cloudSaveTimer){clearTimeout(cloudSaveTimer);cloudSaveTimer=null}await saveDataToSupabase();const {error}=await supabaseClient.from('planner_canvas_automation').upsert({user_id:authState.userId,mode,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',next_check_at:mode==='automatic'?new Date().toISOString():null});if(error)throw error;await loadV2CanvasPreference();status.textContent=mode==='automatic'?'Automatic imports enabled. New items will be checked every 3 days; you can also check now.':'Manual import mode saved.'}catch(error){status.textContent=error.message||'Could not save import preference.'}finally{v2CanvasBusy=false;b.disabled=false}
}
async function runV2CanvasNow(){if(v2CanvasBusy)return;v2CanvasBusy=true;const b=document.querySelector('#v2-import-now'),status=document.querySelector('#v2-canvas-status');b.disabled=true;status.textContent='Checking Canvas…';try{if(cloudSaveTimer){clearTimeout(cloudSaveTimer);cloudSaveTimer=null;await saveDataToSupabase()}const result=await v2CanvasRequest('sync');await refreshCloudData();await loadV2CanvasPreference();status.textContent=`Canvas checked. ${result.added||0} new items added. Existing items were kept.`}catch(error){status.textContent=error.message}finally{b.disabled=false;v2CanvasBusy=false}}

function setupV2Tutorial(){ setupInteractiveTour(); }
function v2NextAssignment(classTitle){
 return getNextVisibleOccurrences(state.data.homework).filter(item=>item.status!=='done'&&item.course?.trim().toLowerCase()===classTitle.trim().toLowerCase()).sort(compareByDateTime)[0];
}

function v2TimeUntil(date,time,now=new Date(),endTime){
 if(!/^\d{2}:\d{2}$/.test(time||''))return 'Coming up';
 const ongoing=v2IsOngoing({sortKey:time,endTime},date,now);
 const minutes=Math.max(0,Math.ceil((new Date(`${date}T${ongoing?endTime:time}:00`)-now)/60000));
 if(!minutes)return 'Starting now';
 const days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60),mins=minutes%60;
 return (ongoing?'Ends in ':'Starts in ')+[days?`${days}d`:'',hours?`${hours}h`:'',mins?`${mins}m`:''].filter(Boolean).join(' ');
}

function v2IsOngoing(item,date,now=new Date()){
 return Boolean(item.endTime && new Date(`${date}T${item.sortKey}:00`) <= now && new Date(`${date}T${item.endTime}:00`) > now);
}
function v2IsUpcoming(item,date,now=new Date()){
 const today=isoDate(now),clock=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
 if(item.endTime && new Date(`${date}T${item.sortKey}:00`) <= now){
  return v2IsOngoing(item,date,now);
 }
 return date > today || (date === today && (item.sortKey || '23:59') >= clock);
}

function v2ImportMatches(item,panelKind,today){
 return item.date>=today && (panelKind==='all' || (item.kind||'homework')===panelKind);
}

function v2NextDueCoursework(now = new Date()) {
 return v2UpcomingCoursework(now)[0];
}

function v2UpcomingCoursework(now = new Date()) {
 const today = isoDate(now);
 const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
 return [
  ...state.data.homework.map(item => ({...item, kind: 'homework'})),
  ...state.data.exams.map(item => ({...item, kind: 'exam'})),
 ].filter(item => item.status !== 'done' && (item.date > today || (item.date === today && (!item.time || item.time >= clock))))
  .sort((a, b) => `${a.date} ${a.time || '23:59'}`.localeCompare(`${b.date} ${b.time || '23:59'}`));
}

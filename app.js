let token = localStorage.getItem('eventhub_token');
let currentUser = JSON.parse(localStorage.getItem('eventhub_user') || 'null');
let authMode = 'login';
const $ = id => document.getElementById(id);
const headers = () => ({'Content-Type':'application/json', ...(token ? {Authorization:`Bearer ${token}`} : {})});
async function api(url, options={}) {
  const response = await fetch(url, {...options, headers:{...headers(), ...(options.headers||{})}});
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800)}
function escapeHtml(value=''){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function dateText(value){return new Date(value).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})}
function updateAuth(){ $('userLabel').textContent=currentUser?`Hi, ${currentUser.name}`:''; $('loginOpen').classList.toggle('hidden',!!currentUser); $('registerOpen').classList.toggle('hidden',!!currentUser); $('logoutBtn').classList.toggle('hidden',!currentUser); $('organizerNav').classList.toggle('hidden',!currentUser||currentUser.role!=='organizer'); }
function showView(view){
  ['events','my','organizer'].forEach(v=>$(v==='events'?'eventsSection':v==='my'?'mySection':'organizerSection').classList.toggle('hidden',v!==view));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  if(view==='my')loadMy(); if(view==='organizer')loadOrganizer();
  if(view==='events') $('sectionTitle').textContent='Upcoming events';
}
document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
async function loadEvents(){
  try{
    const events=await api('/api/events'); $('eventCount').textContent=`${events.length} events`;
    $('eventsGrid').innerHTML=events.length?events.map((e,i)=>`
      <article class="event-card"><div class="event-cover cover-${i%3+1}">${escapeHtml(e.title)}</div><div class="event-content">
      <div class="event-meta"><span>▣ ${dateText(e.event_date)}</span><span>⌖ ${escapeHtml(e.location)}</span></div>
      <h3>${escapeHtml(e.title)}</h3><p>${escapeHtml(e.description)}</p>
      <div class="event-bottom"><span class="capacity">${e.registered_count}/${e.capacity} seats booked</span><button class="btn btn-primary" onclick="registerEvent(${e.id})">Register</button></div>
      </div></article>`).join(''):'<div class="empty">No events available yet.</div>';
  }catch(e){$('eventsGrid').innerHTML=`<div class="empty">${escapeHtml(e.message)}</div>`}
}
async function registerEvent(id){
  if(!currentUser){openAuth('login');toast('Please log in to register.');return}
  try{const d=await api('/api/registrations',{method:'POST',body:JSON.stringify({event_id:id})});toast(d.message);loadEvents()}catch(e){toast(e.message)}
}
async function loadMy(){
  if(!currentUser){$('myList').innerHTML='<div class="empty">Please log in to view your registrations.</div>';return}
  try{const rows=await api('/api/registrations/my');$('myList').innerHTML=rows.length?rows.map(r=>`
    <div class="registration-row"><div><h3>${escapeHtml(r.title)}</h3><p>${dateText(r.event_date)} · ${escapeHtml(r.location)}</p></div>
    <div><span class="status ${r.status==='cancelled'?'cancelled':''}">${r.status}</span> ${r.status==='active'?`<button class="btn btn-outline" onclick="cancelRegistration(${r.registration_id})">Cancel</button>`:''}</div></div>`).join(''):'<div class="empty">You have not registered for any events yet.</div>'}
  catch(e){$('myList').innerHTML=`<div class="empty">${escapeHtml(e.message)}</div>`}
}
async function cancelRegistration(id){if(!confirm('Are you sure you want to cancel this registration?'))return;try{const d=await api(`/api/registrations/${id}`,{method:'DELETE'});toast(d.message);loadMy();loadEvents()}catch(e){toast(e.message)}}
async function loadOrganizer(){
  if(!currentUser||currentUser.role!=='organizer')return;
  const events=await api('/api/events');
  $('organizerEvents').innerHTML='<h3>Your events</h3>'+events.filter(e=>e.organizer_id===currentUser.id).map(e=>`<div class="registration-row"><div><h3>${escapeHtml(e.title)}</h3><p>${dateText(e.event_date)} · ${e.registered_count}/${e.capacity} registrations</p></div><button class="btn btn-outline" onclick="deleteEvent(${e.id})">Delete event</button></div>`).join('');
}
$('eventForm').addEventListener('submit',async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));data.capacity=Number(data.capacity);try{const d=await api('/api/events',{method:'POST',body:JSON.stringify(data)});toast(d.message);e.target.reset();loadEvents();loadOrganizer()}catch(err){toast(err.message)}});
async function deleteEvent(id){if(!confirm('Delete this event and its registrations?'))return;try{await api(`/api/events/${id}`,{method:'DELETE'});toast('Event deleted.');loadEvents();loadOrganizer()}catch(e){toast(e.message)}}
function openAuth(mode){authMode=mode;$('authModal').classList.remove('hidden');$('modalTitle').textContent=mode==='login'?'Login':'Create account';$('authSubmit').textContent=mode==='login'?'Login':'Create account';$('nameField').classList.toggle('hidden',mode==='login');$('nameField').querySelector('input').required=mode==='register';$('authSwitch').innerHTML=mode==='login'?'New here? <a href="#" id="switchMode">Create an account</a>':'Already have an account? <a href="#" id="switchMode">Login</a>';$('authMessage').textContent='';$('switchMode').onclick=ev=>{ev.preventDefault();openAuth(authMode==='login'?'register':'login')}}
$('loginOpen').onclick=()=>openAuth('login');$('registerOpen').onclick=()=>openAuth('register');$('closeModal').onclick=()=>$('authModal').classList.add('hidden');
$('authForm').addEventListener('submit',async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));try{const result=await api(`/api/auth/${authMode}`,{method:'POST',body:JSON.stringify(data)});token=result.token;currentUser=result.user;localStorage.setItem('eventhub_token',token);localStorage.setItem('eventhub_user',JSON.stringify(currentUser));updateAuth();$('authModal').classList.add('hidden');toast(result.message);loadEvents()}catch(err){$('authMessage').textContent=err.message}});
$('logoutBtn').onclick=()=>{token=null;currentUser=null;localStorage.removeItem('eventhub_token');localStorage.removeItem('eventhub_user');updateAuth();showView('events');toast('Logged out successfully.')};
updateAuth();loadEvents();

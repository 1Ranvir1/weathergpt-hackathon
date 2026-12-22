const $ = id => document.getElementById(id);
// Shared motion keeps interactions consistent, including reduced-motion preferences.
const uiMotion = (() => {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = 'cubic-bezier(.22, 1, .36, 1)';
  let transition, revision = 0;
  function reveal(element) {
    if (!preference.matches && element?.animate) {
      element.animate([
        {opacity: 0, transform: 'translateY(12px)'},
        {opacity: 1, transform: 'translateY(0)'}
      ], {duration: 320, easing: ease});
    }
  }
  function changeLayout(update) {
    const current = ++revision;
    transition?.skipTransition();
    if (preference.matches || !document.startViewTransition) {
      update();
      reveal(document.querySelector('.content > section:not([hidden])'));
      return;
    }
    transition = document.startViewTransition(() => {
      if (current === revision) update();
    });
    // A newer interaction can skip a snapshot before it becomes ready.
    transition.ready.catch(() => {});
  }
  preference.addEventListener('change', () => {
    if (!preference.matches) return;
    transition?.skipTransition();
    document.getAnimations().forEach(animation => {
      if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
    });
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || button.classList.contains('preview-open') || preference.matches) return;
    button.animate?.([{scale: '.96'}, {scale: '1'}], {duration: 260, easing: ease});
  });
  return {get reduced() {return preference.matches;}, ease, reveal, changeLayout};
})();
let locationChoice = null, forecast = null, messages = [], generation = 0, chatBusy = false, historyGeneration = 0, chatGeneration = 0;
const fmt = (v, unit='') => v == null ? '—' : `${v}${unit}`;
const escapeHtml = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = code => code == null ? '—' : code===0 ? '☀' : code<=3 ? '☁' : code>=95 ? 'ϟ' : code>=71&&code<=77 ? '❄' : code>=51 ? '☂' : '≋';
const conditions = {0:'Clear sky',1:'Mainly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Freezing fog',51:'Light drizzle',53:'Drizzle',55:'Dense drizzle',56:'Freezing drizzle',57:'Freezing drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',66:'Freezing rain',67:'Heavy freezing rain',71:'Light snow',73:'Snow',75:'Heavy snow',77:'Snow grains',80:'Rain showers',81:'Rain showers',82:'Heavy rain showers',85:'Snow showers',86:'Heavy snow showers',95:'Thunderstorm',96:'Thunderstorm with hail',99:'Thunderstorm with hail'};
function error(message=''){ $('error').hidden=!message; $('error').textContent=message;window.dispatchEvent(new CustomEvent('weather-error',{detail:message})); }
async function api(path,body){
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),70000);
 try {
  const response=await fetch(path,{signal:controller.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await response.json().catch(()=>null);
  if(data?.membership)WeatherMembership.apply(data.membership);
  if(!response.ok || !data){
   const temporary=response.status>=500 || !data || response.status===408;
   const problem=Error(temporary?'WeatherGPT is reconnecting. Please try again shortly.':data.error||'Request failed');
   problem.temporary=temporary && response.status!==429;
   const after=response.headers.get('Retry-After');
   if(after)problem.retryAfter=/^\d+$/.test(after)?Number(after)*1000:Date.parse(after)-Date.now();
   throw problem;
  }
  return data;
 } catch(e) {
  if(e.name==='AbortError'||e instanceof TypeError)throw Object.assign(Error('Unable to connect. Check your connection and try again.'),{temporary:true});
  throw e;
 } finally {clearTimeout(timer);}
}
const params = () => new URLSearchParams({latitude:locationChoice.latitude,longitude:locationChoice.longitude,model:$('forecast-model')?.value||'best_match'});
let searchGeneration=0;
async function search(e){if(e)e.preventDefault();const id=++searchGeneration;error();$('locations').textContent='Finding matching locations…';try{const d=await api('/api/locations?q='+encodeURIComponent($('city').value.trim()));if(id!==searchGeneration)return;$('locations').replaceChildren();if(!d.results.length){$('locations').textContent='No matching cities. Try another spelling or a nearby city.';return;}for(const l of d.results){const b=document.createElement('button');b.textContent=[l.name,l.admin1,l.country].filter(Boolean).join(', ');b.onclick=()=>choose(l);$('locations').append(b);}}catch(e){if(id===searchGeneration){$('locations').textContent='';error(e.message);}}}
function clearChat(){chatGeneration++;messages=[];$('messages').replaceChildren();addMessage('assistant','Ask about weather for your selected location. Try “Will it rain tomorrow?”');}
function choose(l){locationChoice=l;$('locations').replaceChildren();$('location-name').textContent=[l.name,l.admin1,l.country].filter(Boolean).join(', ');$('location-coords').textContent=`${l.latitude.toFixed(2)}°, ${l.longitude.toFixed(2)}°`;$('chat-location').textContent=l.name;$('history-result').replaceChildren();historyGeneration++;clearChat();loadWeather();window.dispatchEvent(new Event('weather-location-changed'));}
// One area only. Never put chat, reports, access flags or member-only data in the snapshot.
const areaKey = loc => [loc.latitude.toFixed(4),loc.longitude.toFixed(4)].join(',');
function readSnapshot(loc){
 let saved;
 if(!window.EmberStart?.automatic)try {saved=JSON.parse(localStorage.getItem('wg-current'));} catch {}
 return [saved,window.EmberStart?.snapshot].filter(s=>s?.key===areaKey(loc) && s.current &&
    Number.isFinite(s.at) && Date.now()>=s.at && Date.now()-s.at<3*3600000)
    .sort((a,b)=>b.at-a.at)[0];
}
function displaySaved(loc){
 const saved=readSnapshot(loc);
 const el=document.querySelector('.sky-hero .card-top')?.firstElementChild;
 if(el)el.textContent=saved?'LAST FORECAST · '+new Date(saved.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'LOCAL FORECAST';
 if(!saved)return false;
 const c=saved.current;
 $('temperature').textContent=fmt(c.temperature_2m);
 $('condition').textContent=conditions[c.weather_code]||'Saved forecast';
 $('humidity').textContent=fmt(c.relative_humidity_2m,'%');
 $('wind').textContent=fmt(c.wind_speed_10m,' km/h');
 $('precipitation').textContent=fmt(c.precipitation,' mm');
 $('updated').textContent='Saved model forecast · MET Norway · '+new Date(saved.at).toLocaleString();
 return true;
}
let retryTimer, pendingRefresh=false, nextAttempt=0, refreshInFlight=false;
function retryVisible(){
 if(!pendingRefresh || document.hidden || !navigator.onLine || chatBusy || Date.now()<nextAttempt)return;
 clearTimeout(retryTimer);
 loadWeather();
}
addEventListener('online',retryVisible);
document.addEventListener('visibilitychange',retryVisible);
async function loadWeather(){
 if(!locationChoice)return;
 clearTimeout(retryTimer);pendingRefresh=false;
 const id=++generation,loc=locationChoice,query=params();nextAttempt=0;
 refreshInFlight=true;
 forecast=null;$('send').disabled=chatBusy;$('export').disabled=true;
 $('data-status').textContent='Loading…';error();
 ['temperature','humidity','wind','precipitation'].forEach(k=>$(k).textContent='—');
 $('current-place').textContent=loc.name;$('condition').textContent='Connecting to WeatherGPT…';
 $('forecast').replaceChildren();$('chart').replaceChildren();$('risks').textContent='Loading indicators…';
 $('updated').textContent='Forecast by MET Norway';$('forecast-source-note')?.replaceChildren();
 const cached=displaySaved(loc);
 $('feels').textContent=cached?'Refreshing the forecast…':'Getting local conditions…';
 const delays=[2500,6500,14000,24000,32000];
 async function attempt(n){
  if(id!==generation)return;
  if(document.hidden){pendingRefresh=true;refreshInFlight=false;return;}
  try{
   const d=await api('/api/weather?'+query);
   if(id!==generation)return;
   if(!d.current||!Array.isArray(d.daily))throw Object.assign(Error('Forecast unavailable'),{temporary:true});
   forecast=d;render(d);
   const label=document.querySelector('.sky-hero .card-top')?.firstElementChild;
   if(label)label.textContent='THE SKY, RIGHT NOW';
   if(!window.EmberStart?.automatic)try{localStorage.setItem('wg-current',JSON.stringify({key:areaKey(loc),current:d.current,at:Date.now()}));}catch{}
   window.dispatchEvent(new Event('weather-data-changed'));
   $('send').disabled=chatBusy;$('export').disabled=false;refreshInFlight=false;
   if(n>0)WeatherMembership.refresh();
  }catch(e){
   if(id!==generation)return;
   const retry=e.temporary && n<delays.length;
   const text=retry?'Reconnecting automatically…':'Use Refresh in the menu to try again.';
   $('data-status').textContent='Waiting for forecast';$('feels').textContent=text;
   if(!cached)$('condition').textContent=retry?'Connecting to WeatherGPT…':'Forecast temporarily unavailable';
   $('risks').textContent='Risk indicators unavailable. Check IMD for official warnings.';
   if(!e.temporary)error(e.message);
   refreshInFlight=false;pendingRefresh=!!e.temporary;
   nextAttempt=Date.now()+Math.max(0,e.retryAfter||0);
   if(retry && nextAttempt-Date.now()<3600000){
    retryTimer=setTimeout(()=>{pendingRefresh=false;refreshInFlight=true;attempt(n+1);},Math.max(delays[n],nextAttempt-Date.now()));
   }
  }
 }
 return attempt(0);
}
function render(d){const c=d.current;$('data-status').textContent='Model forecast';$('temperature').textContent=fmt(c.temperature_2m);$('condition').textContent=conditions[c.weather_code]||'Condition unavailable';$('feels').textContent='Feels like '+fmt(c.apparent_temperature,' °C');$('humidity').textContent=fmt(c.relative_humidity_2m,'%');$('wind').textContent=fmt(c.wind_speed_10m,' km/h');$('precipitation').textContent=fmt(c.precipitation,' mm');$('updated').textContent=`Model valid: ${c.time.replace('T',' ')} · ${d.timezone} | Retrieved: ${new Date(d.retrieved_at).toLocaleString()} · ${d.model_name}`;
 $('forecast').innerHTML=d.daily.map((x,i)=>`<div class="day"><div>${i===0?'Today':new Date(x.time+'T12:00:00').toLocaleDateString('en',{weekday:'short'})}</div><div class="date">${escapeHtml(x.time.slice(5))}</div><div class="icon" title="${escapeHtml(conditions[x.weather_code]||'Unknown')}">${icon(x.weather_code)}</div><div class="temps">${fmt(x.temperature_2m_max,'°')} <span>${fmt(x.temperature_2m_min,'°')}</span></div><div class="rain">${fmt(x.precipitation_probability_max,'%')}</div></div>`).join('');
 $('risks').innerHTML=d.risks.length?d.risks.map(r=>`<div class="risk"><strong>${escapeHtml(r.type)} · ${escapeHtml(r.date)}</strong><br>${escapeHtml(r.advice)}<br><small>${escapeHtml(r.detail)}</small></div>`).join(''):!d.daily.length?'':'<p class="muted small">No app thresholds triggered in the next 7 days. Check official warnings before making weather-sensitive plans.</p>';
 const h=d.hourly.filter(x=>x.time>=c.time.slice(0,13)+':00').slice(0,24);drawChart(h);renderForecastSource(d);
}
function renderForecastSource(data) {
  $('data-status').textContent = 'MET Norway · model forecast';
  $('updated').textContent = `Model valid: ${data.current.time.replace('T',' ')} · ${data.timezone} | Retrieved: ${new Date(data.retrieved_at).toLocaleString()} · ${data.source}`;
  let note = $('forecast-source-note');
  if (!note) {
    note = document.createElement('p');
    note.id = 'forecast-source-note';
    note.className = 'small muted';
    $('updated').after(note);
  }
  note.textContent = data.source_note || '';
  note.hidden = !data.source_note;
  $('model-note').textContent = `${data.source} · Regional map uses MET Norway forecasts`;
  const link = document.querySelector('footer a');
  link.href = data.source_url || 'https://www.met.no/en';
  link.textContent = 'Forecast data by ' + (data.provider || 'MET Norway');
}
function drawChart(hours){const valid=hours.filter(x=>Number.isFinite(x.temperature_2m));if(!valid.length){$('chart').textContent='Hourly temperatures unavailable.';return;}const lo=Math.floor(Math.min(...valid.map(x=>x.temperature_2m)))-2,hi=Math.ceil(Math.max(...valid.map(x=>x.temperature_2m)))+2;const px=i=>42+i*510/Math.max(hours.length-1,1),py=v=>122-(v-lo)/(hi-lo)*100;let path='',pen=false;hours.forEach((h,i)=>{if(!Number.isFinite(h.temperature_2m)){pen=false;return;}path+=`${pen?'L':'M'}${px(i)},${py(h.temperature_2m)} `;pen=true;});let grid='';for(let i=0;i<3;i++){const v=lo+(hi-lo)*i/2;grid+=`<line class="grid" x1="38" y1="${py(v)}" x2="560" y2="${py(v)}"/><text x="0" y="${py(v)+4}">${v.toFixed(0)}°</text>`;}const labels=hours.map((h,i)=>i%6===0?`<text x="${px(i)}" y="150" text-anchor="middle">${h.time.slice(11,16)}</text>`:'').join('');$('chart').innerHTML=`<svg viewBox="0 0 580 160" role="img" aria-label="Hourly temperature forecast in degrees Celsius">${grid}<path class="line" d="${path}"/>${labels}</svg>`;}
function addMessage(role,text,meta=''){const div=document.createElement('div');div.className='message '+role;div.textContent=text;if(meta){const label=document.createElement('small');label.textContent='\n\n'+meta;div.append(label);}$('messages').append(div);uiMotion.reveal(div);window.dispatchEvent(new CustomEvent('weather-message',{detail:{role,text}}));$('messages').scrollTo({top:$('messages').scrollHeight,behavior:uiMotion.reduced?'instant':'smooth'});return div;}
async function send(e){e.preventDefault();if(!locationChoice||chatBusy)return;const question=$('question').value.trim();if(!question)return;const chatId=chatGeneration;chatBusy=true;$('send').disabled=true;addMessage('user',question);$('question').value='';const waiting=addMessage('assistant','Checking the forecast…');try{const d=await api('/api/chat',{question,location:locationChoice,language:$('language').value,model:$('forecast-model')?.value||'best_match',profile:$('advice-profile')?.value||'general',messages});if(chatId!==chatGeneration){waiting.remove();return;}waiting.remove();WeatherReports.attach(addMessage('assistant',d.answer,[d.mode,d.notice].filter(Boolean).join(' · ')),d.answer);messages.push({role:'user',content:question},{role:'assistant',content:d.answer});messages=messages.slice(-6);}catch(e){if(chatId===chatGeneration){waiting.textContent=e.message;waiting.classList.add('failure');if(!$('question').value)$('question').value=question;}else waiting.remove();}finally{chatBusy=false;$('send').disabled=!locationChoice;}}
$('search-form').onsubmit=search;$('refresh').onclick=loadWeather;$('chat-form').onsubmit=send;$('clear-chat').onclick=clearChat;
document.querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>{$('question').value=b.dataset.question;if($('language').value==='hi')$('question').value=({'Will it rain tomorrow?':'क्या कल बारिश होगी?','What is the forecast this week?':'इस सप्ताह मौसम कैसा रहेगा?','Are there official weather warnings?':'क्या आधिकारिक मौसम चेतावनी है?'})[b.dataset.question];$('chat-form').requestSubmit();});
function selectView(button) {
  document.querySelectorAll('[data-view]').forEach(item => {
    item.classList.toggle('active', item === button);
    if (item === button) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  ['overview','history','alerts','climate'].forEach(id => $(id).hidden = button.dataset.view !== id);
  $('page-name').textContent = button.textContent.trim();
}
document.querySelector('[data-view="overview"]').setAttribute('aria-current', 'page');
document.querySelectorAll('[data-view]').forEach(button => button.onclick = () => {
  uiMotion.changeLayout(() => selectView(button));
});
$('history-form').onsubmit=async e=>{e.preventDefault();if(!locationChoice){error('Select a location first.');return;}error();const id=++historyGeneration;const q=params();q.set('start',$('start-date').value);q.set('end',$('end-date').value);$('history-result').textContent='Loading historical reanalysis…';try{const d=await api('/api/history?'+q);if(id!==historyGeneration)return;$('history-result').innerHTML=`<div class="summary"><div>Mean temperature<strong>${fmt(d.mean_temperature,' °C')}</strong><small>${d.temperature_days} valid days</small></div><div>Total precipitation<strong>${fmt(d.total_precipitation,' mm')}</strong><small>${d.rain_days} valid days</small></div></div><p class="muted small">${escapeHtml(d.source)} · ${escapeHtml(d.note)}</p><div class="table-scroll"><table><thead><tr><th>Date</th><th>Mean temperature (°C)</th><th>Precipitation (mm)</th></tr></thead><tbody>${d.daily.map(r=>`<tr><td>${escapeHtml(r.time)}</td><td>${fmt(r.temperature_2m_mean)}</td><td>${fmt(r.precipitation_sum)}</td></tr>`).join('')}</tbody></table></div>`;}catch(e){if(id===historyGeneration){$('history-result').textContent='';error(e.message);}}};
$('export').onclick=()=>{if(!forecast)return;const csv=['date,max_temperature_C,min_temperature_C,rain_probability_percent,precipitation_mm,wind_gust_kmh',...forecast.daily.map(d=>[d.time,d.temperature_2m_max,d.temperature_2m_min,d.precipitation_probability_max,d.precipitation_sum,d.wind_gusts_10m_max].join(','))].join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`WeatherGPT-${locationChoice.name.replace(/[^a-z0-9]/gi,'_')}-forecast.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
const end=new Date();end.setDate(end.getDate()-7);const start=new Date(end);start.setDate(start.getDate()-29);const isoLocal=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;['start-date','end-date'].forEach(id=>$(id).max=isoLocal(end));$('start-date').value=isoLocal(start);$('end-date').value=isoLocal(end);
api('/api/health').then(d=>$('ai-status').textContent=d.ai_enabled?'● AI configured':'● Data-answer mode').catch(()=>$('ai-status').textContent='Server unavailable');
// The Android app bundles the public interface. Browsers keep a versioned copy after the first visit.
if(!window.EmberStart && 'serviceWorker' in navigator && !navigator.userAgent.includes('EmberHome/')){
 navigator.serviceWorker.register('/offline.js').catch(()=>{});
}

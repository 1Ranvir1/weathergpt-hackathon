/* Local-first language, voice, CAP notifications and climate UI. */
(() => {
 const locales={en:'en-IN',hi:'hi-IN',pa:'pa-IN',bn:'bn-IN',mr:'mr-IN',gu:'gu-IN',ta:'ta-IN',te:'te-IN',kn:'kn-IN',ml:'ml-IN'};
 const labels={
 en:['Overview','Historical analysis','Official alerts','Climate trends','Your weather, understood.','Humidity','Wind speed','Precipitation','The week ahead','Temperature outlook','Search','Refresh','Speak','Read answer','Stop','Ask about your weather…','Forecast model','Watch this location','Check warnings','Analyze climate','Export forecast'],
 hi:['अवलोकन','ऐतिहासिक विश्लेषण','आधिकारिक चेतावनी','जलवायु रुझान','आपका मौसम, आसान भाषा में।','नमी','हवा की गति','वर्षण','आने वाला सप्ताह','तापमान पूर्वानुमान','खोजें','ताज़ा करें','बोलें','उत्तर सुनें','रोकें','मौसम के बारे में पूछें…','पूर्वानुमान मॉडल','इस स्थान की निगरानी करें','चेतावनी जाँचें','जलवायु विश्लेषण','पूर्वानुमान डाउनलोड'],
 pa:['ਸੰਖੇਪ','ਇਤਿਹਾਸਕ ਵਿਸ਼ਲੇਸ਼ਣ','ਅਧਿਕਾਰਤ ਚੇਤਾਵਨੀਆਂ','ਜਲਵਾਯੂ ਰੁਝਾਨ','ਤੁਹਾਡਾ ਮੌਸਮ, ਸੌਖੀ ਭਾਸ਼ਾ ਵਿੱਚ।','ਨਮੀ','ਹਵਾ ਦੀ ਗਤੀ','ਵਰਖਾ','ਆਉਣ ਵਾਲਾ ਹਫ਼ਤਾ','ਤਾਪਮਾਨ ਦਾ ਅਨੁਮਾਨ','ਖੋਜੋ','ਤਾਜ਼ਾ ਕਰੋ','ਬੋਲੋ','ਜਵਾਬ ਸੁਣੋ','ਰੋਕੋ','ਮੌਸਮ ਬਾਰੇ ਪੁੱਛੋ…','ਪੂਰਵ ਅਨੁਮਾਨ ਮਾਡਲ','ਇਸ ਥਾਂ ਦੀ ਨਿਗਰਾਨੀ ਕਰੋ','ਚੇਤਾਵਨੀਆਂ ਵੇਖੋ','ਜਲਵਾਯੂ ਵਿਸ਼ਲੇਸ਼ਣ','ਪੂਰਵ ਅਨੁਮਾਨ ਡਾਊਨਲੋਡ'],
 bn:['সংক্ষিপ্ত বিবরণ','ঐতিহাসিক বিশ্লেষণ','সরকারি সতর্কতা','জলবায়ুর প্রবণতা','আপনার আবহাওয়া, সহজ ভাষায়।','আর্দ্রতা','বাতাসের গতি','বৃষ্টিপাত','আগামী সপ্তাহ','তাপমাত্রার পূর্বাভাস','খুঁজুন','হালনাগাদ','বলুন','উত্তর শুনুন','থামুন','আবহাওয়া সম্পর্কে জিজ্ঞাসা করুন…','পূর্বাভাস মডেল','এই স্থান পর্যবেক্ষণ করুন','সতর্কতা দেখুন','জলবায়ু বিশ্লেষণ','পূর্বাভাস ডাউনলোড'],
 mr:['आढावा','ऐतिहासिक विश्लेषण','अधिकृत इशारे','हवामान कल','तुमचे हवामान, सोप्या भाषेत.','आर्द्रता','वाऱ्याचा वेग','पर्जन्य','पुढील आठवडा','तापमान अंदाज','शोधा','अद्ययावत करा','बोला','उत्तर ऐका','थांबा','हवामानाबद्दल विचारा…','अंदाज मॉडेल','या ठिकाणावर लक्ष ठेवा','इशारे तपासा','हवामान विश्लेषण','अंदाज डाउनलोड'],
 gu:['ઝાંખી','ઐતિહાસિક વિશ્લેષણ','સત્તાવાર ચેતવણીઓ','આબોહવા વલણ','તમારું હવામાન, સરળ ભાષામાં.','ભેજ','પવનની ગતિ','વરસાદ','આગામી સપ્તાહ','તાપમાનની આગાહી','શોધો','તાજું કરો','બોલો','જવાબ સાંભળો','રોકો','હવામાન વિશે પૂછો…','આગાહી મોડેલ','આ સ્થળ પર નજર રાખો','ચેતવણીઓ તપાસો','આબોહવા વિશ્લેષણ','આગાહી ડાઉનલોડ'],
 ta:['கண்ணோட்டம்','வரலாற்று ஆய்வு','அதிகாரப்பூர்வ எச்சரிக்கைகள்','காலநிலைப் போக்குகள்','உங்கள் வானிலை, எளிய மொழியில்.','ஈரப்பதம்','காற்றின் வேகம்','மழைப்பொழிவு','வரும் வாரம்','வெப்பநிலை முன்னறிவிப்பு','தேடு','புதுப்பி','பேசுங்கள்','பதிலைக் கேளுங்கள்','நிறுத்து','வானிலை பற்றி கேளுங்கள்…','முன்னறிவிப்பு மாதிரி','இந்த இடத்தைக் கண்காணி','எச்சரிக்கைகளைப் பார்','காலநிலை ஆய்வு','முன்னறிவிப்பைப் பதிவிறக்கு'],
 te:['అవలోకనం','చారిత్రక విశ్లేషణ','అధికారిక హెచ్చరికలు','వాతావరణ ధోరణులు','మీ వాతావరణం, సులభమైన భాషలో.','తేమ','గాలి వేగం','వర్షపాతం','వచ్చే వారం','ఉష్ణోగ్రత అంచనా','వెతకండి','తాజా సమాచారం','మాట్లాడండి','జవాబు వినండి','ఆపండి','వాతావరణం గురించి అడగండి…','అంచనా నమూనా','ఈ ప్రాంతాన్ని గమనించండి','హెచ్చరికలు చూడండి','వాతావరణ విశ్లేషణ','అంచనా డౌన్‌లోడ్'],
 kn:['ಅವಲೋಕನ','ಐತಿಹಾಸಿಕ ವಿಶ್ಲೇಷಣೆ','ಅಧಿಕೃತ ಎಚ್ಚರಿಕೆಗಳು','ಹವಾಮಾನ ಪ್ರವೃತ್ತಿಗಳು','ನಿಮ್ಮ ಹವಾಮಾನ, ಸರಳ ಭಾಷೆಯಲ್ಲಿ.','ಆರ್ದ್ರತೆ','ಗಾಳಿಯ ವೇಗ','ಮಳೆ ಪ್ರಮಾಣ','ಮುಂದಿನ ವಾರ','ತಾಪಮಾನ ಮುನ್ಸೂಚನೆ','ಹುಡುಕಿ','ನವೀಕರಿಸಿ','ಮಾತನಾಡಿ','ಉತ್ತರ ಕೇಳಿ','ನಿಲ್ಲಿಸಿ','ಹವಾಮಾನದ ಬಗ್ಗೆ ಕೇಳಿ…','ಮುನ್ಸೂಚನೆ ಮಾದರಿ','ಈ ಸ್ಥಳವನ್ನು ಗಮನಿಸಿ','ಎಚ್ಚರಿಕೆಗಳನ್ನು ನೋಡಿ','ಹವಾಮಾನ ವಿಶ್ಲೇಷಣೆ','ಮುನ್ಸೂಚನೆ ಡೌನ್‌ಲೋಡ್'],
 ml:['അവലോകനം','ചരിത്ര വിശകലനം','ഔദ്യോഗിക മുന്നറിയിപ്പുകൾ','കാലാവസ്ഥാ പ്രവണതകൾ','നിങ്ങളുടെ കാലാവസ്ഥ, ലളിതമായി.','ആർദ്രത','കാറ്റിന്റെ വേഗം','മഴയുടെ അളവ്','വരുന്ന ആഴ്ച','താപനില പ്രവചനം','തിരയുക','പുതുക്കുക','സംസാരിക്കുക','ഉത്തരം കേൾക്കുക','നിർത്തുക','കാലാവസ്ഥയെക്കുറിച്ച് ചോദിക്കൂ…','പ്രവചന മാതൃക','ഈ സ്ഥലം നിരീക്ഷിക്കുക','മുന്നറിയിപ്പുകൾ കാണുക','കാലാവസ്ഥാ വിശകലനം','പ്രവചനം ഡൗൺലോഡ്']
 };
 const storage={read(k,fallback){try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}},write(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}};
 function translate(){
  const lang=$('language').value,t=labels[lang]||labels.en;document.documentElement.lang=lang;storage.write('wg-language',lang);
  ['overview','history','alerts','climate'].forEach((id,i)=>{const span=document.querySelector(`[data-view="${id}"] span`);if(span)span.textContent=t[i];if(id!=='overview')document.querySelector(`#${id} h2`).textContent=t[i];});
  document.querySelector('h1').textContent=t[4];document.querySelectorAll('.current-metrics span').forEach((e,i)=>e.textContent=t[5+i]);
  document.querySelector('.forecast-panel h2').textContent=t[8];document.querySelector('.hourly-panel h2').textContent=t[9];
  document.querySelector('#search-form button').textContent=t[10];$('refresh').textContent=t[11];
  ['voice-start','voice-read','voice-stop'].forEach((id,i)=>$(id).textContent=t[12+i]);$('question').placeholder=t[15];
  document.querySelector('.intelligence-bar label').firstChild.textContent=t[16]+' ';
  $('subscribe-alerts').textContent=t[17];$('alerts-refresh').textContent=t[18];$('climate-submit').textContent=t[19];$('export').textContent='↓ '+t[20];
  const active=document.querySelector('[data-view].active');if(active)$('page-name').textContent=active.textContent.trim();
 }
 const savedLanguage=storage.read('wg-language','en');if(locales[savedLanguage])$('language').value=savedLanguage;
 $('language').addEventListener('change',()=>{stopVoice();translate();});translate();

 // Voice is user-initiated and sends the final transcript when recognition ends.
 let recognition=null,latestAnswer='',latestLanguage=$('language').value;
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 function voiceStatus(text){$('voice-status').textContent=text;}
 function stopVoice(){if(recognition){const old=recognition;recognition=null;old.abort();}window.speechSynthesis?.cancel();$('voice-start').disabled=false;}
 $('voice-start').onclick=()=>{
  stopVoice();
  if(!Speech){voiceStatus('Speech recognition is unavailable in this browser. Try Chrome/Edge or type your question.');return;}
  const current=new Speech();let receivedTranscript=false;recognition=current;current.lang=locales[$('language').value];current.interimResults=true;current.continuous=false;
  voiceStatus('Listening… Speak in the selected language. Pause when you finish to send.');$('voice-start').disabled=true;
  current.onresult=e=>{receivedTranscript=true;$('question').value=Array.from(e.results).map(r=>r[0].transcript).join(' ').slice(0,1500);};
  current.onerror=e=>{current.failed=true;voiceStatus('Microphone/recognition unavailable: '+e.error+'. You can still type your question.');};
  current.onend=()=>{if(recognition!==current)return;recognition=null;$('voice-start').disabled=false;if(receivedTranscript&&!current.failed&&$('question').value.trim()){if(locationChoice&&!chatBusy){$('chat-form').requestSubmit();voiceStatus('Question sent.');}else voiceStatus('Your transcript is ready. Wait for weather to load, then press Send.');}};
  try{current.start();}catch{recognition=null;$('voice-start').disabled=false;voiceStatus('Could not start speech recognition. Check microphone permissions.');}
 };
 $('voice-stop').onclick=()=>{stopVoice();voiceStatus('Voice stopped.');};
 $('chat-form').addEventListener('submit',stopVoice);
 window.addEventListener('pagehide',stopVoice);
 window.addEventListener('weather-message',e=>{if(e.detail.role==='assistant'&&!e.detail.text.includes('Checking the forecast')){latestAnswer=e.detail.text;latestLanguage=$('language').value;}});
 $('voice-read').onclick=()=>{
  stopVoice();if(!latestAnswer){voiceStatus('Ask a question first, then read its answer.');return;}
  if(!window.speechSynthesis){voiceStatus('Read-aloud is unavailable in this browser.');return;}
  const lang=locales[latestLanguage],voices=speechSynthesis.getVoices();
  const voice=voices.find(v=>v.lang.replace('_','-').toLowerCase()===lang.toLowerCase())||voices.find(v=>v.lang.startsWith(latestLanguage));
  if(!voice){voiceStatus('No installed voice for this answer’s language. Install a matching system voice, or read the text.');return;}
  const utterance=new SpeechSynthesisUtterance(latestAnswer);utterance.lang=lang;utterance.voice=voice;utterance.rate=.9;
  utterance.onerror=()=>voiceStatus('Read-aloud failed. The text answer is still available.');utterance.onend=()=>voiceStatus('Finished reading.');
  speechSynthesis.speak(utterance);voiceStatus('Reading answer… Press Stop at any time.');
 };
 $('locate-me').onclick=()=>{
  if(!navigator.geolocation){error('Location access is unavailable. Search a city instead.');return;}
  navigator.geolocation.getCurrentPosition(p=>{choose({name:'My location',latitude:p.coords.latitude,longitude:p.coords.longitude,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone});},()=>error('Location access denied or unavailable. Search your city instead.'),{timeout:12000,maximumAge:300000});
 };
 $('forecast-model').onchange=()=>{clearChat();loadWeather();$('model-comparison').replaceChildren();};
 let comparisonId=0;
 $('compare-models').onclick=async()=>{
  if(!locationChoice)return;const id=++comparisonId;$('model-comparison').textContent='Comparing NOAA GFS and DWD ICON…';
  try{const data=await api('/api/models?'+params());if(id!==comparisonId)return;
   const models=data.models;$('model-comparison').innerHTML='<article class="panel"><h2>GFS / ICON · daily maximum temperature and precipitation</h2><div class="table-scroll"><table><thead><tr><th>Date</th>'+models.map(m=>'<th>'+escapeHtml(m.name)+'</th>').join('')+'</tr></thead><tbody>'+Array.from({length:7},(_,i)=>'<tr><td>'+escapeHtml(models.find(m=>m.daily)?.daily[i]?.time||'—')+'</td>'+models.map(m=>'<td>'+(m.error?escapeHtml(m.error):fmt(m.daily[i]?.temperature_2m_max,' °C')+' / '+fmt(m.daily[i]?.precipitation_sum,' mm'))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="muted small">'+escapeHtml(data.note)+'</p></article>';
  }catch(e){if(id===comparisonId)$('model-comparison').textContent=e.message;}
 };

 // Saved subscriptions are per-browser, with deduplication by location + CAP version.
 let subscriptions=storage.read('wg-subscriptions',[]);if(!Array.isArray(subscriptions))subscriptions=[];
 subscriptions=subscriptions.filter(l=>Number.isFinite(l.latitude)&&Number.isFinite(l.longitude)).slice(0,5);
 let seen=storage.read('wg-alert-seen',{});if(!seen||typeof seen!=='object'||Array.isArray(seen))seen={};
 let alertId=0,polling=false;
 const locationKey=l=>`${Number(l.latitude).toFixed(4)},${Number(l.longitude).toFixed(4)}`;
 function drawSubscriptions(){
  $('subscriptions').replaceChildren();subscriptions.forEach(l=>{const row=document.createElement('div');row.className='subscription';row.textContent=l.name+' · ';const b=document.createElement('button');b.className='secondary';b.textContent='Remove';b.onclick=()=>{subscriptions=subscriptions.filter(x=>locationKey(x)!==locationKey(l));storage.write('wg-subscriptions',subscriptions);drawSubscriptions();};row.append(b);$('subscriptions').append(row);});
 }
 function activeAlerts(d){return d.alerts.filter(a=>Date.parse(a.expires)>Date.now());}
 function notifyAlerts(loc,d){
  if(d.status==='unavailable')return;
  for(const a of activeAlerts(d)){
   const key=locationKey(loc)+'|'+a.id+'|'+a.sent;
   if(seen[key])continue;
   if('Notification' in window&&Notification.permission==='granted'){
    try{new Notification(`${a.severity}: ${a.event}`,{body:`${loc.name}: ${a.headline}`,tag:a.id});seen[key]=a.expires;}catch{$('alert-status').textContent='Desktop notification delivery is unsupported on this device. Read issued warnings in this alert center.';}
   }
  }
  for(const key of Object.keys(seen))if(Date.parse(seen[key])<Date.now())delete seen[key];storage.write('wg-alert-seen',seen);
 }
 async function loadAlerts(){
  if(!locationChoice)return;const id=++alertId;const loc={...locationChoice};$('alert-status').textContent='Checking official NDMA warnings…';$('official-alert-list').replaceChildren();
  try{const d=await api('/api/alerts?'+new URLSearchParams(loc));if(id!==alertId)return;
   const alerts=activeAlerts(d);$('alert-status').textContent=`${loc.name} · ${d.status.toUpperCase()} · Checked ${new Date(d.checked_at).toLocaleString()} · ${d.note}`;
   $('official-alert-list').innerHTML=alerts.length?alerts.map(a=>`<article class="issued-alert"><div class="section-title"><strong>${escapeHtml(a.event)}</strong><span class="tag">${escapeHtml(a.severity)}</span></div><p>${escapeHtml(a.headline)}</p><p>${escapeHtml(a.description)}</p><p><strong>Issuer instruction:</strong> ${escapeHtml(a.instruction||'No instruction supplied.')}</p><p class="small">${escapeHtml(a.sender)} · ${escapeHtml(a.areas.join('; '))}</p><p class="small muted">Issued ${escapeHtml(a.sent)} · Expires ${escapeHtml(a.expires)} · ${escapeHtml(a.certainty)} · ${escapeHtml(a.message_type)}</p><a href="${escapeHtml(a.source_url)}" target="_blank" rel="noopener" class="source-link">Original CAP warning ↗</a></article>`).join(''):'<p class="muted">'+(d.status==='available'?'No unexpired alerts returned for this area. Continue to check official local advice.':'Alert coverage is incomplete or unavailable. Do not interpret this as an all-clear.')+'</p>';
   if(subscriptions.some(l=>locationKey(l)===locationKey(loc)))notifyAlerts(loc,d);
  }catch(e){if(id===alertId)$('alert-status').textContent='Warning status UNKNOWN: '+e.message;}
 }
 $('subscribe-alerts').onclick=()=>{if(!locationChoice)return;if(subscriptions.some(l=>locationKey(l)===locationKey(locationChoice)))return;if(subscriptions.length>=5){error('Up to five watched locations are supported. Remove one first.');return;}subscriptions.push({...locationChoice});storage.write('wg-subscriptions',subscriptions);drawSubscriptions();loadAlerts();};
 $('enable-notifications').onclick=async()=>{
  if(!('Notification' in window)){$('alert-status').textContent='Browser notifications are unsupported. The alert center remains available.';return;}
  try{const result=await Notification.requestPermission();$('alert-status').textContent=result==='granted'?'Notifications enabled. Watch a location and keep the app open.':'Notifications not permitted. Issued warnings still appear here.';if(result==='granted')pollSubscriptions();}catch{$('alert-status').textContent='Browser notifications are unavailable. Use the alert center.';}
 };
 async function pollSubscriptions(){if(polling)return;polling=true;try{for(const loc of [...subscriptions]){try{const d=await api('/api/alerts?'+new URLSearchParams(loc));if(subscriptions.some(l=>locationKey(l)===locationKey(loc)))notifyAlerts(loc,d);}catch{}}}finally{polling=false;}}
 $('alerts-refresh').onclick=loadAlerts;
 document.querySelector('[data-view="alerts"]').addEventListener('click',loadAlerts);
 setInterval(()=>{pollSubscriptions();if(!$('alerts').hidden)loadAlerts();},120000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){pollSubscriptions();if(!$('alerts').hidden)loadAlerts();}});
 drawSubscriptions();pollSubscriptions();
 setInterval(()=>{if(!document.hidden&&!chatBusy&&!refreshInFlight&&locationChoice)loadWeather();},600000);

 let climateId=0;
 $('climate-end').value=new Date().getFullYear()-1;['climate-start','climate-end'].forEach(id=>$(id).max=new Date().getFullYear()-1);
 function climateChart(annual){
  const points=annual.filter(a=>a.temperature_anomaly!==null);if(!points.length)return '<p>Complete baseline data is unavailable; anomalies cannot be calculated.</p>';
  const lo=Math.min(-.2,...points.map(p=>p.temperature_anomaly)),hi=Math.max(.2,...points.map(p=>p.temperature_anomaly));
  const first=annual[0].year,last=annual[annual.length-1].year;
  const x=y=>45+(y-first)*660/Math.max(last-first,1),y=v=>175-(v-lo)*145/(hi-lo);
  let path='',pen=false;annual.forEach(a=>{if(a.temperature_anomaly===null){pen=false;return;}path+=`${pen?'L':'M'}${x(a.year)},${y(a.temperature_anomaly)} `;pen=true;});
  return `<svg class="climate-chart" viewBox="0 0 740 210" role="img" aria-label="Annual temperature anomaly relative to 1991 to 2020, in degrees Celsius"><line x1="45" x2="710" y1="${y(0)}" y2="${y(0)}" stroke="#b6c9bd" stroke-dasharray="4 4"/><path d="${path}" fill="none" stroke="#187c65" stroke-width="2.5"/><text x="0" y="25">${hi.toFixed(1)}°C</text><text x="0" y="180">${lo.toFixed(1)}°C</text><text x="45" y="205">${first}</text><text x="675" y="205">${last}</text></svg>`;
 }
 $('climate-form').onsubmit=async event=>{
  event.preventDefault();if(!locationChoice)return;const id=++climateId;const q=params();q.set('start_year',$('climate-start').value);q.set('end_year',$('climate-end').value);$('climate-result').textContent='Loading ERA5 daily data and computing the 1991–2020 baseline…';$('climate-submit').disabled=true;
  try{const d=await api('/api/climate?'+q);if(id!==climateId)return;const base=d.baseline;
   $('climate-result').innerHTML=`<div class="summary"><div>Temperature trend<strong>${fmt(d.temperature_trend?.per_decade,' °C/decade')}</strong><small>R² ${fmt(d.temperature_trend?.r_squared)} · ${d.temperature_trend?.years||0} complete years</small></div><div>Precipitation trend<strong>${fmt(d.precipitation_trend?.per_decade,' mm/decade')}</strong><small>${d.precipitation_trend?.years||0} complete years</small></div></div><h3>Annual temperature anomaly · °C</h3>${climateChart(d.annual)}<p class="small muted">Baseline ${base.period}: ${base.temperature_years}/30 complete temperature years, ${base.rain_years}/30 complete precipitation years.</p><p class="muted small">${escapeHtml(d.method)}</p><div class="table-scroll"><table><thead><tr><th>Year</th><th>Mean °C</th><th>Δ °C</th><th>Rain mm</th><th>Δ rain mm</th><th>Valid days T / rain</th></tr></thead><tbody>${d.annual.map(a=>`<tr><td>${a.year}</td><td>${fmt(a.mean_temperature)}</td><td>${fmt(a.temperature_anomaly)}</td><td>${fmt(a.precipitation)}</td><td>${fmt(a.precipitation_anomaly)}</td><td>${a.temperature_days}/${a.expected_days} · ${a.rain_days}/${a.expected_days}</td></tr>`).join('')}</tbody></table></div><p class="small muted">${escapeHtml(d.source)} · Retrieved ${escapeHtml(d.retrieved_at)}</p>`;
  }catch(e){if(id===climateId)$('climate-result').textContent=e.message;}finally{$('climate-submit').disabled=false;}
 };
 window.addEventListener('weather-location-changed',()=>{comparisonId++;climateId++;alertId++;$('model-comparison').replaceChildren();$('climate-result').replaceChildren();$('official-alert-list').replaceChildren();$('alert-status').textContent='Location changed. Check warnings for the new location.';if(!$('alerts').hidden)loadAlerts();stopVoice();latestAnswer='';});
})();

// Presentation preference only: preserve the selected city, model and conversation.
(() => {
 const copy={
  en:['Simple overview','Advanced info','Just the essentials for your day.','Explore models, maps, charts and historical data.'],
  hi:['सरल अवलोकन','विस्तृत जानकारी','आपके दिन के लिए ज़रूरी जानकारी।','मॉडल, मानचित्र, चार्ट और ऐतिहासिक डेटा देखें।'],
  pa:['ਸੌਖਾ ਸੰਖੇਪ','ਵਿਸਤ੍ਰਿਤ ਜਾਣਕਾਰੀ','ਤੁਹਾਡੇ ਦਿਨ ਲਈ ਜ਼ਰੂਰੀ ਜਾਣਕਾਰੀ।','ਮਾਡਲ, ਨਕਸ਼ੇ, ਚਾਰਟ ਅਤੇ ਪੁਰਾਣੇ ਅੰਕੜੇ ਵੇਖੋ।'],
  bn:['সহজ বিবরণ','বিস্তারিত তথ্য','আপনার দিনের প্রয়োজনীয় তথ্য।','মডেল, মানচিত্র, চার্ট ও ঐতিহাসিক তথ্য দেখুন।'],
  mr:['सोपा आढावा','सविस्तर माहिती','तुमच्या दिवसासाठी आवश्यक माहिती.','मॉडेल, नकाशे, आलेख आणि ऐतिहासिक माहिती पहा.'],
  gu:['સરળ ઝાંખી','વિગતવાર માહિતી','તમારા દિવસ માટે જરૂરી માહિતી.','મોડેલ, નકશા, ચાર્ટ અને ઐતિહાસિક માહિતી જુઓ.'],
  ta:['எளிய கண்ணோட்டம்','விரிவான தகவல்','உங்கள் நாளுக்கான முக்கிய தகவல்கள்.','மாதிரிகள், வரைபடங்கள் மற்றும் வரலாற்றுத் தரவைக் காணுங்கள்.'],
  te:['సులభ అవలోకనం','వివరమైన సమాచారం','మీ రోజుకు అవసరమైన సమాచారం.','నమూనాలు, పటాలు, చార్టులు మరియు చారిత్రక సమాచారం చూడండి.'],
  kn:['ಸರಳ ಅವಲೋಕನ','ವಿವರವಾದ ಮಾಹಿತಿ','ನಿಮ್ಮ ದಿನಕ್ಕೆ ಅಗತ್ಯವಾದ ಮಾಹಿತಿ.','ಮಾದರಿಗಳು, ನಕ್ಷೆಗಳು ಮತ್ತು ಐತಿಹಾಸಿಕ ಮಾಹಿತಿ ನೋಡಿ.'],
  ml:['ലളിതമായ അവലോകനം','വിശദമായ വിവരങ്ങൾ','നിങ്ങളുടെ ദിവസത്തിന് ആവശ്യമായ വിവരങ്ങൾ.','മാതൃകകളും ഭൂപടങ്ങളും ചരിത്ര വിവരങ്ങളും കാണുക.']
 };
 // Location access belongs in both modes, next to location search.
 document.querySelector('.location-bar').append($('locate-me'));
 let mode='simple';
 try{if(localStorage.getItem('wg-view-mode')==='advanced')mode='advanced';}catch{}
 function renderMode(){
  if(document.body.classList.contains("app-experience")){document.body.dataset.uiMode="advanced";return;}
  document.body.dataset.uiMode=mode;
  const t=copy[$('language').value]||copy.en;
  $('simple-mode').textContent=t[0];$('advanced-mode').textContent=t[1];
  $('simple-mode').setAttribute('aria-pressed',String(mode==='simple'));
  $('advanced-mode').setAttribute('aria-pressed',String(mode==='advanced'));
  $('view-mode-description').textContent=t[mode==='simple'?2:3];
   if(mode==='simple'){
    if(!$('history').hidden||!$('climate').hidden)selectView(document.querySelector('[data-view="overview"]'));
    if($('weather-map-dialog').open)$('close-weather-map').click();
  }
 }
  function setMode(value){uiMotion.changeLayout(()=>{mode=value;try{localStorage.setItem('wg-view-mode',mode);}catch{}renderMode();});}
 $('simple-mode').onclick=()=>setMode('simple');$('advanced-mode').onclick=()=>setMode('advanced');
 $('language').addEventListener('change',renderMode);
 renderMode();
})();

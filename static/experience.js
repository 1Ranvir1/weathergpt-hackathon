/* Native-browser app shell. Existing API and reporting handlers remain authoritative. */
(() => {
 const svg = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+({search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',menu:'<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',send:'<path d="M12 20V4m-7 7 7-7 7 7"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',location:'<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>'}[name]||'')+'</svg>';
 const el=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e;};
 const button=(name,label,action)=>{const b=el('button','icon-button',svg(name));b.type='button';b.setAttribute('aria-label',label);b.title=label;b.onclick=action;return b;};
 document.body.classList.add('app-experience');document.body.dataset.uiMode='advanced';
 const main=document.querySelector('main'),content=document.querySelector('.content'),oldHeader=main.querySelector('header');
 const sky=el('canvas','live-sky');sky.setAttribute('aria-hidden','true');document.body.prepend(sky);
 const fog=el('div','swipe-mist');fog.setAttribute('aria-hidden','true');document.body.append(fog);
 const header=el('div','app-header');header.innerHTML='<a class="app-brand" href="/">Weather<span>GPT</span></a><div class="header-actions"></div>';
 const searchWrap=el('div','search-reveal');searchWrap.id='search-reveal';searchWrap.inert=true;
 const locbar=document.querySelector('.location-bar');searchWrap.append(locbar,$('locations'));main.prepend(searchWrap);
 const locationLabel=el('div','app-location');locationLabel.append($('location-name'));main.prepend(header,searchWrap,locationLabel);
 const searchButton=button('search','Search a location',()=>toggleSearch(!searchOpen));searchButton.setAttribute('aria-controls','search-reveal');
 const menuButton=button('menu','Open sections and settings',()=>openPanel('menu'));header.lastChild.append(searchButton,menuButton);
 const pages=el('div','app-pages');pages.tabIndex=0;pages.setAttribute('aria-label','Weather pages. Swipe horizontally, or use left and right arrow keys.');
 const chat=el('section','app-screen chat-screen');chat.setAttribute('aria-label','Weather chat');
 const week=el('section','app-screen week-screen');week.setAttribute('aria-label','Seven day forecast');
 const mapPage=el('section','app-screen windy-screen');mapPage.setAttribute('aria-label','Regional weather map');pages.append(chat,week,mapPage);main.append(pages);
 const chatPanel=document.querySelector('.chat-panel'),hero=document.querySelector('.current-card');
 hero.classList.add('sky-hero');chat.append(hero);hero.querySelector('.card-top').firstElementChild.textContent='THE SKY, RIGHT NOW';$('data-status').hidden=true;hero.querySelector('.sun-art').remove();
 const skyTap=el('button','sky-touch');skyTap.setAttribute('aria-label','Sun and moon timeline');skyTap.onclick=()=>showCelestial();hero.prepend(skyTap);
 const clock=el('div','local-clock');hero.querySelector('.temperature').after(clock);
 const greeting=el('div','chat-greeting','<h1>Your sky. Just ask.</h1><p>A little clarity for whatever’s ahead.</p>');chat.append(greeting,chatPanel);
 const intro=el('div','week-intro','<div class="eyebrow">A LITTLE FURTHER AHEAD</div><h1>Your week ahead.</h1><p>Tap a day to explore its full forecast.</p>');week.append(intro,$('overview'));
 // Keep old selector targets in the DOM so translations and existing controls keep working.
 const compatibility=el('div','legacy-layout');compatibility.hidden=true;compatibility.append(oldHeader,document.querySelector('.heading'),document.querySelector('.view-mode-bar'));main.append(compatibility);
 const dialog=el('dialog','glass-dialog');dialog.innerHTML='<div class="sheet-heading"><h2 id="sheet-title"></h2></div><div class="sheet-body"></div>';dialog.setAttribute('aria-labelledby','sheet-title');document.body.append(dialog);
 const close=button('close','Close panel',()=>dialog.close());dialog.firstChild.append(close);
 const drawer=document.querySelector('.sidebar');drawer.classList.add('drawer-content');drawer.querySelector('.brand').remove();drawer.querySelector('.sidebar-bottom').remove();drawer.querySelector('.workspace-label').textContent='YOUR WEATHER';
 const home=el('button','nav','Chat');home.onclick=()=>{dialog.close();go(0);};drawer.querySelector('nav').prepend(home);
 const settings=el('div','settings-content');settings.innerHTML='<h3>Make it yours</h3>';
 for(const [id,label] of [['language','Voice & answer language'],['forecast-model','Forecast model'],['advice-profile','Advice profile']]){const row=el('label','setting-row',label);row.append($(id));settings.append(row);}
 $('clear-chat').textContent='New conversation';settings.append($('compare-models'),$('model-comparison'),$('refresh'),$('export'),$('clear-chat'),$('ai-status'));drawer.append(settings);
 const panels={menu:drawer,history:$('history'),alerts:$('alerts'),climate:$('climate')};const stash=el('div','panel-stash');stash.hidden=true;Object.values(panels).forEach(p=>stash.append(p));document.body.append(stash);
 const about=el('button','nav','About & privacy');drawer.append(about);about.onclick=()=>showDetail('Your weather, with context','<p>WeatherGPT uses your selected place and recent conversation to answer questions. GPT responses depend on server availability. API keys stay on the server.</p><p>Voice starts only when you tap the microphone. Your browser’s speech service processes audio; the final transcript is sent as a question when you stop speaking. You can always type.</p><p>Location permission is optional. Saved place and language preferences remain in this browser. Alerts are checked while the site is open; they are not emergency push notifications.</p><p>Forecasts: MET Norway (CC BY 4.0). Maps: MET Norway (CC BY 4.0) / Natural Earth. Astronomy: SunCalc (BSD-2-Clause). Sky animations are decorative, not safety advice.</p><p><a href="/privacy">Privacy Policy and data reset</a> · <a href="/terms">Terms of Service</a></p>');
 const sheetBody=dialog.lastChild;let currentPanel=null,opener=null;window.addEventListener('weather-error',e=>{let p=dialog.querySelector('.sheet-error');if(!p){p=el('p','sheet-error');p.setAttribute('role','alert');dialog.append(p);}p.textContent=e.detail;p.hidden=!e.detail;});
 function openPanel(name){dialog.classList.toggle('menu-sheet',name==='menu');dialog.querySelector('.sheet-error')?.remove();if(currentPanel){currentPanel.hidden=true;stash.append(currentPanel);}sheetBody.replaceChildren();currentPanel=panels[name]||null;if(currentPanel){currentPanel.hidden=false;sheetBody.append(currentPanel);} $('sheet-title').textContent={menu:'Your weather',history:'Historical analysis',alerts:'Official alerts',climate:'Climate trends'}[name]||name;if(!dialog.open){opener=document.activeElement;dialog.showModal();}document.body.classList.add('sheet-open');close.focus();}
 function showDetail(title,html){openPanel(title);sheetBody.innerHTML=html;}
 dialog.addEventListener('close',()=>{document.body.classList.remove('sheet-open');if(currentPanel){currentPanel.hidden=true;stash.append(currentPanel);currentPanel=null;}opener?.focus();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{if(b.dataset.view==='overview'){dialog.close();go(1);}else openPanel(b.dataset.view);};
 $('map-nav').onclick=()=>{dialog.close();go(2);};
 // Use the regional map controls as page three, not as a popup.
 const map=$('weather-map-dialog');mapPage.append(map);map.classList.add('inline-windy');map.show();$('map-fullscreen').hidden=false;$('close-weather-map').onclick=()=>go(1);$('map-nav').removeAttribute('aria-haspopup');$('map-nav').removeAttribute('aria-controls');
 let page=0,searchOpen=false;
 function go(index){page=Math.max(0,Math.min(2,index));document.querySelector('.composer-rail').hidden=page!==0;pages.scrollTo({left:page*pages.clientWidth,behavior:uiMotion.reduced?'instant':'smooth'});}
 pages.addEventListener('keydown',e=>{if(e.target!==pages)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(page+(e.key==='ArrowRight'?1:-1));}});
 let settle;pages.addEventListener('scroll',()=>{const p=pages.scrollLeft/pages.clientWidth;fog.style.opacity=uiMotion.reduced?'0':String(Math.sin(Math.PI*(p%1))*.65);clearTimeout(settle);settle=setTimeout(()=>{const next=Math.round(p);page=next;document.querySelector('.composer-rail').hidden=page!==0;fog.style.opacity='0';},120);},{passive:true});
 function toggleSearch(show){searchOpen=show;searchWrap.classList.toggle('expanded',show);searchWrap.inert=!show;searchButton.hidden=show;searchButton.setAttribute('aria-expanded',String(show));if(show)$('city').focus({preventScroll:true});}
 locbar.append(button('close','Hide location search',()=>toggleSearch(false)));
 $('search-form').querySelector('button').innerHTML=svg('search');$('search-form').querySelector('button').setAttribute('aria-label','Find location');$('locate-me').innerHTML=svg('location');$('locate-me').setAttribute('aria-label','Use current location');
 $('send').innerHTML=svg('send');$('voice-start').innerHTML=svg('mic');$('voice-start').setAttribute('aria-label','Speak a weather question');$('chat-form').append($('voice-start'));$('question').rows=1;
 $('voice-status').textContent='Tap the mic, speak, then pause to send.';const transcript=$('question');transcript.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('chat-form').requestSubmit();}});
 let touch;chat.addEventListener('touchstart',e=>{touch={x:e.touches[0].clientX,y:e.touches[0].clientY,top:chat.scrollTop};},{passive:true});chat.addEventListener('touchend',e=>{if(!touch)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;if(touch.top<5&&dy>80&&Math.abs(dx)<40)toggleSearch(true);else if(dy<-50&&searchOpen)toggleSearch(false);},{passive:true});
 header.addEventListener('touchstart',e=>{touch={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});header.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-(touch?.x||0);if(Math.abs(dx)>70)go(page+(dx<0?1:-1));},{passive:true});
 const hint=el('div','swipe-hint','Swipe to explore <span>Chat · Forecast · Map</span>');main.append(hint);const composer=el('div','composer-rail');composer.append($('voice-status'),$('chat-form'),document.querySelector('.chat-foot'));main.insertBefore(composer,hint);window.addEventListener('weather-message',()=>requestAnimationFrame(()=>{
   const intro=$('messages').childElementCount<=1;
   chat.scrollTo({top:intro?0:chat.scrollHeight,behavior:intro||uiMotion.reduced?'instant':'smooth'});
 }));
 $('error').classList.add('floating-error');main.append($('error'));content.hidden=true;
 $('language').addEventListener('change',()=>{document.body.dataset.uiMode='advanced';$('search-form').querySelector('button').innerHTML=svg('search');$('voice-start').innerHTML=svg('mic');});
 const safeStore={get(){try{return JSON.parse(localStorage.getItem('wg-place'));}catch{return null;}},set(l){try{localStorage.setItem('wg-place',JSON.stringify(l));}catch{}}};
 window.addEventListener('weather-location-changed',()=>{if(!window.EmberStart?.automatic)safeStore.set(locationChoice);toggleSearch(false);syncSky();});
 window.addEventListener('weather-data-changed',()=>{renderDays();syncSky();});
 function renderDays(){if(!forecast)return;const target=$('forecast');target.replaceChildren();for(const day of forecast.daily.slice(0,7)){const b=el('button','forecast-day');b.innerHTML='<div><strong>'+escapeHtml(new Date(day.time+'T12:00:00').toLocaleDateString('en',{weekday:'long',day:'numeric',month:'short'}))+'</strong><small>'+escapeHtml(conditions[day.weather_code]||'Conditions unavailable')+'</small></div><span class="weather-glyph">'+icon(day.weather_code)+'</span><div class="day-values"><strong>'+fmt(day.temperature_2m_max,'°')+' <span>'+fmt(day.temperature_2m_min,'°')+'</span></strong><small>Rain '+fmt(day.precipitation_probability_max,'%')+'</small></div><span>↗</span>';b.onclick=()=>{const rows=forecast.hourly.filter(h=>h.time.startsWith(day.time));showDetail(new Date(day.time+'T12:00:00').toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long'}),'<p>'+escapeHtml(conditions[day.weather_code]||'Forecast')+'</p><div class="day-detail-grid"><div>High / low<strong>'+fmt(day.temperature_2m_max,'°')+' / '+fmt(day.temperature_2m_min,'°')+'</strong></div><div>Rain chance<strong>'+fmt(day.precipitation_probability_max,'%')+'</strong></div><div>Precipitation<strong>'+fmt(day.precipitation_sum,' mm')+'</strong></div><div>Peak gusts<strong>'+fmt(day.wind_gusts_10m_max,' km/h')+'</strong></div><div>UV index<strong>'+fmt(day.uv_index_max)+'</strong></div></div><h3>Throughout the day</h3><p class="muted">Times: '+escapeHtml(forecast.timezone)+' · Missing values remain unavailable.</p><div class="hour-list">'+rows.map(h=>'<div><span>'+escapeHtml(h.time.slice(11,16))+'</span><strong>'+fmt(h.temperature_2m,'°C')+'</strong><span>Rain '+fmt(h.precipitation_probability,'%')+'</span></div>').join('')+'</div><p class="muted">'+escapeHtml(forecast.source_note||forecast.source||'')+'</p>');};target.append(b);}}
 let celestial=null,zone='Asia/Kolkata';
 function time(ms,opts={hour:'numeric',minute:'2-digit'}){return ms==null?'—':new Intl.DateTimeFormat('en',{timeZone:zone,...opts}).format(new Date(ms));}
 function syncSky(){if(!locationChoice)return;zone=locationChoice.timezone||forecast?.timezone||'Asia/Kolkata';try{new Intl.DateTimeFormat('en',{timeZone:zone});}catch{zone='Asia/Kolkata';}const now=Date.now();const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now));const v=Object.fromEntries(parts.map(p=>[p.type,p.value]));const wall=Date.UTC(+v.year,+v.month-1,+v.day,+v.hour,+v.minute,+v.second);const offset=wall-Math.floor(now/1000)*1000;function midnight(target){let guess=target-offset;for(let i=0;i<3;i++){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(guess)).map(p=>[p.type,p.value]));const local=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);guess+=target-local;}return guess;}const date=Date.UTC(+v.year,+v.month-1,+v.day),start=midnight(date),end=midnight(date+86400000);celestial=JSON.parse(weatherAstronomy(now,start,end,locationChoice.latitude,locationChoice.longitude));const a=celestial.sunAltitude;document.body.dataset.sky=a<-8?'night':a<8?(celestial.rising?'sunrise':'sunset'):'day';clock.textContent=time(now,{hour:'numeric',minute:'2-digit',second:'2-digit'});}
 function showCelestial(){if(!celestial)return;const s=celestial;const events=JSON.parse(weatherPhases(Date.now()));let html='<div class="day-detail-grid"><div>Sunrise<strong>'+time(s.sun.rise)+'</strong></div><div>Sunset<strong>'+time(s.sun.set)+'</strong></div><div>Moonrise<strong>'+time(s.moon.rise)+'</strong></div><div>Moonset<strong>'+time(s.moon.set)+'</strong></div></div>';if(s.sunAltitude< -4){const names=['New moon','Waxing crescent','First quarter','Waxing gibbous','Full moon','Waning gibbous','Last quarter','Waning crescent'];html='<div class="moon-dial"><div class="dial-center">'+Math.round(s.fraction*100)+'%<small>illuminated</small></div>'+events.map((e,i)=>'<div class="phase"><span>'+['●','◔','◐','◕','○','◕','◑','◔'][i]+'</span><small>'+time(e.time,{day:'numeric',month:'short'})+'</small></div>').join('')+'</div>'+html+'<div class="hour-list">'+events.sort((a,b)=>a.time-b.time).map(e=>'<div><span>'+names[e.phase*8]+'</span><strong>'+time(e.time,{day:'numeric',month:'short'})+'</strong></div>').join('')+'</div>';}showDetail(s.sunAltitude< -4?'A little closer to the moon':'Sun & moon',html+'<p class="muted">Approximate local times. A dash means no event on this date. Terrain can change observed rise and set times.</p>');}
 setInterval(()=>{if(!document.hidden){clock.textContent=time(Date.now(),{hour:'numeric',minute:'2-digit',second:'2-digit'});}},1000);setInterval(()=>{if(!document.hidden)syncSky();},60000);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)$('voice-stop').click();else syncSky();});
 // Resolve the area before the first request, including a fix that arrived during startup.
 const valid=l=>l && typeof l.name==='string' && Number.isFinite(l.latitude) && Math.abs(l.latitude)<=90 && Number.isFinite(l.longitude) && Math.abs(l.longitude)<=180;
 function applyArea(start,force=false){
   const prior=window.EmberStart?.place;
   window.EmberStart=start;
   if(!valid(start?.place))return;
   if(!force && locationChoice && (!prior || areaKey(locationChoice)!==areaKey(prior)))return;
   const loc=start.place;
   if(locationChoice && areaKey(locationChoice)===areaKey(loc)){
     if(locationChoice.name!==loc.name){
       locationChoice.name=loc.name;$('location-name').textContent=loc.name;
       $('current-place').textContent=loc.name;$('chat-location').textContent=loc.name;
     }
     if(!forecast)displaySaved(loc);
     return;
   }
   choose(loc);
 }
 if(window.EmberStart){
   window.applyEmberArea=applyArea;
   $('locate-me').onclick=()=>{
     if(window.EmberStart.automatic && valid(window.EmberStart.place))applyArea(window.EmberStart,true);
     else error('Enable Automatic location in Customize Home → Sky, or search a city.');
   };
 }
 const stored=safeStore.get();
 if(valid(window.EmberStart?.place))applyArea(window.EmberStart,true);
 else if(!window.EmberStart?.automatic && valid(stored))choose(stored);
 else {
   $('location-name').textContent=window.EmberStart?.automatic?'Finding your area…':'Choose your area';
   $('condition').textContent=window.EmberStart?.automatic?'Waiting for device location':'Search a city to get started';
   $('feels').textContent='Use the search icon to choose a city.';
   $('send').disabled=true;
   if(!window.EmberStart?.automatic)toggleSearch(true);
 }
 syncSky();renderDays();pages.scrollLeft=0;searchButton.focus({preventScroll:true});
 const ctx=sky.getContext('2d');let width=0,height=0,last=0,elapsed=0;const seed=i=>{const x=Math.sin((i+1)*127.1)*43758.5453;return x-Math.floor(x);};
 function glow(x,y,r,color){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);}
 function paint(ts){requestAnimationFrame(paint);if(document.hidden||document.body.classList.contains('ember-sky')||ts-last<33)return;const delta=Math.min(.1,(ts-last)/1000);last=ts;if(!uiMotion.reduced)elapsed+=delta;const t=uiMotion.reduced?0:elapsed;if(width!==innerWidth||height!==innerHeight){width=innerWidth;height=innerHeight;const d=Math.min(devicePixelRatio,2);sky.width=width*d;sky.height=height*d;ctx.setTransform(d,0,0,d,0,0);}ctx.clearRect(0,0,width,height);const night=(celestial?.sunAltitude??20)<-4,c=forecast?.current?.weather_code??-1,wind=forecast?.current?.wind_speed_10m??0,cloud=c<=0?0:c===1?.2:c===2?.5:.85;
 if(night){for(let i=0;i<70;i++){ctx.fillStyle='rgba(240,248,255,'+((.25+.3*Math.sin(t*.7+i))*(1-cloud*.6))+')';ctx.beginPath();ctx.arc(seed(i)*width,seed(i+70)*height*.8,.6+seed(i+140),0,Math.PI*2);ctx.fill();}}
 const top=145,bottom=Math.min(height*.45,top+150);
 if(celestial){const lunar=night,alt=lunar?celestial.moonAltitude:celestial.sunAltitude,az=lunar?celestial.moonAzimuth:celestial.sunAzimuth;if(alt>-.83){const skyWidth=Math.min(680,width-40),x=(width-skyWidth)/2+skyWidth*(.12+.76*(1-Math.sin(az*Math.PI/180))/2),y=bottom-35-Math.max(0,Math.min(1,alt/75))*(bottom-top-70),r=night?27:33;glow(x,y,r*4,night?'rgba(170,207,255,.18)':'rgba(255,208,127,.35)');ctx.fillStyle=night?'rgba(180,210,245,.12)':'#fff0b2';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();if(night){const dir=celestial.phase<.5?1:-1;ctx.fillStyle='#edf4ff';ctx.beginPath();for(let i=0;i<=50;i++){const yy=-r+2*r*i/50,xx=Math.sqrt(Math.max(0,r*r-yy*yy));if(i===0)ctx.moveTo(x+dir*xx,y+yy);else ctx.lineTo(x+dir*xx,y+yy);}for(let i=50;i>=0;i--){const yy=-r+2*r*i/50;ctx.lineTo(x+dir*(1-2*celestial.fraction)*Math.sqrt(Math.max(0,r*r-yy*yy)),y+yy);}ctx.closePath();ctx.fill();}else glow(x,y,r*1.5,'rgba(255,235,190,'+(.12+.08*Math.sin(t))+')');}}
 if(cloud){for(let i=0;i<7;i++){const x=(seed(i)*width+t*(4+i))%(width+300)-150,y=height*(.2+seed(i+20)*.14);ctx.save();ctx.translate(x,y);ctx.scale(2.5,.55);glow(0,0,85,'rgba(235,243,250,'+cloud*(night?.17:.4)+')');ctx.restore();}}
 const rain=(c>=51&&c<=67)||(c>=80&&c<=82)||c>=95;if(rain){for(let i=0;i<65;i++){const q=(t/(1.3+seed(i+7)*2.2)+seed(i))%1;ctx.fillStyle='rgba(218,237,255,'+Math.min(q*8,(1-q)*4,.6)+')';ctx.beginPath();ctx.ellipse(seed(i+20)*width+q*8,q*height,.7+seed(i+40),2+seed(i+50)*2,-.2,0,Math.PI*2);ctx.fill();}}
 if(night&&t>10&&cloud<.85){const age=t%10,cycle=Math.floor(t/10);for(let i=0;i<1+cycle%2;i++){const a=age-i*.65;if(a<0||a>1.4)continue;const q=a/1.4,x=width*(.2+seed(cycle+i)*.45+q*.22),y=height*(.08+seed(cycle+9)*.1+q*.16);const g=ctx.createLinearGradient(x-70,y-35,x,y);g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(255,255,255,'+Math.sin(q*Math.PI)+')');ctx.strokeStyle=g;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x-70,y-35);ctx.lineTo(x,y);ctx.stroke();}}
 if(!night&&c>=0&&c<=1&&t>20&&(t-20)%50<10){const q=((t-20)%50)/10,x=width*(-.05+q*1.1),y=height*(.65-q*.4);const g=ctx.createLinearGradient(x-90,y+33,x,y);g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(255,255,255,.65)');ctx.strokeStyle=g;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-90,y+33);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.moveTo(x+5,y-2);ctx.lineTo(x-6,y-2);ctx.lineTo(x-1,y+1);ctx.lineTo(x-2,y+6);ctx.lineTo(x+1,y);ctx.closePath();ctx.fill();}
 if(!night&&!rain&&c<=3&&wind>=8&&wind<=24){for(let i=0;i<2;i++){const x=width*(.2+i*.58)+Math.sin(t*.6+i)*9,y=height*(.24+i*.05)+Math.sin(t*.8)*7;ctx.fillStyle=i?'rgba(255,255,255,.7)':'rgba(240,142,81,.7)';ctx.beginPath();ctx.moveTo(x,y-10);ctx.lineTo(x+7,y);ctx.lineTo(x,y+12);ctx.lineTo(x-7,y);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(255,255,255,.5)';ctx.beginPath();ctx.moveTo(x,y+12);for(let j=1;j<20;j++)ctx.lineTo(x+Math.sin(t+j*.4)*j*.25,y+12+j*2);ctx.stroke();}}
 if(wind>=30){ctx.strokeStyle='rgba(235,245,255,.24)';for(let i=0;i<5;i++){const x=((t*70+i*190)%(width+150))-150,y=height*(.2+i*.07);ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+30,y-12,x+60,y+10,x+120,y);ctx.stroke();}}
 }
 requestAnimationFrame(paint);
})();

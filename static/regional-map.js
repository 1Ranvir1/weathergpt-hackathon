/* Dawn Shelf regional forecast renderer. Data supplied by MET Norway, geography by Natural Earth. */
(() => {
  const levels = [.25,.5,1,2,4,8,16];
  const layers = {
    temp: {name:'Temperature',unit:'°C',stops:[[-30,'#7552b2'],[-15,'#4973c6'],[0,'#45bcd2'],[10,'#4bceaa'],[20,'#d0d75a'],[30,'#f5a54f'],[40,'#e65d61'],[50,'#842b72']]},
    rain: {name:'Rain',unit:'mm/h',stops:[[0,'#33465b'],[.2,'#3c91bf'],[1,'#5abcca'],[3,'#7ed8b4'],[6,'#f2cf61'],[12,'#ec8959'],[25,'#d7558e']]},
    wind: {name:'Wind speed',unit:'km/h',stops:[[0,'#29445b'],[10,'#399caa'],[25,'#54c2a1'],[45,'#ccd774'],[65,'#e49b63'],[95,'#d96981'],[140,'#955bd0']]},
    clouds: {name:'Cloud cover',unit:'%',stops:[[0,'#10334b'],[25,'#486580'],[50,'#7992a7'],[75,'#b3c5d2'],[100,'#e4e7e8']]},
    rh: {name:'Humidity',unit:'%',stops:[[0,'#b87054'],[25,'#d0ae69'],[50,'#9cca91'],[75,'#5ca8c4'],[100,'#5469b3']]},
    pressure: {name:'Pressure',unit:'hPa',stops:[[960,'#9e5ebb'],[985,'#557dbd'],[1000,'#4bb8c8'],[1013,'#6fceab'],[1025,'#d3d77e'],[1045,'#e7935e']]}
  };
  const fields = ['temp','rain','wind','clouds','rh','pressure','u','v'];
  const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
  const wrap = x => ((x+180)%360+360)%360-180;
  const rgb = hex => [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  function palette(stops,value) {
    let a=stops[0],b=stops.at(-1);
    for(let i=1;i<stops.length;i++) if(value<=stops[i][0]){a=stops[i-1];b=stops[i];break}
    const percent=clamp((value-a[0])/(b[0]-a[0]),0,1);
    return rgb(a[1]).map((start,i)=>Math.round(start+(rgb(b[1])[i]-start)*percent));
  }
  function create(tag,className,text) {
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(text)node.textContent=text;
    return node;
  }
  function button(text,label,action,className='rm-button') {
    const node=create('button',className,text); node.type='button';node.setAttribute('aria-label',label);
    node.onclick=action;return node;
  }
  const localData = async path => {
    const response=await fetch(path,{cache:'force-cache'});
    if(!response.ok)throw Error('Map geometry unavailable.');
    return response.json();
  };
  let geographyPromise;
  function geography(){return geographyPromise ||= Promise.all([localData('/world-land.json'),localData('/world-cities.json'),localData('/world-boundaries.json')]);}

  class RegionalMap {
    constructor(root, status) {
      this.root=root;this.status=status;this.center={lat:19.076,lon:72.8777};this.level=4;this.layer='temp';
      this.time=0;this.active=false;this.data=null;this.frame=null;this.land=[];this.cities=[];this.boundaries=[];this.pointer=new Map();
      this.base=create('canvas','rm-canvas');this.flow=create('canvas','rm-flow');

      this.base.setAttribute('aria-label','Regional forecast map');
      this.flow.tabIndex=0;this.flow.setAttribute('aria-label','Pan map using arrow keys. Plus and minus to zoom.');
      this.flow.setAttribute('role','application');
      this.ctx=this.base.getContext('2d');this.trails=this.flow.getContext('2d');
      this.heading=create('div','rm-layer');this.heading.append(create('strong','',layers.temp.name),create('small','','MET Norway forecast'));
      this.zoom=create('div','rm-zoom');this.zoom.append(button('+','Zoom in',()=>this.changeZoom(-1)),button('−','Zoom out',()=>this.changeZoom(1)));
      this.point=create('div','rm-point');this.point.hidden=true;
      this.pointText=create('strong','','');this.pointDetail=create('small','','');
      this.point.append(this.pointText,this.pointDetail,button('×','Close point forecast',()=>{this.point.hidden=true;this.picked=null;},'rm-point-close'));
      this.loading=create('div','rm-loading','Loading regional forecast…');this.loading.hidden=true;
      this.controls=create('div','rm-bottom');
      this.timeline=create('div','rm-timeline');
      this.play=button('▶','Play forecast timeline',()=>this.togglePlayback());
      this.when=create('div','rm-time','Forecast time');
      this.range=create('input','rm-range');this.range.type='range';this.range.min='0';this.range.max='16';this.range.step='1';this.range.value='0';this.range.setAttribute('aria-label','Forecast time');
      this.range.oninput=()=>{this.time=Number(this.range.value);this.timeChanged();};
      const dates=create('div','rm-dates');dates.append(create('span','','Now'),create('span','','+24h'),create('span','','+48h'));
      const track=create('div','rm-track');track.append(this.when,this.range,dates);this.timeline.append(this.play,track);
      this.legend=create('div','rm-legend');
      this.labels=create('div','rm-legend-labels');
      this.credit=create('div','rm-credit');
      const licence=create('a','','MET Norway · CC BY 4.0');licence.href='https://creativecommons.org/licenses/by/4.0/';licence.target='_blank';licence.rel='noopener';
      this.credit.append(licence,document.createTextNode(' · Natural Earth · Interpolated forecasts'));
      this.controls.append(this.timeline,this.legend,this.labels,this.credit);
      root.replaceChildren(this.base,this.flow,this.heading,this.zoom,this.point,this.loading,this.controls);
      this.paintLegend();
      this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(root);
      this.listen();
    }
    get step(){ return levels[this.level]; }
    get scale(){return Math.max(this.w||1,this.h||1)/(this.step*1.35);}
    get bounds(){return {left:this.center.lon-this.w/2/this.scale,right:this.center.lon+this.w/2/this.scale,
      bottom:this.center.lat-this.h/2/this.scale,top:this.center.lat+this.h/2/this.scale};}
    async activate(location) {
      if(!WeatherMembership.premium())return;
      this.active=true;
      if(location && !this.initialized){this.setCenter(location.latitude,location.longitude);this.initialized=true;}
      try { if(!this.land.length)[this.land,this.cities,this.boundaries]=await geography(); }catch(e){this.status(e.message);}
      this.resize();this.request();this.animate();
    }
    deactivate() {
      this.active=false;this.stopPlayback();cancelAnimationFrame(this.frame);this.frame=null;cancelAnimationFrame(this.drawFrame);this.drawFrame=null;
      this.controller?.abort();this.controller=null;this.pendingKey=null;this.loading.hidden=true;
    }
    clear(){this.deactivate();this.data=null;this.lastKey='';this.picked=null;this.point.hidden=true;this.draw();}
    recenter(location){if(!location)return;this.setCenter(location.latitude,location.longitude);this.level=4;this.picked=null;this.point.hidden=true;this.draw();if(this.active)this.request();}
    setCenter(lat,lon){this.center={lat:clamp(lat,-83,83),lon:wrap(lon)};}
    changeZoom(delta){const next=clamp(this.level+delta,0,levels.length-1);if(next===this.level)return;
      this.level=next;this.draw();this.request();}
    setLayer(name){
      if(!layers[name])return;
      this.layer=name;this.heading.firstChild.textContent=layers[name].name;
      this.paintLegend();this.draw();this.updatePoint();
    }
    paintLegend(){
      const stops=layers[this.layer].stops;
      this.legend.style.background='linear-gradient(90deg,'+stops.map(r=>r[1]).join(',')+')';
      this.labels.replaceChildren(...stops.map(r=>create('span','',String(r[0]))));
      this.labels.setAttribute('aria-label',layers[this.layer].unit);
      this.heading.firstChild.textContent=layers[this.layer].name+' · '+layers[this.layer].unit;
    }
    resize(){
      const w=Math.round(this.root.clientWidth),h=Math.round(this.root.clientHeight);
      if(!w||!h)return;
      const ratio=Math.min(1.5,devicePixelRatio||1);
      if(w===this.w&&h===this.h&&ratio===this.ratio)return;
      this.w=w;this.h=h;this.ratio=ratio;
      for(const canvas of [this.base,this.flow]){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}
      for(const ctx of [this.ctx,this.trails])ctx.setTransform(ratio,0,0,ratio,0,0);
      this.draw();this.animate();
    }
    async request(force=false){
      if(!this.active||!WeatherMembership.premium())return;
      const lat=clamp(Math.round(this.center.lat/(this.step/2))*this.step/2,-84+this.step,84-this.step);
      const lon=wrap(Math.round(this.center.lon/(this.step/2))*this.step/2);
      const key=[lat,lon,this.step].join(',');
      if(!force&&(this.pendingKey===key||(this.lastKey===key&&Date.now()-this.fetchedAt<600000)))return;
      this.controller?.abort();
      const controller=new AbortController();this.controller=controller;this.pendingKey=key;
      this.loading.hidden=false;this.status('Loading regional forecast from MET Norway…');
      try {
        const q=new URLSearchParams({latitude:String(lat),longitude:String(lon),step:String(this.step)});
        const response=await fetch('/api/map?'+q,{signal:controller.signal});
        const payload=await response.json();
        if(!response.ok)throw Error(payload.error||'Forecast unavailable.');
        if(this.controller!==controller||!this.active)return;
        this.data=payload;this.lastKey=key;this.fetchedAt=Date.now();
        const retrieved=payload.retrieved_at&&new Date(payload.retrieved_at);
        this.heading.lastChild.textContent=retrieved&&!Number.isNaN(retrieved.getTime())?
          'MET Norway · '+new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit'}).format(retrieved):'MET Norway forecast';
        this.heading.lastChild.title='Oldest sample retrieval time';
        this.range.max=String(payload.times.length-1);this.time=clamp(this.time,0,payload.times.length-1);
        this.range.value=String(this.time);this.timeChanged();
        this.status('Regional model estimates · MET Norway');
      }catch(error){
        if(error.name!=='AbortError'&&this.controller===controller){this.status(error.message);this.draw();}
      }finally{
        if(this.controller===controller){this.loading.hidden=true;this.pendingKey=null;this.controller=null;}
      }
    }
    interpolate(lon,lat,field){
      if(!this.data)return null;
      const {lats,lons,points}=this.data;
      lon=lons[1]+wrap(lon-lons[1]);
      if(lon<lons[0]||lon>lons[2]||lat<lats[0]||lat>lats[2])return null;
      const i=lon>=lons[1]?1:0,j=lat>=lats[1]?1:0;
      const tx=(lon-lons[i])/(lons[i+1]-lons[i]),ty=(lat-lats[j])/(lats[j+1]-lats[j]);
      const index=fields.indexOf(field);
      const values=[points[j*3+i],points[j*3+i+1],points[(j+1)*3+i],points[(j+1)*3+i+1]].map(series=>series?.[this.time]?.[index]);
      const weights=[(1-tx)*(1-ty),tx*(1-ty),(1-tx)*ty,tx*ty];
      if(values.some((v,k)=>weights[k]>.001&&!Number.isFinite(v)))return null;
      return values.reduce((sum,v,k)=>sum+(Number.isFinite(v)?v*weights[k]:0),0);
    }
    screen(lon,lat){return [this.w/2+(lon-this.center.lon)*this.scale,this.h/2-(lat-this.center.lat)*this.scale];}
    geographic(x,y){return [this.center.lon+(x-this.w/2)/this.scale,this.center.lat-(y-this.h/2)/this.scale];}
    scheduleDraw(){
      if(this.drawFrame)return;
      this.drawFrame=requestAnimationFrame(()=>{this.drawFrame=null;this.draw();});
    }
    draw(){
      if(!this.w||!this.h)return;
      const ctx=this.ctx,{w,h}=this;
      ctx.fillStyle='#112c45';ctx.fillRect(0,0,w,h);
      const bounds=this.bounds;
      const visible=[];
      for(const polygon of this.land) for(const shift of [-360,0,360]) {
        if(polygon[2]+shift<bounds.left||polygon[0]+shift>bounds.right||polygon[3]<bounds.bottom||polygon[1]>bounds.top)continue;
        const path=new Path2D();
        for(const ring of polygon[4]){
          ring.forEach(([x,y],i)=>{const p=this.screen(x+shift,y);if(i===0)path.moveTo(...p);else path.lineTo(...p);});
          path.closePath();
        }
        ctx.fillStyle='#264c52';ctx.fill(path,'evenodd');visible.push(path);
      }
      if(this.data){
        // Field is sampled at a small display grid then blended by the canvas.
        // Missing real samples are left transparent rather than extrapolated.
        const sw=Math.max(32,Math.round(w/6)),sh=Math.max(32,Math.round(h/6));
        const field=document.createElement('canvas');field.width=sw;field.height=sh;
        const fc=field.getContext('2d'),pixels=fc.createImageData(sw,sh);
        const stops=layers[this.layer].stops;
        for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
          const [lon,lat]=this.geographic((x+.5)*w/sw,(y+.5)*h/sh);
          const value=this.interpolate(lon,lat,this.layer);if(value===null)continue;
          const at=(y*sw+x)*4;
          const color=palette(stops,value);
          pixels.data[at]=color[0];pixels.data[at+1]=color[1];pixels.data[at+2]=color[2];pixels.data[at+3]=194;
        }
        fc.putImageData(pixels,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(field,0,0,w,h);
      }
      ctx.strokeStyle='rgba(15,35,53,.75)';ctx.lineWidth=.9;for(const path of visible)ctx.stroke(path);
      ctx.save();ctx.strokeStyle='rgba(17,39,57,.55)';ctx.lineWidth=.85;
      ctx.setLineDash([3,3]);ctx.beginPath();
      for(const line of this.boundaries)for(const shift of [-360,0,360]){
        if(line[2]+shift<bounds.left||line[0]+shift>bounds.right||line[3]<bounds.bottom||line[1]>bounds.top)continue;
        line[4].forEach(([lon,lat],i)=>{const point=this.screen(lon+shift,lat);i?ctx.lineTo(...point):ctx.moveTo(...point);});
      }
      ctx.stroke();ctx.restore();
      // Sparse city labels. Use the most populous city first and avoid overlapping labels.
      const used=[];ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      for(const city of this.cities){
        const lon=this.center.lon+wrap(city.longitude-this.center.lon);
        const [x,y]=this.screen(lon,city.latitude);
        if(x<25||x>w-25||y<32||y>h-85||used.some(p=>Math.abs(p[0]-x)<76&&Math.abs(p[1]-y)<32))continue;
        if(this.step>=8&&city.population<120000&&city.rank>4)continue;
        used.push([x,y]);ctx.fillStyle='rgba(255,255,255,.9)';ctx.strokeStyle='#142539';ctx.lineWidth=2.8;
        ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();
        const value=this.interpolate(lon,city.latitude,this.layer);
        const label=city.name+(value===null?'':'  '+Math.round(value)+(this.layer==='temp'?'°':''));
        ctx.strokeText(label,x,y-10);ctx.fillText(label,x,y-10);
      }
      if(this.picked){
        const [x,y]=this.screen(this.center.lon+wrap(this.picked.lon-this.center.lon),this.picked.lat);
        ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();
      }
      this.trails.clearRect(0,0,w,h);this.particles=null;
    }
    updatePoint(){
      if(!this.picked){this.point.hidden=true;return;}
      const {lon,lat}=this.picked;
      const value=this.interpolate(lon,lat,this.layer);
      this.pointText.textContent=value===null?'No model sample':value.toFixed(this.layer==='rain'?1:0)+' '+layers[this.layer].unit;
      this.pointDetail.textContent=lat.toFixed(2)+'°, '+wrap(lon).toFixed(2)+'° · interpolated estimate';
      this.point.hidden=false;
    }
    timeChanged(){
      const utc=this.data?.times[this.time];
      this.when.textContent=utc?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(utc)):'Forecast time unavailable';
      this.draw();this.updatePoint();
    }
    togglePlayback(){
      if(this.timer){this.stopPlayback();return;}
      if(!this.data)return;
      this.play.textContent='Ⅱ';this.play.setAttribute('aria-label','Pause forecast timeline');
      this.timer=setInterval(()=>{this.time=(this.time+1)%this.data.times.length;this.range.value=String(this.time);this.timeChanged();},800);
    }
    stopPlayback(){clearInterval(this.timer);this.timer=null;this.play.textContent='▶';this.play.setAttribute('aria-label','Play forecast timeline');}
    animate(){
      if(this.frame||!this.active||!this.w||!this.h||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      const frame=()=>{
        this.frame=null;if(!this.active||document.hidden)return;
        const ctx=this.trails,{w,h}=this;
        if(this.data){
          this.particles ||= Array.from({length:Math.min(420,Math.round(w*h/1100))},()=>({x:Math.random()*w,y:Math.random()*h,age:Math.random()*100}));
          ctx.globalCompositeOperation='destination-out';ctx.fillStyle='rgba(0,0,0,.15)';ctx.fillRect(0,0,w,h);
          ctx.globalCompositeOperation='source-over';ctx.strokeStyle='rgba(240,250,255,.53)';ctx.lineWidth=.8;
          ctx.beginPath();
          for(const p of this.particles){
            const [lon,lat]=this.geographic(p.x,p.y),u=this.interpolate(lon,lat,'u'),v=this.interpolate(lon,lat,'v');
            if(u===null||v===null||p.age++>105||p.x<0||p.y<0||p.x>w||p.y>h){p.x=Math.random()*w;p.y=Math.random()*h;p.age=0;continue;}
            ctx.moveTo(p.x,p.y);p.x+=u*.24;p.y-=v*.24;ctx.lineTo(p.x,p.y);
          }ctx.stroke();
        }
        this.frame=requestAnimationFrame(frame);
      };
      this.frame=requestAnimationFrame(frame);
    }
    listen(){
      const canvas=this.flow;
      canvas.addEventListener('pointerdown',event=>{
        canvas.setPointerCapture(event.pointerId);this.pointer.set(event.pointerId,{x:event.clientX,y:event.clientY});
        if(this.pointer.size===1){this.dragStart={x:event.clientX,y:event.clientY,center:{...this.center}};this.dragged=false;}
        else if(this.pointer.size===2){const [a,b]=this.pointer.values();this.pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),level:this.level};this.dragged=true;}
      });
      canvas.addEventListener('pointermove',event=>{
        if(!this.pointer.has(event.pointerId))return;
        this.pointer.set(event.pointerId,{x:event.clientX,y:event.clientY});
        if(this.pointer.size===2&&this.pinch){const [a,b]=this.pointer.values();const distance=Math.hypot(a.x-b.x,a.y-b.y);
          this.level=clamp(this.pinch.level-Math.round(Math.log2(distance/Math.max(1,this.pinch.distance))),0,levels.length-1);this.scheduleDraw();return;}
        if(!this.dragStart||this.pointer.size!==1)return;
        const start=this.dragStart,dx=event.clientX-start.x,dy=event.clientY-start.y;
        if(Math.hypot(dx,dy)>5)this.dragged=true;
        if(this.dragged){this.setCenter(start.center.lat+dy/this.scale,start.center.lon-dx/this.scale);this.picked=null;this.point.hidden=true;this.scheduleDraw();}
      });
      const release=event=>{
        if(!this.pointer.delete(event.pointerId))return;
        if(this.pointer.size){const remaining=this.pointer.values().next().value;this.dragStart={...remaining,center:{...this.center}};this.pinch=null;return;}
        if(!this.dragged&&event.type==='pointerup'){
          const box=canvas.getBoundingClientRect(),[lon,lat]=this.geographic(event.clientX-box.left,event.clientY-box.top);
          this.picked={lon,lat};this.draw();this.updatePoint();
        }else this.request();
        this.dragStart=null;this.pinch=null;
      };
      canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
      canvas.addEventListener('wheel',e=>{e.preventDefault();this.changeZoom(e.deltaY>0?1:-1);},{passive:false});
      canvas.addEventListener('keydown',e=>{
        if(e.key==='+'||e.key==='='){e.preventDefault();this.changeZoom(-1);}
        else if(e.key==='-'){e.preventDefault();this.changeZoom(1);}
        else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
          e.preventDefault();const step=this.step*.3;
          this.setCenter(this.center.lat+(e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0),this.center.lon+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0));
          this.draw();this.request();
        }
      });
      document.addEventListener('visibilitychange',()=>{if(document.hidden){this.stopPlayback();cancelAnimationFrame(this.frame);this.frame=null;cancelAnimationFrame(this.drawFrame);this.drawFrame=null;}else if(this.active){this.animate();this.request();}});
    }
  }
  window.RegionalWeatherMap=RegionalMap;
})();

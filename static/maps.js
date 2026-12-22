/* WeatherGPT's original regional renderer and its surrounding controls. */
(() => {
  const dialog = $('weather-map-dialog');
  const map = new RegionalWeatherMap($('weather-map-frame'), message => $('map-state').textContent=message);
  const names={temp:'Temperature',rain:'Rain',wind:'Wind',clouds:'Clouds',rh:'Humidity',pressure:'Pressure'};
  let searchId=0, layer='temp', visible=false;
  function summary() {
    const current=forecast?.current;
    $('map-place').textContent=locationChoice?.name||'Selected location';
    $('map-temperature').textContent=fmt(current?.temperature_2m,' °C');
    $('map-condition').textContent=conditions[current?.weather_code]||'Current forecast unavailable';
    $('map-humidity').textContent=fmt(current?.relative_humidity_2m,'%');
    $('map-wind').textContent=fmt(current?.wind_speed_10m,' km/h');
    $('preview-layer-label').textContent=names[layer]+' · '+(locationChoice?.name||'Selected location');
  }
  function load() {
    if (locationChoice && WeatherMembership.premium() && dialog.open && visible) map.activate(locationChoice);
  }
  function visibility(){
    if(visible && WeatherMembership.premium())load();
    else map.deactivate();
  }
  const observer = new IntersectionObserver(entries=>{
    visible=entries.some(entry=>entry.isIntersecting&&entry.intersectionRatio>.15);
    visibility();
  },{threshold:[0,.16,.5]});
  observer.observe(dialog);
  function open(event){if(!dialog.open){dialog.showModal();load();}}
  for(const id of ['open-weather-map','open-map-link','map-nav'])$(id).onclick=open;
  $('close-weather-map').onclick=()=>dialog.close();
  $('map-retry').onclick=()=>{if(map.active)map.request(true);else load();};
  $('map-recenter').onclick=()=>locationChoice && map.recenter(locationChoice);
  $('map-fullscreen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await dialog.requestFullscreen();}
    catch{$('map-state').textContent='Fullscreen unavailable on this device.';}
  };
  document.querySelectorAll('[data-layer]').forEach(button=>button.onclick=()=>{
    layer=button.dataset.layer;
    document.querySelectorAll('[data-layer]').forEach(other=>{
      other.classList.toggle('selected',other===button);
      other.setAttribute('aria-pressed',String(other===button));
    });
    map.setLayer(layer);summary();
  });
  $('map-search-form').onsubmit=async event=>{
    event.preventDefault();const id=++searchId;const results=$('map-search-results');
    results.textContent='Searching offline city catalogue…';
    try{
      const response=await api('/api/locations?q='+encodeURIComponent($('map-search').value.trim()));
      if(id!==searchId)return;
      results.replaceChildren();
      if(!response.results.length){results.textContent='No matching city. Try a nearby larger city.';return;}
      for(const loc of response.results){
        const button=document.createElement('button');
        button.textContent=[loc.name,loc.admin1,loc.country].filter(Boolean).join(', ');
        button.onclick=()=>{
          searchId++;results.replaceChildren();$('city').value=loc.name;$('map-search').value=loc.name;choose(loc);
        };results.append(button);
      }
    }catch(error){if(id===searchId)results.textContent=error.message;}
  };
  window.addEventListener('weather-location-changed',()=>{summary();map.recenter(locationChoice);});
  window.addEventListener('weather-data-changed',summary);
  window.addEventListener('weather-membership-changed',()=>{
    if(WeatherMembership.premium())visibility();
    else map.clear();
  });
  dialog.addEventListener('close',()=>map.deactivate());
  summary();
})();

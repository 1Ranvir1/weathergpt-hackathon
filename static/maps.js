// Windy's official embed owns its map, legend, animation and forecast timeline.
// Do not inject controls or make assumptions about its cross-origin internals.
(() => {
  const dialog = $('weather-map-dialog');
  const frame = $('weather-map-frame');
  const names = {temp:'Temperature',rain:'Rain',wind:'Wind',clouds:'Clouds',rh:'Humidity',pressure:'Pressure'};
  const paths = {
    temp:'M10 14.8V5a2 2 0 0 1 4 0v9.8a4 4 0 1 1-4 0ZM12 8v9',
    rain:'M12 3S5 11 5 15a7 7 0 0 0 14 0c0-4-7-12-7-12Z',
    wind:'M3 8h12a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h5a3 3 0 1 1-3 3',
    clouds:'M6 18a4 4 0 0 1-1-7.9A6 6 0 0 1 16.6 9 4.5 4.5 0 1 1 1.9 9Z',
    rh:'M12 3S5 11 5 15a7 7 0 0 0 14 0c0-4-7-12-7-12ZM9 17l6-6M9 11h.01M15 17h.01',
    pressure:'M8 19a8 8 0 1 1 8 0ZM12 15l4-7M6 10h1M12 5v1M18 10h-1'
  };
  document.querySelectorAll('[data-layer]').forEach(button=>{
    button.querySelector('span').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[button.dataset.layer]+'"/></svg>';
  });
  let layer = 'temp', timer, searchId = 0, opener, originCard;
  let motion, closing = false, loading = false;
  const canvas = frame.parentElement;
  const loader = document.createElement('div');
  loader.className = 'map-loading';
  loader.setAttribute('aria-hidden', 'true');
  loader.innerHTML = '<span class="map-loading-orbit"></span><strong>Bringing your forecast into view</strong><span>Connecting to Windy…</span>';
  canvas.append(loader);
  for (const id of ['open-weather-map','open-map-link','map-nav']) {
    $(id).setAttribute('aria-haspopup', 'dialog');
    $(id).setAttribute('aria-controls', dialog.id);
  }
  function mapURL(preview=false) {
    const loc=locationChoice || {latitude:19.076,longitude:72.8777};
    const query=new URLSearchParams({type:'map',location:'coordinates',lat:loc.latitude,lon:loc.longitude,
      zoom:preview?'6':'5',level:'surface',overlay:layer,product:'ecmwf',metricTemp:'°C',metricWind:'km/h',metricRain:'mm',
      marker:'true',detailLat:loc.latitude,detailLon:loc.longitude});
    return 'https://embed.windy.com/embed.html?'+query;
  }
  function updateSummary(){
    $('map-place').textContent=locationChoice?[locationChoice.name,locationChoice.admin1].filter(Boolean).join(', '):'Selected location';
    const c=forecast?.current;
    $('map-temperature').textContent=fmt(c?.temperature_2m,' °C');
    $('map-condition').textContent=c?(conditions[c.weather_code]||'Condition unavailable'):'Local summary unavailable or loading';
    $('map-humidity').textContent=fmt(c?.relative_humidity_2m,'%');
    $('map-wind').textContent=fmt(c?.wind_speed_10m,' km/h');
    const provider = forecast?.provider || 'Selected forecast provider';
    document.querySelector('.map-location-card small').textContent = 'Model estimates · ' + provider;
    document.querySelector('.map-provider p').textContent = `Map: Windy forecast models. Local summary: ${provider}. Model values and update times may differ.`;
  }
  function updatePreview(){
    $('map-preview').src=mapURL(true);
    $('preview-layer-label').textContent=names[layer]+' · '+(locationChoice?.name||'Selected location');
  }
  function loadMap(){
    if (!dialog.open || closing) return;
    clearTimeout(timer);
    loading = true;
    canvas.classList.add('is-loading');
    canvas.setAttribute('aria-busy', 'true');
    $('map-state').textContent='Loading '+names[layer].toLowerCase()+' map…';
    frame.src=mapURL();
    $('map-external').href='https://www.windy.com/?'+layer+','+(locationChoice?.latitude||0)+','+(locationChoice?.longitude||0)+',5';
    timer=setTimeout(()=>{
      finishLoading();
      $('map-state').textContent='Map taking too long? Try Reload or open on Windy.';
    },20000);
  }
  function finishLoading() {
    loading = false;
    canvas.classList.remove('is-loading');
    canvas.setAttribute('aria-busy', 'false');
  }
  frame.addEventListener('load',()=>{
    if (!dialog.open || closing || !frame.hasAttribute('src')) return;
    clearTimeout(timer);
    finishLoading();
    $('map-state').textContent=names[layer]+' · ECMWF · Use the map timeline below to change forecast time';
  });
  // Animate the actual modal from its preview; the iframe stays inside its native dialog.
  function collapsedTransform() {
    const target = dialog.getBoundingClientRect();
    const source = originCard?.getBoundingClientRect();
    if (!source || !source.width || source.bottom <= 0 || source.top >= innerHeight) {
      return 'translateY(24px) scale(.96)';
    }
    const x = source.left + source.width / 2 - target.left - target.width / 2;
    const y = source.top + source.height / 2 - target.top - target.height / 2;
    return `translate(${x}px, ${y}px) scale(${source.width / target.width}, ${source.height / target.height})`;
  }
  function openMap(event){
    if(dialog.open)return;
    opener=event?.currentTarget || document.activeElement;
    originCard=opener?.closest('.map-preview-card');
    closing=false;
    dialog.classList.remove('is-closing');
    dialog.showModal();document.body.classList.add('map-is-open');
    updateSummary();loadMap();
    if (!uiMotion.reduced && dialog.animate) {
      motion = dialog.animate([
        {opacity: .25, transform: collapsedTransform()},
        {opacity: 1, transform: 'translate(0, 0) scale(1)'}
      ], {duration: 480, easing: uiMotion.ease});
    }
    $('close-weather-map').focus({preventScroll:true});
  }
  async function closeMap(){
    if (!dialog.open || closing) return;
    closing = true;
    clearTimeout(timer);
    searchId++;
    // Leave fullscreen before measuring the return destination.
    if(document.fullscreenElement===dialog) {
      try {await document.exitFullscreen();} catch {}
    }
    const current = getComputedStyle(dialog);
    const from = {opacity: current.opacity, transform: current.transform};
    motion?.cancel();
    dialog.classList.add('is-closing');
    if (!uiMotion.reduced && dialog.animate) {
      motion = dialog.animate([
        from,
        {opacity: 0, transform: collapsedTransform()}
      ], {duration: 320, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards'});
      try {await motion.finished;} catch {}
    }
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener('cancel', event => {event.preventDefault();closeMap();});
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) closeMap();
  });
  dialog.addEventListener('close',()=>{
    motion?.cancel();
    closing=false;
    dialog.classList.remove('is-closing');
    clearTimeout(timer);searchId++;
    finishLoading();
    document.body.classList.remove('map-is-open');
    frame.removeAttribute('src');
    if(document.fullscreenElement===dialog)document.exitFullscreen().catch(()=>{});
    if (opener?.isConnected && opener.getClientRects().length) opener.focus({preventScroll:true});
    else document.querySelector('[data-view].active')?.focus({preventScroll:true});
  });
  for(const id of ['open-weather-map','open-map-link','map-nav'])$(id).onclick=openMap;
  $('close-weather-map').onclick=closeMap;
  $('map-retry').onclick=loadMap;
  $('map-recenter').onclick=loadMap;
  $('map-fullscreen').onclick=async()=>{
    try {if(document.fullscreenElement)await document.exitFullscreen();else await dialog.requestFullscreen();}
    catch {$('map-state').textContent='Browser fullscreen unavailable. The expanded map is still usable.';}
  };
  document.querySelectorAll('[data-layer]').forEach(button=>button.onclick=()=>{
    if (closing || (layer === button.dataset.layer && !loading)) return;
    layer=button.dataset.layer;
    document.querySelectorAll('[data-layer]').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));});
    loadMap();updatePreview();
  });
  $('map-search-form').onsubmit=async event=>{
    event.preventDefault();const id=++searchId;const results=$('map-search-results');
    results.textContent='Searching locations…';
    try {
      const data=await api('/api/locations?q='+encodeURIComponent($('map-search').value.trim()));
      if(id!==searchId)return;
      results.replaceChildren();
      if(!data.results.length){results.textContent='No matching locations. Try a nearby city.';return;}
      data.results.forEach(loc=>{
        const button=document.createElement('button');button.textContent=[loc.name,loc.admin1,loc.country].filter(Boolean).join(', ');
        button.onclick=()=>{searchId++;results.replaceChildren();$('city').value=loc.name;$('map-search').value=loc.name;choose(loc);};
        results.append(button);
      });
    }catch(e){if(id===searchId)results.textContent=e.message;}
  };
  window.addEventListener('weather-location-changed',()=>{updateSummary();updatePreview();if(dialog.open)loadMap();});
  window.addEventListener('weather-data-changed',updateSummary);
  updatePreview();
})();

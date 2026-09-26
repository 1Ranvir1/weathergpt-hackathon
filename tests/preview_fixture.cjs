// Local UI verification only. Never loaded by app.py or deployed as weather data.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const policy = "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src https://embed.windy.com; frame-ancestors 'none'";
exports.start = async function(port = 8013) {
  const requests = [];
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Security-Policy', policy);
    try {
      const u = new URL(req.url, 'http://localhost');
      if (u.pathname === '/__fixture.css') {
        res.setHeader('Content-Type', 'text/css');
        return res.end('.fixture-label{position:fixed;bottom:0;right:0;z-index:99999;background:#604523;color:#fff;font:10px sans-serif;padding:3px}');
      }
      if (u.pathname === '/__speech.js') {
        res.setHeader('Content-Type', 'application/javascript');
        return res.end("window.SpeechRecognition=class{start(){this.timer=setTimeout(()=>{this.onresult?.({results:[[{transcript:'Will it rain tomorrow?'}]]});this.onend?.();},80)}abort(){clearTimeout(this.timer);this.onend?.()}};");
      }
      if (u.pathname.startsWith('/api/')) {
        const chunks=[]; for await(const c of req) chunks.push(c);
        const body=Buffer.concat(chunks).toString();
        requests.push({path:u.pathname,query:u.search,body:body?JSON.parse(body):null});
        let data;
        if(u.pathname==='/api/health') data={ok:true,ai_enabled:false};
        else if(u.pathname==='/api/locations') data={results:u.searchParams.get('q')==='Tokyo'?[{name:'Tokyo',country:'Japan',timezone:'Asia/Tokyo',latitude:35.676,longitude:139.65}]:[{name:'Jalandhar',admin1:'Punjab',country:'India',timezone:'Asia/Kolkata',latitude:31.326,longitude:75.576},{name:'Jalandhar Cantonment',admin1:'Punjab',country:'India',timezone:'Asia/Kolkata',latitude:31.29,longitude:75.62}]};
        else if(u.pathname==='/api/weather') {
          if(u.searchParams.get('model')==='icon_global'){res.statusCode=503;data={error:'TEST: forecast unavailable; chat remains usable.'};}
          else data={current:{time:'2026-09-25T15:00',temperature_2m:30,apparent_temperature:32,weather_code:1,relative_humidity_2m:60,wind_speed_10m:12,precipitation:0},daily:Array.from({length:7},(_,i)=>({time:new Date(Date.UTC(2026,8,25+i)).toISOString().slice(0,10),weather_code:i>3?61:1,temperature_2m_max:31-i,temperature_2m_min:23-i,precipitation_sum:i>3?5:0,precipitation_probability_max:i>3?70:5,wind_gusts_10m_max:20,uv_index_max:5})),hourly:Array.from({length:168},(_,i)=>({time:new Date(Date.UTC(2026,8,25,i)).toISOString().slice(0,16),temperature_2m:28,precipitation_probability:10})),risks:[],timezone:'Asia/Kolkata',retrieved_at:'2026-09-25T10:00:00Z',source:'TEST FIXTURE — not live weather',provider:'UI test fixture',model_name:'Test',source_note:'Preview verification data only.'};
        } else if(u.pathname==='/api/chat')data={answer:'UI TEST RESPONSE. This is not a live weather answer.',mode:'test',notice:'Test fixture'};
        else {res.statusCode=503;data={error:'TEST: report unavailable. Error handling check only.'};}
        res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));return;
      }
      const name=u.pathname==='/'?'index.html':u.pathname.slice(1);
      if(!/^[\w.-]+$/.test(name)){res.statusCode=404;return res.end();}
      let bytes=await fs.readFile(path.join(root,'static',name));
      if(name==='index.html')bytes=Buffer.from(bytes.toString().replace('<script src="/app.js"', (u.searchParams.has('speech')?'<script src="/__speech.js" defer></script>':'')+'<script src="/app.js"').replace('</head>','<link rel="stylesheet" href="/__fixture.css">'+''+'</head>').replace('</body>','<div class="fixture-label">UI TEST · SAMPLE DATA</div></body>'));
      res.setHeader('Content-Type',name.endsWith('.css')?'text/css':name.endsWith('.js')?'application/javascript':'text/html');res.end(bytes);
    } catch(e) {res.statusCode=500;res.end(JSON.stringify({error:e.message}));}
  });
  await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
  return {server,requests};
};
if(require.main===module)exports.start().then(()=>console.log('UI fixture preview: http://127.0.0.1:8013 (sample data only)'));

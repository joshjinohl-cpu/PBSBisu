const {spawn} = require('child_process');
const fs=require('fs');
const path=require('path');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
  const browser=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
    '--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check',
    '--remote-debugging-port=9333',`--user-data-dir=${path.resolve('tmp/theme-browser-profile')}`,'about:blank'
  ],{windowsHide:true,stdio:['ignore','ignore',fs.openSync('tmp/theme-chrome.log','w')]});
  browser.on('error',e=>console.error('Browser launch:',e.message));
  let socket;
  try {
    let targets;
    for(let i=0;i<30;i++){try{targets=await (await fetch('http://127.0.0.1:9333/json')).json();break;}catch{await delay(300);}}
    if(!targets) throw Error('Headless browser did not start');
    socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});setTimeout(()=>reject(Error('Browser connection timed out')),10000).unref();});
    let id=0;const pending=new Map();const errors=[];
    const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));});
    socket.addEventListener('message',async e=>{
      const m=JSON.parse(e.data);
      if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}
      if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+': '+(m.params.exceptionDetails.exception?.description||''));
      if(m.method==='Runtime.consoleAPICalled'){
        const message=m.params.args.map(a=>a.value||a.description||'').join(' ');
        if(/hydration|hydrated|did not match/i.test(message))errors.push(message);
      }
      if(m.method==='Fetch.requestPaused'){
        const {requestId,request}=m.params;
        // Exercise rendering with deterministic empty data, without production writes.
        const body=request.url.includes('/settings')?JSON.stringify({appearance:{theme:'light',accent_color:'#2563eb',compact_mode:false}}):'[]';
        await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(body).toString('base64')});
      }
    });
    await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
    await send('Fetch.enable',{patterns:[{urlPattern:'*supabase*'},{urlPattern:'*/api/*'}]});
    const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
    const results=[];
    for(const theme of ['light','dark']){
      const value=encodeURIComponent(JSON.stringify({appearance:{theme,accent_color:'#2563eb',compact_mode:false},explicit:true}));
      await send('Network.setCookie',{name:'pbs_appearance_v1',value,url:'http://localhost:3100',path:'/'});
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:theme==='dark'?'light':'dark'}]});
      for(const width of [375,768,1440]){
        await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
        for(const route of (process.env.THEME_ROUTES?.split(',') || ['/','/signin','/signup','/catalog','/track-order','/checkout','/checkout/success','/dashboard/settings','/dashboard/reports','/dashboard/credits',...['overview','inventory','orders','reservation','admin_reservations','auxiliary_services','customers','staff','otp_requests','school_years','cutoffs','receipts','ratings','archive','CRT_announcements'].map(p=>'/dashboard/'+p)])){
          await send('Page.navigate',{url:'http://localhost:3100'+route});await delay(800);
          const result=await evaluate(`({route:location.pathname,dark:document.documentElement.classList.contains('dashboard-dark'),background:getComputedStyle(document.body).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth+2,whitePanels:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();const c=getComputedStyle(e).backgroundColor.match(/^rgb\\((\\d+), (\\d+), (\\d+)\\)$/);return r.width>100&&r.height>60&&r.top<innerHeight&&r.bottom>0&&c&&c.slice(1).every(v=>+v>230)}).map(e=>e.className).slice(0,8)})`);
          results.push({theme,width,requested:route,...result});
          if(theme==='dark' && width===1440 && ['/signin','/dashboard/settings','/catalog'].includes(route)){
            const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('tmp/theme-'+route.replaceAll('/','-')+'.png',Buffer.from(shot.data,'base64'));
          }
        }
      }
    }
    // Settings controls, OS precedence, refresh, and logout-style localStorage clearing.
    await send('Page.navigate',{url:'http://localhost:3100/dashboard/settings'});await delay(600);
    await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Appearance')?.click()`);await delay(200);
    await evaluate(`[...document.querySelectorAll('.ss-theme-btn')].find(b=>b.textContent==='Light')?.click()`);await delay(150);
    const switchedLight=await evaluate(`!document.documentElement.classList.contains('dashboard-dark')`);
    await evaluate(`[...document.querySelectorAll('.ss-theme-btn')].find(b=>b.textContent==='Dark')?.click();localStorage.clear()`);await delay(150);
    await send('Page.reload');await delay(600);
    const persistedDark=await evaluate(`document.documentElement.classList.contains('dashboard-dark')`);
    const report={results,switchedLight,persistedDark,errors};fs.writeFileSync('tmp/theme-browser-results.json',JSON.stringify(report,null,2));
    console.log(JSON.stringify({checks:results.length,wrongTheme:results.filter(r=>r.dark!==(r.theme==='dark')),overflow:results.filter(r=>r.overflow),whitePanels:results.filter(r=>r.theme==='dark'&&r.whitePanels.length),switchedLight,persistedDark,errors},null,2));
    if(!switchedLight || !persistedDark || errors.length || results.some(r=>r.dark!==(r.theme==='dark') || r.overflow || (r.theme==='dark'&&r.whitePanels.length)))process.exitCode=1;
    await send('Browser.close');
  }finally{socket?.close();browser.kill();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});

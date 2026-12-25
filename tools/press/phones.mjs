// Checks the driving display on phones and tablets: opens the game at 18 screen sizes, driving, online and racing, and lists whatever overlaps or leaves the screen.
//   npm run dev -- --port 8795     then     node tools/press/phones.mjs [sizes, or all] [where to save pictures]
// Needs playwright-core and Chrome, as the other tools here do.
import { chromium } from 'playwright-core';
// name, w, h (landscape page area, browser bars taken off), safe-area left/right
const SIZES=[['SE1',568,320],['SE1bar',568,268],['android-small',640,360],['android-small-bar',640,304],['iPhone8',667,375],['iPhone8bar',667,331],['fold-cover',748,300],['moto',780,360,30],['mini',812,375,44],['mini-bar',750,331],['iP14',844,390,47],['iP14bar',750,340],['pixel',915,412,30],['pixel-bar',860,356],['promax',932,430,59],['fold-open',884,740],['ipadmini',1024,768],['ipad',1180,820]];
const URL_=process.env.GAME ?? 'http://localhost:8795';
const only=process.argv[2]&&process.argv[2]!=='all'?process.argv[2].split(','):null, out=process.argv[3], states=['drive','online','race'];
const b = await chromium.launch({ executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] });
const ctx=await b.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1}); const p=await ctx.newPage(); p.setDefaultTimeout(150000); p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,300)));
await p.addInitScript(o=>localStorage.setItem('straits-run.settings.v1',JSON.stringify(o)),{traffic:'off',checks:false,full:false,mirror:true});
await p.goto(`${URL_}/?auto&road=TPE-E&s=7500&traffic=off`); await p.waitForFunction(()=>window.game); await p.evaluate(()=>{ game.pace.reset(); game.pace.step=()=>false; }); await p.waitForTimeout(2500);
let bad=0; for(const st of states){ await p.evaluate(st=>{ 
  const L=game.peers; if(st==='online'||st==='race'){ document.getElementById('online').hidden=false; document.getElementById('online').textContent='Online with 12 others'; L.state='on'; document.getElementById('chat').hidden=false; document.getElementById('chat').classList.remove('off'); const log=document.getElementById('chat-log'); log.innerHTML='<li><b>Mei Ling</b> anyone for a race on the TPE tonight?</li><li><b>Ravi</b> meet you at the garage in five</li>'; document.getElementById('chat').classList.add('awake'); }
  if(st==='race'&&!game.race) game.enter(0); const lim=document.getElementById('limit'); lim.hidden=false; },st);
 for(const [n,w,h,safe=0] of SIZES){ if(only&&!only.includes(n)) continue; await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(500);
  const r=await p.evaluate(([safe])=>{ document.documentElement.style.setProperty('--test-safe',safe+'px'); document.getElementById('limit').hidden=false; document.getElementById('limit').children[0].textContent='90'; document.getElementById('limit').children[1].textContent='Camera 320 m';
   const ids=['map-open','tools','mirror','obu','dash','online','chat','race','horn','gas','stop','hand','limit','lamps','damage']; const el=ids.map(i=>[i,document.getElementById(i)]).concat([['steer',document.querySelector('#steer i')]]); const box=el.map(([i,e])=>{ if(!e) return null; const c=getComputedStyle(e), r=e.getBoundingClientRect(); if(c.display==='none'||c.visibility==='hidden'||r.width<2||r.height<2) return null; return [i,r]; }).filter(Boolean);
   const out=[]; for(let a=0;a<box.length;a++){ const [i,q]=box[a]; if(q.left<-1||q.top<-1||q.right>innerWidth+1||q.bottom>innerHeight+1) out.push(`${i} off screen`); for(let k=a+1;k<box.length;k++){ const [j,s]=box[k]; if((i==='dash'&&(j==='lamps'||j==='damage'))||(i==='lamps'&&j==='damage')) continue; const x=Math.min(q.right,s.right)-Math.max(q.left,s.left), y=Math.min(q.bottom,s.bottom)-Math.max(q.top,s.top); if(x>3&&y>3) out.push(`${i}×${j} ${Math.round(x)}x${Math.round(y)}`); } } return out; },[safe]);
  bad+=r.length; console.log(st.padEnd(7),n.padEnd(18),`${w}x${h}`,r.length?r.join(', '):'ok'); if(out) await p.screenshot({path:`${out}/${st}-${n}.png`}); } }
console.log('overlaps',bad); await b.close(); if(bad) process.exitCode=1;

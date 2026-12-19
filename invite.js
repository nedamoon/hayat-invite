const D = require('./defaults');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl = s => esc(s).replace(/\n/g, '<br>');

function render({ guest, event, base, preview }) {
  const c = { ...D, ...event.content };
  const th = { accent: '#e6b873', bg: '#06162b', ...event.theme };
  const photos = [event.cover_url, '/assets/cafe3.jpg', '/assets/cafe4.jpg', '/assets/cafe1.jpg', '/assets/cafe2.jpg'].filter(Boolean);
  const music = event.music_url || '/assets/music.mp3';
  const logo = event.logo_url || '/assets/logo.png';
  const title = guest.title || c.salutation;
  const paras = String(c.body).split(/\n\s*\n/).map(p => `<p class="rv">${nl(p.trim())}</p>`).join('');
  const url = `${base}/i/${guest.token}`;
  const img = `${base}/og/${event.id}.jpg?v=${event.updated_at}`;
  const cfg = JSON.stringify({ token: guest.token, rsvp: guest.rsvp, yes: c.rsvp_thanks_yes, no: c.rsvp_thanks_no, preview: !!preview }).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(c.brand)} | ${esc(c.kicker)}</title>
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="${esc(th.bg)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(c.brand)}">
<meta property="og:title" content="${esc(c.brand)} | ${esc(c.kicker)}">
<meta property="og:description" content="${esc(c.tagline)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(c.brand)} | ${esc(c.kicker)}">
<meta name="twitter:description" content="${esc(c.tagline)}"><meta name="twitter:image" content="${esc(img)}">
<link rel="icon" href="${esc(logo)}">
<style>
@font-face{font-family:Vazirmatn;src:url(/assets/vazirmatn.woff2) format('woff2');font-weight:100 900;font-display:swap}
:root{--gold:${esc(th.accent)};--navy:${esc(th.bg)};--ice:#96c6ec;--ink:#f1ebdf}
*{box-sizing:border-box}html,body{margin:0;min-height:100%;background:var(--navy);color:var(--ink);font-family:Vazirmatn,Tahoma,sans-serif;font-weight:300;-webkit-text-size-adjust:100%}
.lat{font-family:Georgia,'Times New Roman',serif;letter-spacing:.32em;font-weight:400}
.bg{position:fixed;inset:0;z-index:0;background:var(--navy)}
.bg i{position:absolute;inset:0;background-size:cover;background-position:center;opacity:0;transition:opacity 2.6s ease}
.bg i.on{opacity:1;animation:kb 16s ease-out forwards}@keyframes kb{from{transform:scale(1.04)}to{transform:scale(1.16)}}
.bg:after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,#06162b66,#06162bf2 78%)}
#stage{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cur{position:fixed;top:0;bottom:0;width:50.5%;z-index:19;background:linear-gradient(180deg,#071b34,#040e1d);transition:transform 1.9s cubic-bezier(.77,0,.18,1)}
.cur.l{left:0;border-right:1px solid var(--gold)}.cur.r{right:0;border-left:1px solid var(--gold)}
body.open .cur.l{transform:translateX(-101%)}body.open .cur.r{transform:translateX(101%)}
#stage .in{transition:opacity .9s,transform 1.6s}body.open #stage .in{opacity:0;transform:scale(1.06)}
#stage .logo{width:min(78vw,430px);opacity:0;filter:blur(14px);transform:scale(.92);animation:lg 3.2s .4s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes lg{to{opacity:1;filter:blur(0);transform:none}}
#stage .t{margin-top:56px;font-size:15px;color:var(--gold);opacity:0;animation:fi 2s 3s forwards}
#stage .h{margin-top:14px;font-size:14px;color:#d9d3c7;opacity:0;animation:fi 2s 3.8s forwards,pu 3.4s 6s infinite}
@keyframes fi{to{opacity:1}}@keyframes pu{50%{opacity:.35}}
main{position:relative;z-index:2;max-width:560px;margin:0 auto;padding:max(40px,env(safe-area-inset-top)) 22px 120px;visibility:hidden}
body.open main{visibility:visible}
.card{border:1px solid #e6b87355;padding:6px;border-radius:2px}
.card>div{border:1px solid #e6b87333;padding:44px 26px 40px;text-align:center;background:#06162b8c;backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px)}
.rv{opacity:0;transform:translateY(22px);filter:blur(6px);transition:opacity 1.8s ease,transform 1.8s ease,filter 1.8s ease}
.rv.in{opacity:1;transform:none;filter:none}
.mark{width:150px;margin:0 auto 18px;display:block}
.brand{font-size:22px;color:var(--ink)}.kick{font-size:13px;color:var(--ice);margin-top:10px}.tag{font-size:12px;color:var(--gold);margin-top:6px}
.orn{color:var(--gold);margin:26px 0 20px;font-size:18px}
h1{font-size:25px;font-weight:300;margin:0 0 30px;line-height:1.7}
.sal{font-size:14px;color:#cfc8ba}.name{font-size:28px;font-weight:400;color:var(--gold);margin:8px 0 34px;line-height:1.6;word-break:break-word}
.name:after{content:"";display:block;width:64px;height:1px;background:var(--gold);margin:14px auto 0;opacity:.6}
p{font-size:16px;line-height:2.25;margin:0 0 22px;color:#ebe5d8}
.det{margin:38px 0 28px;border-top:1px solid #e6b87344}
.det div{padding:20px 0;border-bottom:1px solid #e6b87322}.det small{display:block;font-size:12px;color:var(--ice);margin-bottom:8px;letter-spacing:.12em;direction:rtl}.det b{font-weight:400;font-size:17px;line-height:1.9;white-space:pre-line}
.close{font-size:17px;margin:34px 0 14px}.sign{font-size:20px;color:var(--gold)}
.rs{margin-top:34px;display:flex;flex-direction:column;gap:12px}
.rs button{font:inherit;font-size:15px;padding:15px;border:1px solid var(--gold);background:transparent;color:var(--ink);border-radius:2px;cursor:pointer;transition:background .3s,color .3s}
.rs button.y{background:var(--gold);color:#06162b}.rs button:hover,.rs button.sel{background:var(--gold);color:#06162b}
.rs .ok{font-size:14px;color:var(--ice);min-height:22px;margin-top:6px}
#ctl{position:fixed;z-index:30;left:14px;bottom:max(14px,env(safe-area-inset-bottom));display:flex;align-items:center;gap:10px;padding:6px 14px 6px 6px;border:1px solid #e6b87366;border-radius:40px;background:#06162bcc;backdrop-filter:blur(8px);opacity:0;pointer-events:none;transition:opacity 1s 2s;direction:ltr}
body.open #ctl{opacity:1;pointer-events:auto}
#ctl button{width:38px;height:38px;border-radius:50%;border:1px solid var(--gold);background:none;color:var(--gold);font-size:15px;cursor:pointer}
#ctl input{width:70px;accent-color:var(--gold)}
button:focus-visible,input:focus-visible{outline:2px solid var(--ice);outline-offset:3px}
@media(prefers-reduced-motion:reduce){*{animation-duration:.01s!important;transition-duration:.01s!important}.rv{opacity:1;transform:none;filter:none}}
</style></head><body>
<div class="bg">${photos.map(p => `<i style="background-image:url('${esc(p)}')"></i>`).join('')}</div>
<div class="cur l"></div><div class="cur r"></div>
<div id="stage" role="button" tabindex="0" aria-label="${esc(c.stage_title)}"><div class="in">
 <img class="logo" src="${esc(logo)}" alt="${esc(c.brand)}">
 <div class="t lat">${esc(c.stage_title)}</div><div class="h">${esc(c.stage_hint)}</div></div></div>
<audio id="aud" src="${esc(music)}" loop preload="none"></audio>
<main><div class="card"><div>
 <img class="mark rv" src="${esc(logo)}" alt="">
 <div class="brand lat rv">${esc(c.brand)}</div><div class="kick lat rv">${esc(c.kicker)}</div><div class="tag lat rv">${esc(c.tagline)}</div>
 <div class="orn rv">${esc(c.ornament)}</div>
 <h1 class="rv">${esc(c.heading)}</h1>
 <div class="sal rv">${esc(title)}</div><div class="name rv">${esc(guest.name)}</div>
 ${paras}
 <div class="det">
  <div class="rv"><small>${esc(c.date_label)}</small><b>${esc(event.date_text)}</b></div>
  <div class="rv"><small>${esc(c.time_label)}</small><b>${esc(event.time_text)}</b></div>
  <div class="rv"><small>${esc(c.loc_label)}</small><b>${esc(event.location)}</b></div>
 </div>
 <div class="close rv">${esc(c.closing)}</div><div class="sign lat rv">${esc(c.signoff)}</div>
 <div class="rs rv"><button class="y" data-s="confirmed">${esc(c.rsvp_yes)}</button><button data-s="declined">${esc(c.rsvp_no)}</button><div class="ok" id="ok" aria-live="polite"></div></div>
</div></div></main>
<div id="ctl"><button id="pp" aria-label="Music">❚❚</button><input id="vol" type="range" min="0" max="1" step=".05" value=".6" aria-label="Volume"></div>
<script>
var CFG=${cfg},A=document.getElementById('aud'),ctx,master,timer,mode='',on=false,vol=.6,step=0;
var bgs=[].slice.call(document.querySelectorAll('.bg i')),bi=0;bgs[0].classList.add('on');
setInterval(function(){bgs[bi].classList.remove('on');bi=(bi+1)%bgs.length;bgs[bi].classList.add('on')},7000);
var CH=[[146.83,220,293.66,369.99],[110,164.81,220,277.18],[123.47,185,246.94,293.66],[92.5,138.59,185,220],[98,146.83,196,246.94],[73.42,110,146.83,185],[98,146.83,196,246.94],[110,164.81,220,277.18]];
function note(f,t,d){var o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.2,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.1)}
function sched(){var c=CH[step++%8],t=ctx.currentTime+.05;for(var i=0;i<8;i++)note(c[i%4]*(i>3?2:1),t+i*.3,1.7);note(c[0]/2,t,3.2)}
function synth(){ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();master=master||ctx.createGain();master.gain.value=vol*.8;master.connect(ctx.destination);ctx.resume();sched();timer=setInterval(sched,2400);mode='syn';on=true;ui()}
function play(){if(mode==='syn')return synth();A.volume=vol;A.play().then(function(){mode='file';on=true;ui()}).catch(function(){synth()})}
function pause(){if(mode==='file')A.pause();else{clearInterval(timer);ctx&&ctx.suspend()}on=false;ui()}
function ui(){document.getElementById('pp').textContent=on?'❚❚':'▶'}
document.getElementById('pp').onclick=function(){on?pause():play()};
document.getElementById('vol').oninput=function(e){vol=+e.target.value;A.volume=vol;if(master)master.gain.value=vol*.8};
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15});
function open(){if(document.body.classList.contains('open'))return;document.body.classList.add('open');play();
 setTimeout(function(){document.getElementById('stage').style.display='none';document.querySelectorAll('.cur').forEach(function(x){x.style.display='none'})},2200);
 var d=0;document.querySelectorAll('.rv').forEach(function(el){el.style.transitionDelay=(d<8?1.2+d*.55:0)+'s';d++;io.observe(el)})}
var st=document.getElementById('stage');st.onclick=open;st.onkeydown=function(e){if(e.key==='Enter'||e.key===' ')open()};
var ok=document.getElementById('ok');
function mark(s){document.querySelectorAll('.rs button').forEach(function(b){b.classList.toggle('sel',b.dataset.s===s)});ok.textContent=s==='confirmed'?CFG.yes:s==='declined'?CFG.no:''}
mark(CFG.rsvp==='pending'?'':CFG.rsvp);
document.querySelectorAll('.rs button').forEach(function(b){b.onclick=function(){if(CFG.preview){mark(b.dataset.s);return}
 fetch('/api/rsvp/'+CFG.token,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:b.dataset.s})}).then(function(r){if(r.ok)mark(b.dataset.s);else ok.textContent='!'}).catch(function(){ok.textContent='!'})}});
</script></body></html>`;
}
module.exports = { render, esc };

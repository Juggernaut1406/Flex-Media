// ---- menu sounds, made here from plain tones: one little set per console theme
var sndLast=0;
function sndOn(){return localStorage.getItem("tf-menusound")!=="0"}
// move: pointing at something, open: choosing, back: leaving, hello: the theme itself
// every row is [kind, pitch, slides to, starts at, lasts, loudness, softer above]
const TS=(t,f,a,l,v,lp,to)=>[t,f,to||f,a,l,v,lp];
const THEME_SND={
 dreamcast:{move:[TS("sine",880,0,.07,.022,0,1050)],open:[TS("sine",560,0,.15,.08,0,1120),TS("sine",1120,.075,.28,.05,0,1320),TS("triangle",2240,.075,.16,.01)],back:[TS("sine",990,0,.17,.07,0,560),TS("sine",660,.07,.2,.045,0,400)],hello:[TS("sine",523,0,.5,.06,0,784),TS("sine",784,.22,.6,.06),TS("sine",1175,.42,.9,.05),TS("sine",1568,.62,1.3,.045)]},
 playstation:{move:[TS("triangle",1040,0,.035,.02,2600),["noise",2400,1500,0,.018,.03]],open:[["noise",1800,700,0,.03,.10],TS("triangle",523,.01,.42,.05,2400),TS("triangle",784,.05,.46,.04,2800),TS("sine",262,.01,.5,.05),TS("sine",2093,.1,.5,.010)],tab:[["noise",1500,650,0,.028,.10],TS("triangle",659,.008,.24,.045,2400),TS("sine",1319,.03,.26,.014)],back:[["noise",1200,420,0,.035,.10],TS("triangle",523,.01,.24,.05,1700,392),TS("sine",196,.01,.3,.05,0,147)],launch:[TS("sine",65,0,1.5,.12),TS("triangle",262,0,1.3,.045,1300),TS("triangle",392,.14,1.2,.045,1800),TS("triangle",587,.28,1.2,.04,2400),TS("sine",1568,.5,1,.014),TS("sine",2349,.62,.9,.008)],hello:[["noise",120,900,0,1.6,.05],TS("sine",55,0,2.8,.14),TS("sine",110,.1,2.6,.07),TS("sawtooth",165,.5,2.1,.018,700),TS("triangle",330,.8,1.9,.045,1500),TS("triangle",494,1.1,1.7,.04,2000),TS("triangle",659,1.35,1.6,.035,2600),TS("sine",1976,1.6,1.5,.012),TS("sine",2637,1.75,1.4,.008)]},
 gamecube:{move:[TS("triangle",1319,0,.05,.02,5000)],open:[TS("triangle",784,0,.1,.055,5000),TS("triangle",1047,.055,.1,.05,5000),TS("triangle",1568,.11,.26,.045,6000)],back:[TS("triangle",988,0,.11,.05,4000),TS("triangle",659,.07,.18,.055,4000)],hello:[TS("triangle",523,0,.12,.05,5000),TS("triangle",659,.13,.12,.05,5000),TS("triangle",784,.26,.12,.05,5000),TS("triangle",1047,.39,.12,.05,5000),TS("sine",131,.56,.7,.12),TS("triangle",1568,.56,.8,.05,6000)]},
 nes:{move:[TS("square",988,0,.035,.012,3500)],open:[TS("square",659,0,.055,.03,4000),TS("square",1319,.055,.16,.03,4000)],back:[TS("square",523,0,.06,.03,3500),TS("square",330,.06,.13,.03,3000)],hello:[TS("square",392,0,.09,.03,4000),TS("square",523,.1,.09,.03,4000),TS("square",784,.2,.09,.03,4000),TS("square",1047,.3,.4,.03,4000),TS("triangle",131,0,.6,.08)]},
 snes:{move:[TS("triangle",1047,0,.05,.022,3000)],open:[TS("triangle",523,0,.16,.05,3000),TS("triangle",784,.05,.16,.045,3000),TS("triangle",1047,.1,.3,.045,3500)],back:[TS("triangle",784,0,.12,.05,2600),TS("triangle",523,.06,.2,.05,2200)],hello:[TS("triangle",262,0,1.2,.06,1800),TS("triangle",392,.12,1.1,.05,2400),TS("triangle",523,.24,1.1,.05,2800),TS("triangle",880,.42,1.1,.045,3500)]},
 n64:{move:[TS("sine",698,0,.05,.028)],open:[TS("triangle",349,0,.12,.06,2400),TS("triangle",523,.06,.12,.05,2800),TS("sine",1047,.12,.3,.04)],back:[TS("triangle",523,0,.1,.05,2200),TS("triangle",349,.06,.2,.055,1800)],hello:[TS("triangle",175,0,1.2,.07,1200),TS("triangle",349,.15,.5,.05,2400),TS("triangle",440,.3,.5,.05,2600),TS("triangle",523,.45,.5,.05,2800),TS("triangle",698,.6,1,.05,3200)]},
 wii:{move:[TS("sine",1568,0,.045,.016)],open:[TS("sine",1047,0,.14,.05),TS("sine",1319,.05,.14,.045),TS("sine",1568,.1,.34,.045)],back:[TS("sine",1319,0,.12,.045),TS("sine",988,.06,.24,.045)],hello:[TS("sine",523,0,1,.045),TS("sine",784,.18,1,.04),TS("sine",988,.36,1,.04),TS("sine",1319,.54,1.2,.035)]},
 switch:{move:[["noise",3600,2600,0,.02,.03]],open:[["noise",3400,1900,0,.035,.16],["sine",520,260,0,.06,.12],TS("sine",1760,.03,.16,.028)],back:[["noise",2200,1200,0,.04,.12],["sine",380,190,0,.08,.10]],hello:[["noise",3400,1900,0,.035,.16],["sine",520,260,0,.06,.12],["noise",3400,1900,.14,.035,.2],["sine",620,280,.14,.07,.15],TS("sine",1760,.2,.4,.035)]},
 switch2:{move:[["noise",3000,2100,0,.02,.03]],open:[["noise",2700,1500,0,.04,.15],["sine",430,215,0,.07,.13],TS("sine",2093,.035,.2,.024),TS("sine",1568,.035,.2,.02)],back:[["noise",1900,1000,0,.045,.12],["sine",330,165,0,.09,.11]],hello:[["sine",220,440,0,.5,.07],["noise",2700,1500,.45,.04,.2],["sine",430,200,.45,.09,.17],TS("sine",1568,.5,.5,.03),TS("sine",2093,.58,.6,.028)]},
 gb:{move:[TS("square",1568,0,.025,.01,4200)],open:[TS("square",1047,0,.05,.03,5000),TS("square",2093,.05,.2,.028,5000)],back:[TS("square",1047,0,.05,.028,4500),TS("square",698,.05,.12,.028,4000)],hello:[TS("square",1047,0,.08,.035,5000),TS("square",2093,.09,.7,.035,5500)]},
 gbc:{move:[TS("square",1760,0,.025,.01,4600)],open:[TS("square",1175,0,.045,.026,5000),TS("square",1760,.045,.045,.026,5000),TS("square",2349,.09,.18,.024,5200)],back:[TS("square",1760,0,.045,.026,4600),TS("square",1175,.05,.13,.026,4200)],hello:[TS("square",784,0,.07,.026,5000),TS("square",988,.08,.07,.026,5000),TS("square",1175,.16,.07,.026,5000),TS("square",1568,.24,.07,.026,5000),TS("square",2349,.34,.6,.028,5500)]},
 gba:{move:[TS("triangle",1397,0,.04,.022,4500)],open:[TS("triangle",698,0,.09,.05,4500),TS("triangle",1047,.05,.09,.045,4500),TS("square",1397,.1,.22,.012,3500)],back:[TS("triangle",1047,0,.09,.045,4000),TS("triangle",622,.06,.18,.05,3500)],hello:[TS("triangle",349,0,.9,.05,3000),TS("triangle",523,.14,.8,.045,3400),TS("triangle",698,.28,.8,.045,3800),TS("triangle",880,.42,.8,.04,4200),TS("sine",1760,.6,.9,.03)]},
 ds:{move:[TS("sine",1976,0,.03,.016)],open:[["noise",4200,3000,0,.015,.06],TS("sine",1319,0,.1,.05),TS("sine",1976,.05,.26,.04)],back:[TS("sine",1568,0,.09,.045),TS("sine",1047,.05,.2,.045)],hello:[TS("sine",1047,0,.6,.05),TS("sine",1568,.22,1.1,.055)]},
 n3ds:{move:[TS("sine",1760,0,.035,.016)],open:[TS("sine",880,0,.09,.045),TS("sine",1319,.04,.09,.04),TS("sine",2217,.08,.28,.03)],back:[TS("sine",1319,0,.1,.04),TS("sine",880,.05,.22,.045)],hello:[TS("sine",880,0,.5,.045),TS("sine",1109,.14,.5,.04),TS("sine",1319,.28,.5,.04),TS("sine",2217,.44,1,.03)]},
 genesis:{move:[TS("sawtooth",440,0,.035,.012,1800)],open:[TS("sawtooth",220,0,.09,.035,1800),TS("sawtooth",440,.05,.09,.03,2400),TS("square",880,.1,.2,.016,3000)],back:[TS("sawtooth",330,0,.1,.035,1500,220),TS("sawtooth",165,.06,.2,.035,1100)],hello:[TS("sawtooth",110,0,.9,.045,900),TS("sawtooth",220,.1,.2,.03,1800),TS("sawtooth",277,.25,.2,.03,2000),TS("sawtooth",330,.4,.2,.03,2200),TS("sawtooth",440,.55,.8,.032,2600)]},
 gamegear:{move:[TS("square",1175,0,.028,.011,3800)],open:[TS("square",587,0,.05,.028,3800),TS("square",880,.05,.05,.028,4200),TS("square",1175,.1,.18,.026,4600)],back:[TS("square",880,0,.05,.026,3600),TS("square",440,.055,.15,.028,3000)],hello:[TS("square",294,0,.08,.028,3400),TS("square",440,.09,.08,.028,3800),TS("square",587,.18,.08,.028,4200),TS("square",880,.27,.55,.028,4600)]},
 saturn:{move:[TS("sine",587,0,.06,.026)],open:[["noise",2600,5200,0,.16,.022],TS("triangle",440,0,.2,.05,2600),TS("sine",1319,.07,.36,.035)],back:[["noise",4200,1600,0,.16,.02],TS("triangle",440,0,.2,.05,2000,294)],hello:[["noise",900,6000,0,.8,.05],TS("sine",110,.5,1.5,.1),TS("triangle",330,.6,1.3,.045,2200),TS("sine",880,.75,1.3,.035),TS("sine",1319,.9,1.3,.025)]},
 ps2:{move:[TS("sine",330,0,.09,.03),TS("sine",1320,0,.05,.006)],open:[TS("sine",220,0,.5,.07),TS("sine",660,.03,.4,.035),TS("sine",1760,.08,.5,.014)],back:[TS("sine",294,0,.35,.06,0,196),TS("sine",880,0,.2,.012,0,587)],hello:[TS("sine",65,0,2.2,.14),["noise",300,1400,0,1.3,.035],TS("sine",196,.5,1.8,.05),TS("sine",784,.9,1.5,.02),TS("sine",1175,1.1,1.4,.016)]},
 psp:{move:[TS("sine",2489,0,.022,.016),["noise",5200,3800,0,.012,.02]],open:[TS("sine",1245,0,.08,.035),TS("sine",1865,.045,.34,.032),TS("sine",3729,.05,.2,.005)],tab:[TS("sine",1661,0,.05,.026),["noise",4800,3000,0,.02,.03]],back:[TS("sine",1865,0,.07,.03),TS("sine",1109,.045,.26,.034)],launch:[["noise",700,3800,0,.7,.03],TS("sine",622,0,.7,.045),TS("sine",932,.12,.8,.04),TS("sine",1397,.24,.9,.03)],hello:[["noise",300,2600,0,1.5,.04],TS("sine",233,0,2.2,.05),TS("sine",349,.2,2.1,.045),TS("sine",523,.4,2,.04),TS("sine",784,.62,1.9,.032),TS("sine",1568,.85,1.8,.012)]},
 vita:{move:[TS("sine",1175,0,.05,.018,0,1568)],open:[TS("sine",587,0,.09,.05,0,1319),TS("sine",1760,.07,.3,.026),TS("sine",2637,.1,.26,.010)],tab:[TS("sine",784,0,.075,.042,0,1480),TS("sine",1976,.05,.18,.014)],back:[TS("sine",1319,0,.1,.045,0,587),TS("sine",440,.07,.18,.03)],launch:[TS("sine",440,0,.1,.05,0,988),TS("sine",587,.1,.1,.05,0,1319),TS("sine",1175,.2,.7,.035),TS("sine",1760,.26,.8,.025),TS("sine",2349,.32,.8,.014)],hello:[TS("sine",392,0,.12,.045,0,880),TS("sine",523,.16,.12,.045,0,1175),TS("sine",294,.3,1.8,.05),TS("sine",440,.36,1.7,.045),TS("sine",740,.44,1.7,.036),TS("sine",1109,.54,1.6,.026),TS("sine",2217,.7,1.4,.010)]},
 xbox:{move:[["noise",900,420,0,.05,.06],TS("sine",147,0,.08,.05,0,110)],open:[["noise",240,1900,0,.10,.09],TS("sine",73,0,.45,.16,0,55),TS("sawtooth",147,.02,.36,.022,620),TS("triangle",587,.07,.32,.022,1500)],tab:[["noise",380,1300,0,.07,.08],TS("sine",98,0,.24,.13,0,73),TS("triangle",440,.03,.18,.022,1300)],back:[["noise",1500,200,0,.14,.08],TS("sine",110,0,.34,.14,0,49)],launch:[["noise",120,2600,0,.9,.10],TS("sine",41,0,1.5,.20,0,65),TS("sawtooth",82,.3,1.2,.03,500),TS("sine",52,.85,.9,.20),TS("triangle",392,.9,.8,.03,1100)],hello:[["noise",90,1700,0,1.5,.10],TS("sine",36,0,1.7,.20,0,73),TS("sawtooth",73,.5,1.9,.03,420),["noise",2600,160,1.45,.5,.12],TS("sine",49,1.45,1.5,.22,0,41),TS("triangle",294,1.5,1.3,.04,900),TS("triangle",440,1.55,1.3,.03,1100)]},
 xbox360:{move:[TS("triangle",1319,0,.03,.018,3200)],open:[TS("triangle",784,0,.09,.05,3200),TS("triangle",1175,.055,.3,.042,3600),TS("sine",2349,.06,.22,.009)],tab:[["noise",500,4600,0,.15,.10],["noise",4600,900,.13,.17,.06],TS("sine",175,.02,.22,.07,0,110),TS("triangle",880,.2,.2,.022,2600)],back:[TS("triangle",1175,0,.08,.045,3000),TS("triangle",698,.055,.24,.045,2600)],launch:[["noise",400,5200,0,.34,.08],TS("sine",110,.05,.9,.10),TS("triangle",587,.24,.8,.045,2600),TS("triangle",880,.3,.8,.04,3000),TS("sine",1760,.38,.8,.014)],hello:[["noise",300,5600,0,.55,.10],["noise",5600,700,.5,.5,.06],TS("sine",98,.35,1.9,.13),TS("triangle",392,.5,1.6,.045,2000),TS("triangle",587,.58,1.6,.04,2400),TS("triangle",880,.68,1.6,.034,3000),TS("sine",1760,.82,1.5,.012)]},
 arcade:{move:[TS("square",1319,0,.03,.011,4200)],open:[TS("square",988,0,.08,.03,5000),TS("square",1319,.08,.32,.03,5000)],back:[TS("square",660,0,.16,.028,3200,220)],hello:[TS("square",988,0,.08,.03,5000),TS("square",1319,.08,.28,.03,5000),TS("square",1047,.42,.07,.026,5000),TS("square",1319,.5,.07,.026,5000),TS("square",1568,.58,.07,.026,5000),TS("square",2093,.66,.45,.028,5500)]}
};
// the consoles' own menu sounds, when they are here; decoded ahead of time so a press is heard at once
const REAL_SND={};
// these have their own set, made for them above
const OWN_SND=["playstation","psp","vita","xbox","xbox360"];
function realLoad(th){
  if(!THEME_SND[th]||OWN_SND.includes(th))return Promise.resolve();
  const have=REAL_SND[th];if(have)return have.ready;
  const set=REAL_SND[th]={},dec=new OfflineAudioContext(2,1,44100);
  return set.ready=fetch("/uisnd/"+th).then(r=>r.json()).then(names=>Promise.all((Array.isArray(names)?names:[]).map(k=>
    fetch("/uisnd/"+th+"/"+k).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>dec.decodeAudioData(b)).then(b=>{set[k]=b}).catch(()=>{})))).catch(()=>{delete REAL_SND[th]});
}
const SND_NEXT={tab:"open",on:"open",off:"back",launch:"open",back:"open"};
function realPlay(buf){
  try{goCtx=goCtx||new (window.AudioContext||window.webkitAudioContext)();if(goCtx.state==="suspended")goCtx.resume();const s=goCtx.createBufferSource();s.buffer=buf;s.connect(goCtx.destination);s.start()}catch(e){}
}
function uiSound(what){
  const th=document.documentElement.dataset.theme,set=THEME_SND[th];
  if(!set||!sndOn()||$("goIn"))return;
  for(const v of document.querySelectorAll("video,audio"))if(!v.paused&&!v.muted&&v.volume>0)return;
  const now=performance.now(),small=what==="move"||what==="type";if(what!=="hello"&&now-sndLast<(small?70:what==="pop"?300:40))return;
  // a browser only allows sound after the first click
  if(small&&!goCtx)return;
  const real=REAL_SND[th]||{},buf=real[what]||(what in SND_NEXT?real[SND_NEXT[what]]||real.open:null);
  if(buf){sndLast=now;realPlay(buf);return}
  // a console with its own sounds stays silent where the real one is silent
  if(real.open||what==="type"||what==="pop")return;
  sndLast=now;goTones(set[what]||set[SND_NEXT[what]]||set.open,{psp:2,vita:1.6,xbox360:1.6,xbox:.8}[th]||1);
}
document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("button,.card,.systile,a,summary,label");if(!b||b.disabled)return;
  if(b.closest("#themes"))return;   // a theme says its own hello
  if(b.matches("label")||b.closest("label"))return;   // a tick box is heard when it changes
  const t=(b.className&&b.className.baseVal===undefined?b.className:"")+" "+b.id+" "+(b.getAttribute("aria-label")||"");
  uiSound(/back|close/i.test(t)?"back":b.matches("nav button,.sidefoot button,.settabs button,.mtabs button,.sortpills button")?"tab":b.tagName==="BUTTON"&&/^\s*(\u25b6\s*)?(play|resume|watch now|start game)\b/i.test(b.textContent)?"launch":"open");
},true);
document.addEventListener("change",e=>{const b=e.target;if(b.id!=="menuSnd"&&b.matches&&b.matches("input[type=checkbox],input[type=radio]"))uiSound(b.checked?"on":"off")},true);
document.addEventListener("keydown",e=>{const b=e.target;if(b.matches&&b.matches("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=password]),textarea")&&(e.key.length===1||e.key==="Backspace")&&!e.ctrlKey&&!e.metaKey)uiSound("type")},true);
let sndOver=null;
document.addEventListener("pointerover",e=>{
  const th=document.documentElement.dataset.theme,b=e.target.closest&&e.target.closest("nav button,.sidefoot button,.settabs button,.mtabs button,.sortpills button,.systile"+((REAL_SND[th]||{}).move?",.card":""));
  if(b!==sndOver){sndOver=b;if(b)uiSound("move")}
},true);
realLoad(document.documentElement.dataset.theme);

function _lumOf(col){
  let r=0,g=0,b=0;const s=String(col||"").trim();
  if(s.startsWith("#")){const h=s.slice(1);
    if(h.length===3){r=parseInt(h[0]+h[0],16);g=parseInt(h[1]+h[1],16);b=parseInt(h[2]+h[2],16)}
    else{r=parseInt(h.substr(0,2),16);g=parseInt(h.substr(2,2),16);b=parseInt(h.substr(4,2),16)}}
  else{const m=s.match(/(\d+(\.\d+)?)/g);if(m&&m.length>=3){r=+m[0];g=+m[1];b=+m[2]}else return 0}
  const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};
  return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b);
}
function contrastFor(col){return _lumOf(col)>0.45?"#14161a":"#f4f6f9"}
function applyCustomColors(){
  const cc=(APP_CONFIG&&APP_CONFIG.custom_colors)||{};
  const parts=cc.parts||{},secs=cc.sections||{};
  const root=document.documentElement;
  const pmap={accent:"--accent",main_bg:"--bg",sidebar_bg:"--bg2",card_bg:"--card"};
  for(const k in pmap){if(parts[k])root.style.setProperty(pmap[k],parts[k]);else root.style.removeProperty(pmap[k]);}
  if(parts.accent)root.style.setProperty("--onaccent",contrastFor(parts.accent));
  else root.style.removeProperty("--onaccent");
  if(parts.main_bg){const fg=contrastFor(parts.main_bg);
    root.style.setProperty("--text",fg);
    root.style.setProperty("--muted",fg==="#14161a"?"#55565e":"#a7a9b3");}
  else{root.style.removeProperty("--text");root.style.removeProperty("--muted");}
  if(parts.sidebar_bg){const fg=contrastFor(parts.sidebar_bg);
    root.style.setProperty("--sidefg",fg==="#14161a"?"#55565e":"#a7a9b3");
    root.style.setProperty("--sidefg2",fg);}
  else{root.style.removeProperty("--sidefg");root.style.removeProperty("--sidefg2");}
  NAV.forEach(([k])=>{const c=secs[k];
    if(c){root.style.setProperty("--sec-"+k,c);root.style.setProperty("--secfg-"+k,contrastFor(c));}
    else{root.style.removeProperty("--sec-"+k);root.style.removeProperty("--secfg-"+k);}});
  const card=getComputedStyle(root).getPropertyValue("--card").trim();
  if(card)root.style.setProperty("--iconfg",contrastFor(card));
  if(parts.card_bg)root.style.setProperty("--cardfg",contrastFor(parts.card_bg));
  else root.style.removeProperty("--cardfg");
}
let APP_CONFIG={};
setTheme(localStorage.getItem("tf-theme")||"graphite",false);
document.body.dataset.subsize=localStorage.getItem("tf-sub-size")||"medium";
let SECTIONS={};
function sectionOn(k){return SECTIONS[k]!==false}
fetch("/api/config").then(r=>r.json()).then(c=>{APP_CONFIG=c;
  if(c.sections)SECTIONS=c.sections;
  if(c.hide_doubles===false&&LIB.allGames){applyDoubles();renderNav();if(view==="home")renderHome();else if(view==="games")renderLibrary()}
  if(c.theme&&!localStorage.getItem("tf-theme"))setTheme(c.theme,false);
  if(typeof c.tv_muted==="boolean")localStorage.setItem("tf-tv-muted",c.tv_muted?"1":"0");
  if(c.tv_banner_seconds)localStorage.setItem("tf-tv-banner",c.tv_banner_seconds);
  applyCustomColors();
  if(c.game_tile_size)applyTileSize(c.game_tile_size,false);
}).catch(()=>{});
function initials(title){return title.replace(/^the /i,"").split(/[^A-Za-z0-9]+/).filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase()||"TF"}
const CASE_STYLES=[
 [/playstation 2|ps2/i,"#0d1b3e","#2f6bff","PS2"],[/playstation 3|ps3/i,"#101114","#3d434f","PS3"],
 [/playstation portable|psp/i,"#101114","#2c313a","PSP"],[/playstation vita/i,"#1d4ed8","#7cc4ff","VITA"],
 [/playstation 4/i,"#0d3f8c","#3b82e6","PS4"],[/playstation 5/i,"#12489a","#e8edf5","PS5"],[/playstation/i,"#17181d","#4b5563","PS"],[/xbox 360/i,"#14532d","#52b043","X360"],
 [/xbox/i,"#0c3d17","#107c10","XBOX"],[/gamecube/i,"#232a6b","#5b6cff","GC"],
 [/wii u/i,"#0b4f8a","#35a7e8","Wii U"],[/wii/i,"#d7dde6","#f4f7fb","Wii"],
 [/switch 2/i,"#8f1020","#e60012","SWITCH 2"],[/switch/i,"#8f1020","#e60012","SWITCH"],[/3ds/i,"#8f1020","#e60012","3DS"],
 [/nintendo ds|\bds\b/i,"#c9d1dc","#f4f7fb","DS"],[/game boy advance|gba/i,"#27356e","#5b7cff","GBA"],
 [/game boy/i,"#3f4756","#9aa7ba","GB"],[/nintendo 64|n64/i,"#1c1d22","#c8102e","N64"],
 [/super nintendo|snes/i,"#4b4f57","#a7adb8","SNES"],[/nintendo entertainment|\bnes\b|famicom/i,"#3a3d44","#c8102e","NES"],
 [/dreamcast/i,"#f4f6f8","#ff7a1a","DC"],[/saturn/i,"#101827","#2f6bff","SATURN"],
 [/genesis|mega drive/i,"#0e0f12","#e8e8ec","GENESIS"],[/master system/i,"#7a1020","#e0233c","SMS"],
 [/game gear/i,"#101114","#2f6bff","GG"],[/sega cd/i,"#101114","#7cc4ff","SEGA CD"],
 [/32x/i,"#3d0d12","#c8102e","32X"],[/arcade|mame|naomi|atomiswave/i,"#17130a","#d9a441","ARCADE"],
 [/atari/i,"#3a2410","#e07b2a","ATARI"],[/neo geo/i,"#101114","#d9a441","NEO GEO"],
 [/turbografx|pc engine/i,"#101114","#e07b2a","TG-16"],[/commodore|amiga/i,"#1d2b53","#5b7cff","C64"]];
const BOX_ASPECTS=[
 [/sega cd|saturn/i,.55],[/playstation portable|psp/i,.59],[/switch/i,.60],
 [/playstation vita/i,.66],[/playstation 3|ps3/i,.80],
 [/nintendo ds|3ds/i,.89],[/dreamcast|playstation(?!\s*[2345]| portable| vita)/i,1.0],
 [/game boy|game gear|virtual boy/i,.98],
 [/super nintendo|snes|nintendo 64|n64/i,1.38],
 [/arcade|mame|naomi|atomiswave|pinball/i,.78]];
function boxAspect(system){
  for(const [re,ar] of BOX_ASPECTS)if(re.test(system||""))return ar;
  return .72;
}
function caseStyle(system){
  for(const [re,spine,spine2,label] of CASE_STYLES)
    if(re.test(system||""))return{spine,spine2,label,ar:boxAspect(system)};
  return{spine:"#17181d",spine2:"#3a3b42",ar:boxAspect(system),
    label:(system||"GAME").slice(0,8).toUpperCase()};
}
function fitBoxArt(img){
  if(!img.naturalWidth||!img.naturalHeight)return;
  const ar=Math.min(1.8,Math.max(.42,img.naturalWidth/img.naturalHeight));
  const box=img.closest(".gamebox");
  if(box)box.style.setProperty("--ar",ar.toFixed(4));
}
function gameBoxHTML(item,overlay=true){
  const c=caseStyle(item.system);
  return `<div class="poster gamebox" style="--spine:${c.spine};--spine2:${c.spine2};--ar:.75"><div class="box3d">`+
    `<div class="boxspine"><span>${esc(item.title)}</span><i>${esc(c.label)}</i>${discCase(item)?`<img loading="lazy" src="/jewel/spine/${item.id}" alt="" onerror="this.remove()">`:""}</div>`+
    `<div class="boxfront"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div>`+
    `<img loading="lazy" src="${discCase(item)?"/jewel/front/":"/poster/"}${item.id}" alt="" onload="fitBoxArt(this)" onerror="this.remove()">`+
    (overlay?`<div class="playov"><span>▶</span></div>`:"")+`</div><div class="boxtop"></div></div></div>`;
}
function caseType(system){
  const s=system||"";
  if(/arcade/i.test(s))return null;
  if(/playstation 2/i.test(s))return{cls:"kc-ps2",media:"disc",label:"PS2"};
  if(/playstation 3/i.test(s))return{cls:"kc-ps3",media:"disc",label:"PS3"};
  if(/playstation portable|\bpsp\b/i.test(s))return{cls:"kc-psp",media:"umd",label:"PSP"};
  if(/vita/i.test(s))return{cls:"kc-vita",media:"vita",label:"VITA"};
  if(/playstation/i.test(s))return{cls:"kc-ps1",media:"disc",label:"PLAYSTATION"};
  if(/gamecube/i.test(s))return{cls:"kc-gc",media:"minidisc",label:"GAMECUBE"};
  if(/xbox 360/i.test(s))return{cls:"kc-x360",media:"disc",label:"XBOX 360"};
  if(/xbox/i.test(s))return{cls:"kc-xbox",media:"disc",label:"XBOX"};
  if(/wii/i.test(s))return{cls:"kc-wii",media:"disc",label:"Wii"};
  if(/dreamcast/i.test(s))return{cls:"kc-dc",media:"disc",label:"DREAMCAST"};
  if(/saturn/i.test(s))return{cls:"kc-saturn",media:"disc",label:"SATURN"};
  if(/genesis|mega drive/i.test(s))return{cls:"kc-genesis",media:"genesis",label:"GENESIS"};
  if(/super nintendo/i.test(s))return{cls:"kc-snes",media:"snes",label:"SNES"};
  if(/nintendo entertainment/i.test(s))return{cls:"kc-nes",media:"nes",label:"NES"};
  if(/nintendo 64/i.test(s))return{cls:"kc-n64",media:"n64",label:"N64"};
  if(/game boy advance/i.test(s))return{cls:"kc-gba",media:"gba",label:"GBA"};
  if(/game boy color/i.test(s))return{cls:"kc-gb",media:"gbc",label:"GBC"};
  if(/game boy/i.test(s))return{cls:"kc-gb",media:"gb",label:"GAME BOY"};
  if(/3ds/i.test(s))return{cls:"kc-n3ds",media:"n3ds",label:"3DS"};
  if(/nintendo ds/i.test(s))return{cls:"kc-ds",media:"ds",label:"DS"};
  if(/switch/i.test(s))return{cls:"kc-switch",media:"switch",label:"SWITCH"};
  if(/game gear/i.test(s))return{cls:"kc-gg",media:"gg",label:"GAME GEAR"};
  return{cls:"kc-generic",media:"genesis",label:"GAME"};
}
const CASE_INTERIORS={"PlayStation 2":{tray:"int-ps2-tray",lid:"int-ps2-lid",dx:"51%",dy:"63%",dw:"88%"},"Wii":{tray:"int-wii-tray",lid:"int-wii-lid",dx:"49.8%",dy:"49.1%",dw:"79.4%"},"Xbox":{tray:"int-dvd-tray",lid:"int-dvd-lid",dx:"46.1%",dy:"47.8%",dw:"88%"},"PlayStation":{tray:"int-jewel-tray",dx:"53.2%",dy:"51.6%",dw:"81%"},"Sega Dreamcast":{tray:"int-jewel-tray",dx:"53.2%",dy:"51.6%",dw:"81%"},"Sega Genesis":{tray:"int-gen-tray",lid:"int-gen-lid",cx:"40.7%",cy:"51.0%",cw:"53.4%"}};
function caseMediaHTML(item,ct,io){
  if(item.cart){
    const cp=(io&&io.cw)?` style="position:absolute;left:${io.cx};top:${io.cy};transform:translate(-50%,-50%);width:${io.cw}"`:"";
    return `<div class="kc-photowrap"${cp}><img class="kc-photo" loading="lazy" src="/cartart/${item.id}" alt="" onerror="this.parentNode.classList.add('kc-nophoto')"></div>`;
  }
  const artFor=sid=>`<img class="kc-art" loading="lazy" src="/labelart/${sid}" alt="" onerror="this.onerror=null;this.src='/poster/${sid}'">`;
  const art=item.label?artFor(item.id):`<img class="kc-art" loading="lazy" src="/poster/${item.id}" alt="" onerror="this.remove()">`;
  if(ct.media==="disc"||ct.media==="minidisc"){
    if(item.discs>1&&Array.isArray(item.discset)&&item.discset.length>1){
      const layers=item.discset.map((sid,i)=>{
        const last=i===item.discset.length-1;
        const disc=`<div class="kc-discwrap${ct.media==="minidisc"?" mini":""}"><div class="kc-media">${artFor(sid)}<i class="kc-hole"></i></div></div>`;
        return `<div class="kc-mlayer${last?"":" kc-mflip"}" style="z-index:${20-i}${last?"":`;--z:${i};transition-delay:${(0.6+0.9*i).toFixed(1)}s`}">${disc}<span class="kc-dtag">DISC ${(item.discnums&&item.discnums[i]!=null)?item.discnums[i]:i+1}</span></div>`;
      }).join("");
      return `<div class="kc-mdisc">${layers}</div>`;
    }
    const pos=io?` style="position:absolute;left:${io.dx};top:${io.dy};transform:translate(-50%,-50%);width:${io.dw}"`:"";
    return `<div class="kc-discwrap${ct.media==="minidisc"?" mini":""}"${pos}><div class="kc-media">${art}<i class="kc-hole"></i></div></div>`;
  }
  if(ct.media==="umd")
    return `<div class="kc-umdshell"><div class="kc-media">${art}<i class="kc-hole"></i></div></div>`;
  if(["ds","n3ds","switch","vita"].includes(ct.media))
    return `<div class="kc-card kc-card-${ct.media}"><div class="kc-media">${art}</div></div>`;
  return `<div class="kc-cart kc-cart-${ct.media}"><div class="kc-media">${art}</div></div>`;
}
function gameCaseHTML(item,ct){
  const c=caseStyle(item.system);
  const io=CASE_INTERIORS[item.system]||null;
  return `<div class="poster gamebox kc ${ct.cls}" style="--spine:${c.spine};--spine2:${c.spine2};--ar:.75">`+
    `<div class="kc-stage"><div class="kc-shadow"></div><div class="kc-tray${io?" kc-phototray":""}"${io?` style="background-image:url(/caseart/${io.tray})"`:""}>${caseMediaHTML(item,ct,io)}<span class="kc-traylabel">${esc(ct.label)}</span></div>`+
    `<div class="kc-lid"><div class="kc-lidfront"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div>`+
    `<img loading="lazy" src="/poster/${item.id}" alt="" onload="fitBoxArt(this)" onerror="this.remove()"></div>`+
    `<div class="kc-lidback${io&&io.lid?" kc-lidphoto":""}"${io&&io.lid?` style="background-image:url(/caseart/${io.lid})"`:""}><span>${esc(item.title)}</span></div></div></div>`+
    `<div class="playov"><span>▶</span></div></div>`;
}
const DBL_TAG_POS=[[38,80],[86,76],[24,10],[30,4],[44,2]];
function dblCaseHTML(item){
  const items=(item.disc_items&&item.disc_items.length)?item.disc_items:item.discset.map((sid,i)=>({n:(item.discnums&&item.discnums[i])||i+1,id:sid}));
  const tags=items.map(d=>{const p=DBL_TAG_POS[Math.min(Math.max(d.n-1,0),DBL_TAG_POS.length-1)];return `<span class="kc-dtag" style="left:${p[0]}%;top:${p[1]}%">DISC ${d.n}</span>`}).join("");
  return `<div class="poster gamebox kc-dbl" style="--ar:2.357"><img class="kc-dblimg" loading="lazy" src="/casephoto/dbl/${item.id}" alt="" onerror="this.remove()">${tags}<div class="playov"><span>\u25b6</span></div></div>`;
}
function photoCaseHTML(item,kind,bg,tag,frontSrc){
  return `<div class="poster mvcase mv-dvd"><div class="mv-inside" style="background:${bg}"><img class="mv-photoimg" loading="lazy" src="/casephoto/${kind}/${item.id}" alt="" onerror="this.remove()"><span class="mv-tag">${tag}</span></div><div class="mv-front"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div><img loading="lazy" src="${frontSrc||("/poster/"+item.id)}" alt="" onerror="this.remove()"><div class="playov"><span>▶</span></div></div></div>`;
}
// The plastic each cartridge came in where it was not the usual one. The N64
// list is Micro-64's list of every coloured North American cartridge.
const SHELL={gold:"#d9a62e",silver:"#c3c8d0",yellow:"#ffcf1a",red:"#d5202c",blue:"#2b57c4",green:"#3f9a45",black:"#33343a",pink:"#f7a3c4"};
const SHELLS={
 "Nintendo 64":[[/world is not enough|bass ?masters 2000|hydro thunder|madden nfl 2001|tony hawk'?s? pro skater$|wcw backstage/,"blue"],
  [/all-star baseball 2001|supercross 2000|nba jam 2000|quarterback club 2001|rocket\b.*wheels|^spider-man/,"red"],
  [/army men - (?:air combat|sarge'?s heroes 2)|global assault|rayman 2/,"green"],
  [/donkey kong 64|earthworm jim 3d|tony hawk'?s? pro skater 2/,"yellow"],
  [/majora|ocarina|pokemon stadium 2/,"gold"],
  [/aidyn|armorines|batman beyond|battlezone|ecw.*hardcore|fighter.?s? destiny 2|madden nfl 2002|nuclear strike|lightspeed rescue|rally challenge|road rash|rugrats in paris|scooby|rainbow six|tony hawk'?s? pro skater 3|turok 2|turok 3|rage wars|no mercy|wrestlemania 2000/,"black"]],
 "Game Boy":[[/^pokemon.*\bred\b/,"red"],[/^pokemon.*\bblue\b/,"blue"],[/^pokemon.*yellow|donkey kong land/,"yellow"]],
 "Game Boy Color":[[/^pokemon.*yellow/,"yellow"],[/^pokemon.*\bgold\b/,"gold"],[/^pokemon.*silver/,"silver"]],
 "Game Boy Advance":[[/^pokemon(?!.*pinball).*ruby/,"red"],[/^pokemon(?!.*pinball).*sapphire/,"blue"],[/^pokemon.*(?:emerald|leaf ?green)/,"green"],[/^pokemon.*fire ?red/,"red"]],
 "Super Nintendo":[[/^doom$|maximum carnage/,"red"],[/^killer instinct$/,"black"]],
 "Sega Genesis":[[/maximum carnage/,"red"]],
 "Nintendo Entertainment System":[[/^legend of zelda|^zelda ii/,"gold"]]};
function cartShell(item){
  const t=String(item.title||"").toLowerCase().replace(/\u00e9/g,"e").replace(/\u2019/g,"'");
  for(const [re,c] of SHELLS[item.system]||[])if(re.test(t))return {cls:" cc",css:`--shell:${SHELL[c]}`};
  if(item.system==="Nintendo Entertainment System"&&/\(tengen\)/i.test(item.rom_stem||""))return {cls:" cc",css:`--shell:${SHELL.black}`};
  if(item.system==="Game Boy Advance"&&!/classic nes series/.test(t))return {cls:" cc cc-dark",css:"--shell:#6a6b73"};
  if(!/^Game Boy(?: Color)?$/.test(item.system))return {cls:"",css:""};
  if(/pokemon.*crystal/.test(t))return {cls:" cc-clear",css:"--tint:112,132,226"};
  if(/tilt.*tumble/.test(t))return {cls:" cc-clear",css:"--tint:250,140,180"};
  const k=item.shell||(item.system==="Game Boy Color"?"clear":"gray");
  return k==="black"?{cls:" cc",css:`--shell:${SHELL.black}`}:k==="clear"?{cls:" cc-clear",css:""}:{cls:"",css:""};
}
// NES, SNES and Game Boy boxes open the way they really did.
const REAL_BOXES={gg:"tall",nes:"tall",snes:"",gb:"tall",gbc:"tall",gba:"tall"};
function realBoxFit(img){
  const b=img.closest(".n6b"),ar=img.naturalWidth/img.naturalHeight,car=+getComputedStyle(b).getPropertyValue("--car");
  if(!ar||!car||Math.abs(ar/car-1)<.05)return;
  if(ar<car)b.style.setProperty("--W",(100*ar/car).toFixed(1)+"cqw");
  else b.style.setProperty("--H",(100/ar).toFixed(1)+"cqw");
}
function realBoxHTML(item,[slug,lo,hi]){
  const art=()=>`<img loading="lazy" src="/n64front/${item.id}" alt="" onerror="this.remove()">`,sh=cartShell(item);
  const ink=t=>`<div class="n6-ink">${art()}${t?`<span>${esc(item.title)}</span>`:""}</div>`;
  return `<div class="poster cartpak n6b n6b-${slug} ${REAL_BOXES[slug]}">${slug==="nes"?`<canvas class="n3" data-nes="${item.id}"></canvas>`:""}<div class="n6"><div class="n6-back"></div><div class="n6-bot"></div>`+
    `<div class="n6-left">${ink()}</div><div class="n6-end">${ink(1)}<b></b></div>`+
    `<div class="n6-tray"><i class="f"></i><i class="t"></i><i class="r"></i><div class="n6-cart cp-${slug}${sh.cls}" style="${sh.css}">${kartCards.html(item)}<div class="cp-shell"><div class="cp-body"></div><div class="cp-label${item.label?" real":""}">`+
    `<img loading="lazy" data-id="${item.id}" data-lo="${lo}" data-hi="${hi}" src="${item.label?"/labelart/":"/poster/"}${item.id}" alt="" onload="cartLabelFit(this)" onerror="cartLabelFail(this)">`+
    `<span>${esc(item.title)}</span></div></div></div></div>`+
    `<div class="n6-top">${ink()}</div><div class="n6-side">${ink(slug==="nes")}</div><div class="n6-dust a"><i></i></div><div class="n6-dust b"><i></i></div>`+
    `<div class="n6-front"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div>`+
    `<img loading="lazy" src="/n64front/${item.id}" alt="" onload="realBoxFit(this)" onerror="this.remove()"></div></div>`+
    `<div class="playov"><span>\u25b6</span></div></div>`;
}
function n64BoxFit(img){
  // Japanese N64 boxes are upright; keep their real shape.
  if(img.naturalWidth<img.naturalHeight)img.closest(".cp-n64").classList.add("tall");
}
function n64BoxHTML(item){
  const art=()=>`<img loading="lazy" src="/n64front/${item.id}" alt="" onerror="this.remove()">`;
  const ink=t=>`<div class="n6-ink">${art()}${t?`<span>${esc(item.title)}</span>`:""}</div>`;
  const sh=cartShell(item);
  return `<div class="poster cartpak cp-n64${sh.cls}" style="${sh.css}"><div class="n6"><div class="n6-back"></div><div class="n6-bot"></div>`+
    `<div class="n6-left">${ink()}</div><div class="n6-end">${ink(1)}<b></b></div>`+
    `<div class="n6-tray"><i class="f"></i><i class="t"></i><i class="r"></i><div class="n6-cart">${kartCards.html(item)}<div class="cp-body"></div><div class="cp-label${item.label?" real":""}">`+
    `<img loading="lazy" data-id="${item.id}" data-lo=".7" data-hi="1.3" src="${item.label?"/labelart/":"/poster/"}${item.id}" alt="" onload="cartLabelFit(this)" onerror="cartLabelFail(this)">`+
    `<span>${esc(item.title)}</span></div></div></div>`+
    `<div class="n6-top">${ink()}</div><div class="n6-side">${ink()}</div><div class="n6-dust a"><i></i></div><div class="n6-dust b"><i></i></div>`+
    `<div class="n6-front"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div>`+
    `<img loading="lazy" src="/n64front/${item.id}" alt="" onload="n64BoxFit(this)" onerror="this.remove()"></div></div>`+
    `<div class="playov"><span>▶</span></div></div>`;
}
// Cartridge systems: photo slug + the proportions a real label scan has.
// Anything outside that range is box art, shown whole beside the title.
const CART_PAKS={"Nintendo Entertainment System":["nes",.3,.6],"Super Nintendo":["snes",1.6,3.2],
  "Game Boy":["gb",.8,1.3],"Game Boy Color":["gbc",.8,1.3],
  "Game Boy Advance":["gba",1.5,2.6],
  "Sega Game Gear":["gg",.85,1.2],
  // drawn ones (4th value): see .drb/.dr in the styles
  "Sega Master System":["sms",1.05,2.79,1],"Sega 32X":["s32x",1.02,2.71,1],"Nintendo Virtual Boy":["vb",0.82,2.2,1],"Nintendo Famicom":["fc",1.16,3.1,1],"Nintendo 64DD":["dd",0.85,2.27,1],"Atari 2600":["a26",0.59,1.57,1],"Atari 5200":["a52",0.75,2.01,1],"Atari 7800":["a78",0.65,1.72,1],"Atari Jaguar":["jag",0.94,2.5,1],"Atari Lynx":["lynx",0.74,1.98,1],"NEC PC Engine":["hu",0.56,1.48,1],"NEC TurboGrafx-16":["hu",0.56,1.48,1],"NEC PC Engine SuperGrafx":["hu",0.56,1.48,1],"Bandai WonderSwan":["ws",0.87,2.32,1],"Bandai WonderSwan Color":["ws",0.87,2.32,1],"SNK Neo Geo Pocket":["ngp",0.69,1.85,1],"SNK Neo Geo Pocket Color":["ngp",0.69,1.85,1],"SNK Neo Geo AES":["aes",0.93,2.47,1],"ColecoVision":["cv",0.91,2.43,1],"Mattel Intellivision":["intv",0.81,2.15,1],"GCE Vectrex":["vec",0.7,1.86,1],"MSX":["msx",1.12,2.99,1],"MSX2":["msx",1.12,2.99,1],"Commodore Amiga":["fd",0.82,2.19,1],"ScummVM":["fd",0.82,2.19,1],"Commodore 64":["fd5",1.2,3.2,1],"Apple II":["fd5",1.2,3.2,1],"Nintendo Game & Watch":["gw",0.77,2.06,1]};
// These came in plastic cases that open like a book, cartridge inside.
const CASE_CARTS={"Sega Genesis":["genesis",.8,1.6],"Nintendo DS":["ds",.8,1.1],"Nintendo 3DS":["n3ds",.85,1.2]};
const GENERIC_PAK=["gen",0.82,2.18,1];
function cartLabelFit(img){
  const l=img.parentNode,ar=img.naturalWidth/img.naturalHeight;
  if(l.classList.contains("real")&&(ar<+img.dataset.lo||ar>+img.dataset.hi))l.classList.remove("real");
}
function cartLabelFail(img){
  const l=img.parentNode;
  if(l.classList.contains("real")){l.classList.remove("real");img.src="/poster/"+img.dataset.id;return}
  l.classList.add("blank");img.remove();
}
function boxFit(img){
  // Keep the cover's real shape (upright Japanese boxes, square ones).
  const b=img.closest(".bx"),ar=img.naturalWidth/img.naturalHeight,
    car=+getComputedStyle(b).getPropertyValue("--car");
  if(!ar||!car||Math.abs(ar/car-1)<.05)return;
  if(ar<car)b.style.setProperty("--bw",(100*ar/car).toFixed(1));
  else b.style.setProperty("--bh",(100/ar).toFixed(1));
}
function cartPakHTML(item,[slug,lo,hi,drawn]){
  if(slug in REAL_BOXES)return realBoxHTML(item,[slug,lo,hi]);
  const sh=cartShell(item);
  return `<div class="poster cartpak bx bx-${slug}${drawn?" drb":""}"><div class="n64-flap"></div>`+
    `<div class="n64-cart cartpak cp-${slug}${drawn?" dr":""}${sh.cls}" style="${sh.css}"><div class="cp-shell"><div class="cp-body"></div><div class="cp-label${item.label?" real":""}">`+
    `<img loading="lazy" data-id="${item.id}" data-lo="${lo}" data-hi="${hi}" src="${item.label?"/labelart/":"/poster/"}${item.id}" alt="" onload="cartLabelFit(this)" onerror="cartLabelFail(this)">`+
    `<span>${esc(item.title)}</span></div></div></div>`+
    `<div class="n64-front"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div>`+
    `<img loading="lazy" src="/n64front/${item.id}" alt="" onload="boxFit(this)" onerror="this.remove()"></div>`+
    `<div class="playov"><span>▶</span></div></div>`;
}
// Back to top: every page scrolls the window, so one button serves them all.
{
  const b=$("toTop");
  const draw=()=>{b.classList.toggle("on",window.scrollY>Math.max(600,innerHeight*.9))};
  addEventListener("scroll",draw,{passive:true});addEventListener("resize",draw);
  b.onclick=()=>{b.blur();window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"})};
}
/* ---- PlayStation jewel cases ---- */
// Molded case interiors, drawn once as see-through light and shade so any
// plastic colour shows underneath. Sizes come from the real cases.
function caseMolds(){
  const N=n=>+n.toFixed(1),W=1000;
  const uri=(h,body)=>`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${N(h)}" preserveAspectRatio="none"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient><linearGradient id="b" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".5" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient><radialGradient id="c"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient></defs>${body}</svg>`)}")`;
  const ring=(x,y,r,w,f)=>`<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" fill="none" stroke="${f}" stroke-width="${N(w)}"/>`;
  const box=(x,y,w,h,r,f,s="",sw=0)=>`<rect x="${N(x)}" y="${N(y)}" width="${N(w)}" height="${N(h)}" rx="${r}" fill="${f}"${s?` stroke="${s}" stroke-width="${sw}"`:""}/>`;
  const rim=h=>box(7,7,W-14,h-14,16,"none","url(#a)",14)+box(22,22,W-44,h-44,10,"none","url(#b)",8);
  const hub=(x,y,R,n)=>{
    let t=`<circle cx="${N(x)}" cy="${N(y)}" r="${N(R*.2)}" fill="#000" fill-opacity=".22"/>`+ring(x,y,R*.2,5,"url(#b)");
    for(let i=0;i<n;i++)t+=`<rect x="${N(x-R*.024)}" y="${N(y-R*.125)}" width="${N(R*.048)}" height="${N(R*.085)}" rx="5" fill="url(#a)" stroke="#000" stroke-opacity=".35" stroke-width="2" transform="rotate(${i*360/n} ${N(x)} ${N(y)})"/>`;
    return t+`<circle cx="${N(x)}" cy="${N(y)}" r="${N(R*.05)}" fill="#000" fill-opacity=".5"/>`;
  };
  // The raised ring around a disc, drawn from photos of open cases. Some have
  // two thumb notches; the GameCube well is eight-sided.
  const well=(x,y,R,n=10,k="")=>{
    const pt=(r,a)=>N(x+r*Math.cos(a))+" "+N(y+r*Math.sin(a));let t="";
    if(k==="oct"){
      const oc=r=>"M"+[0,1,2,3,4,5,6,7].map(i=>pt(r,Math.PI/8+i*Math.PI/4)).join("L")+"Z";
      t+=`<path d="${oc(R*1.27)}" fill="#fff" fill-opacity=".05" stroke="url(#a)" stroke-width="7"/><path d="${oc(R*1.2)}" fill="#000" fill-opacity=".22" stroke="url(#b)" stroke-width="6"/>`;
    }
    t+=`<circle cx="${N(x)}" cy="${N(y)}" r="${N(R*1.02)}" fill="#000" fill-opacity=".16"/>`+ring(x,y,R*1.075,7,"url(#a)")+ring(x,y,R*1.02,8,"url(#b)");
    const arc=a=>{const w=.3;return `<path d="M${pt(R*1.02,a-w)}A${N(R*1.02)} ${N(R*1.02)} 0 0 1 ${pt(R*1.02,a+w)}L${pt(R*1.13,a+w*.7)}A${N(R*1.13)} ${N(R*1.13)} 0 0 0 ${pt(R*1.13,a-w*.7)}Z" fill="#000" fill-opacity=".3" stroke="url(#b)" stroke-width="5"/>`};
    if(k==="two")t+=arc(Math.PI*1.25)+arc(Math.PI*.25);
    return t+ring(x,y,R*.36,4,"url(#b)")+hub(x,y,R,n);
  };
  const latch=h=>[.17,.8].map(p=>box(W-34,h*p,30,h*.07,6,"#000","url(#a)",5).replace('fill="#000"','fill="#000" fill-opacity=".3"')).join("");
  // memory card holder: a shallow bed with two little hooks, no printing
  const hook=(x,y,w,h)=>`<path d="M${N(x)} ${N(y+h)}v${N(-h)}h${N(w)}v${N(h)}" fill="#000" fill-opacity=".3" stroke="url(#a)" stroke-width="7"/><path d="M${N(x+4)} ${N(y+h)}v${N(-h+6)}h${N(w-8)}" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="3"/>`;
  const ps2card=h=>box(W*.31,h*.075,W*.38,h*.17,10,"#000","url(#b)",4).replace('fill="#000"','fill="#000" fill-opacity=".1"')+
    hook(W*.335,h*.05,70,h*.05)+hook(W*.595,h*.05,70,h*.05)+`<path d="M${N(W*.4)} ${N(h*.225)}h${N(W*.2)}" stroke="url(#a)" stroke-width="8"/>`;
  const mark=(x,y,z,t,sp)=>[["#000",.5,0],["#fff",.17,3]].map(([c,o,d])=>`<text x="${N(x)}" y="${N(y+d)}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="${z}" letter-spacing="${sp}" fill="${c}" fill-opacity="${o}">${t}</text>`).join("");
  const gcbits=h=>hook(W*.4,h*.075,34,h*.06)+hook(W*.566,h*.075,34,h*.06)+hook(W*.47,h*.045,60,h*.018)+mark(W*.5,h*.862,38,"NINTENDO",15)+mark(W*.5,h*.905,58,"GAMECUBE",6);
  const keep=(car,dw,dy,extra,n,k)=>{const h=W/car;return uri(h,rim(h)+well(W/2,h*dy/100,dw*4.98,n,k)+latch(h)+(extra?extra(h):""))};
  // the tabs that hold the manual, on the side away from the spine
  const tab=(y,w,q)=>`<path d="M20 ${N(y)}h${w}a16 16 0 0 1 16 16v${N(q-32)}a16 16 0 0 1 -16 16h-${w}z" fill="url(#a)" stroke="#000" stroke-opacity=".45" stroke-width="5"/><path d="M24 ${N(y+7)}h${w-4}" stroke="#fff" stroke-opacity=".35" stroke-width="4"/>`;
  const lid=(car,one)=>{const h=W/car;return uri(h,rim(h)+(one?`<path d="M20 ${N(h*.385)}h112a40 40 0 0 1 40 40v${N(h*.05)}a40 40 0 0 1 -40 40h-112" fill="none" stroke="url(#a)" stroke-width="12"/>`+tab(h*.405,96,h*.075):tab(h*.055,74,h*.075)+tab(h*.87,74,h*.075)))};
  // jewel case tray: ribbed edge, a deep round well, a twelve-tooth hub
  const jh=W/1.136,jx=W*.564,jy=jh/2,jr=jh*.478;
  let ribs="";for(let i=0;i<34;i++)ribs+=box(12,14+i*(jh-28)/34,72,(jh-28)/34*.55,3,"#fff").replace('fill="#fff"','fill="#fff" fill-opacity=".13"');
  const jewel=uri(jh,box(5,5,W-10,jh-10,10,"none","url(#a)",8)+box(0,0,96,jh,6,"#000").replace('fill="#000"','fill="#000" fill-opacity=".28"')+ribs+
    `<path d="M97 0v${N(jh)}" stroke="#fff" stroke-opacity=".22" stroke-width="4"/><circle cx="${N(jx)}" cy="${N(jy)}" r="${N(jr)}" fill="#000" fill-opacity=".14"/>`+ring(jx,jy,jr,9,"url(#b)")+ring(jx,jy,jr*.985,3,"#fff").replace('stroke="#fff"','stroke="#fff" stroke-opacity=".2"')+
    ring(jx,jy,jr*.34,4,"url(#b)")+hub(jx,jy,jr,12));
  // four half-moon tabs hold the booklet
  const tabs=uri(jh,[[230,0,1],[770,0,1],[230,jh,-1],[770,jh,-1]].map(([x,y,k])=>`<path d="M${x-62} ${N(y)}C${x-50} ${N(y+k*34)} ${x+50} ${N(y+k*34)} ${x+62} ${N(y)}Z" fill="#fff" fill-opacity=".3" stroke="#fff" stroke-opacity=".6" stroke-width="3"/>`).join(""));
  // Outline traced from UMD scans: half a circle, straight sides, bowed foot.
  const umdPath=(x,y,w)=>{const p=(a,b)=>N(x+(a-.5)*w)+" "+N(y+(b-.507)*w);
    return `M${p(0,.5)}A${N(w/2)} ${N(w/2)} 0 0 1 ${p(1,.5)}L${p(1,.85)}Q${p(1,.895)} ${p(.955,.918)}Q${p(.76,1.015)} ${p(.5,1.015)}Q${p(.24,1.015)} ${p(.045,.918)}Q${p(0,.895)} ${p(0,.85)}Z`};
  const LN="#56606e",HI="#fff";
  const edge=(d,w=5)=>`<path d="${d}" fill="none" stroke="${LN}" stroke-opacity=".42" stroke-width="${w+4}"/><path d="${d}" fill="none" stroke="${HI}" stroke-width="${w}" transform="translate(-3 -4)"/>`;
  const pane=h=>box(9,9,W-18,h-18,20,"none",LN,6).replace('stroke="','stroke-opacity=".35" stroke="')+box(16,16,W-32,h-32,16,"none",HI,7)+box(34,34,W-68,h-68,10,"none",LN,3).replace('stroke="','stroke-opacity=".28" stroke="');
  const umd=h=>{const x=W*.5,y=h*.47,w=W*.64;
    return `<path d="${umdPath(x,y,w*1.1)}" fill="#fff" fill-opacity=".5"/>`+edge(umdPath(x,y,w*1.1),8)+edge(umdPath(x,y,w*1.035),5)+
      [[-1],[1]].map(([k])=>`<ellipse cx="${N(x+k*w*.535)}" cy="${N(y+w*.03)}" rx="26" ry="62" fill="#eef1f4" stroke="${LN}" stroke-opacity=".45" stroke-width="5"/>`).join("")+
      box(x-w*.1,y-w*.13,w*.2,w*.24,26,"#fff",LN,5).replace('stroke="','stroke-opacity=".45" stroke="')+box(x-w*.045,y-w*.075,w*.09,w*.13,18,"#c3cad3",LN,5).replace('stroke="','stroke-opacity=".5" stroke="')+
      [.2,.8].map(p=>box(W-40,h*p-46,30,92,8,"#fff",LN,4).replace('stroke="','stroke-opacity=".45" stroke="')).join("")};
  // One clip at the outer edge holds the manual.
  const umdlid=h=>pane(h)+`<path d="M22 ${N(h*.43)}h112a26 26 0 0 1 26 26v${N(h*.075)}a26 26 0 0 1 -26 26h-112z" fill="#f4f6f8" fill-opacity=".9" stroke="${LN}" stroke-opacity=".5" stroke-width="5"/>`+box(52,h*.455,62,h*.06,8,"#aab2bd",LN,4).replace('stroke="','stroke-opacity=".55" stroke="');
  // Vita: a keyhole bed with a loop to press above the card
  const slot=h=>box(W*.3,h*.16,W*.4,h*.45,34,"#000","url(#b)",10).replace('fill="#000"','fill="#000" fill-opacity=".16"')+
    `<path d="M${W*.42} ${N(h*.33)}v${N(-h*.09)}a30 30 0 0 1 30 -30h${W*.1}a30 30 0 0 1 30 30v${N(h*.09)}" fill="#000" fill-opacity=".22" stroke="url(#a)" stroke-width="13"/>`+box(W*.335,h*.3,W*.33,h*.275,18,"#000","url(#b)",7).replace('fill="#000"','fill="#000" fill-opacity=".3"');
  const swh=W/.6177,swc=box(W*.36,swh*.555,W*.28,swh*.245,24,"#000","url(#b)",9).replace('fill="#000"','fill="#000" fill-opacity=".2"')+
    box(W*.385,swh*.57,W*.23,swh*.215,14,"#000","url(#b)",5).replace('fill="#000"','fill="#000" fill-opacity=".2"')+box(W*.44,swh*.785,W*.12,swh*.026,12,"url(#a)")+
    [.13,.4].map(p=>`<path d="M${W-30} ${N(swh*p)}h-120a30 30 0 0 0 0 ${N(swh*.038)}h120z" fill="url(#a)" stroke="#000" stroke-opacity=".4" stroke-width="5"/>`).join("");
  const hinge=h=>{let t=box(0,0,64,h,6,"#000").replace('fill="#000"','fill="#000" fill-opacity=".4"');for(let i=0;i<46;i++)t+=box(10,16+i*(h-32)/46,42,(h-32)/46*.5,3,"#fff").replace('fill="#fff"','fill="#fff" fill-opacity=".12"');return t+`<path d="M66 0v${N(h)}" stroke="#fff" stroke-opacity=".22" stroke-width="4"/>`};
  const M={"k-xb":[.715,88,50,null,10,"two"],"k-x360":[.715,88,50,null,10,"two"],"k-wii":[.715,88,50,null,2],"k-wiiu":[.715,88,50,null,2],"k-sat":[.62,84,50,hinge,12],"k-scd":[.62,84,50,hinge,12],"k-3do":[.57,84,50,null,12],
    "k-ps3":[.79,88,50,null,8,"two"],"k-ps4":[.79,88,50,null,8,"two"],"k-ps5":[.79,88,50,null,8,"two"],"k-xone":[.79,88,50,null,8,"two"],
    "k-ps2":[.715,88,62,ps2card,4,"two"],"k-gc":[.715,59,47,gcbits,6,"oct"]};
  // Dreamcast: everything is clear, so only edges and highlights are drawn
  const cl=(x,y,r,w,o,c="#fff")=>`<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="${w}"/>`;
  let dcHub="";for(let i=0;i<8;i++)dcHub+=`<path d="M${N(jx-14)} ${N(jy-jr*.16)}h28l-6 ${N(jr*.1)}h-16z" fill="#fff" fill-opacity=".72" stroke="#4b5564" stroke-opacity=".5" stroke-width="3" transform="rotate(${i*45} ${N(jx)} ${N(jy)})"/>`;
  const dcm=uri(jh,box(5,5,W-10,jh-10,12,"none","#fff",7).replace('stroke="#fff"','stroke="#fff" stroke-opacity=".8"')+box(12,12,W-24,jh-24,9,"none","#3c4655",3).replace('stroke="#3c4655"','stroke="#3c4655" stroke-opacity=".34"')+
    `<path d="M118 6v${N(jh-12)}" stroke="#fff" stroke-opacity=".75" stroke-width="5"/><path d="M123 6v${N(jh-12)}" stroke="#2f3846" stroke-opacity=".3" stroke-width="4"/>`+
    cl(jx,jy,jr,5,.85)+cl(jx,jy,jr*.985,4,.3,"#2f3846")+cl(jx,jy,jr*.36,5,.8)+cl(jx,jy,jr*.345,3,.3,"#2f3846")+`<circle cx="${N(jx)}" cy="${N(jy)}" r="${N(jr*.19)}" fill="#eef2f7" fill-opacity=".45"/>`+cl(jx,jy,jr*.19,4,.85)+dcHub+
    [[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>`<path d="M${N(jx+a*jr*.98)} ${N(jy+b*jr*.6)}Q${N(jx+a*jr*.94)} ${N(jy+b*jr*.96)} ${N(jx+a*jr*.56)} ${N(jy+b*jr*.985)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5"/>`).join(""));
  // a VHS cassette, 187 x 103 mm, drawn lying down and stood on its end
  const tape=(()=>{
    const X=1870,Y=1030,win=(x,flip)=>{
      const g=x+(flip?285:125),c=flip?g-175:g+175;      // hub centre
      const d=flip?`M${x} 300H${x+290}Q${x+352} 300 ${x+372} 372Q${x+398} 515 ${x+372} 658Q${x+352} 730 ${x+290} 730H${x}Z`:`M${x+410} 300H${x+120}Q${x+58} 300 ${x+38} 372Q${x+12} 515 ${x+38} 658Q${x+58} 730 ${x+120} 730H${x+410}Z`;
      const hx=flip?x+4:x+406,id=flip?"wr":"wl",pack=flip?330:235;
      let t=`<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#c4c8c6"/><g clip-path="url(#${id})"><rect x="${x-10}" y="290" width="430" height="450" fill="url(#wg)"/><circle cx="${hx}" cy="515" r="${pack}" fill="#1c1413"/>`;
      for(let r=pack-12;r>150;r-=17)t+=`<circle cx="${hx}" cy="515" r="${r}" fill="none" stroke="#4a3a35" stroke-opacity=".5" stroke-width="2"/>`;
      t+=`<circle cx="${hx}" cy="515" r="138" fill="#eef0ee" stroke="#9ea3a0" stroke-width="5"/><circle cx="${hx}" cy="515" r="104" fill="none" stroke="#b9bdba" stroke-width="7"/>`;
      for(let i=0;i<12;i++)t+=`<rect x="${hx-6}" y="388" width="12" height="42" rx="4" fill="#aab0ac" transform="rotate(${i*30} ${hx} 515)"/>`;
      t+=`<path d="${d}" fill="url(#gl)"/></g><path d="${d}" fill="none" stroke="#050506" stroke-width="14"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="4" transform="translate(4 5)"/>`;
      return t};
    let ribs="";for(let y=196;y<990;y+=13)ribs+=`<path d="M22 ${y}H${X-22}" stroke="#000" stroke-opacity=".5" stroke-width="5"/><path d="M22 ${y+5}H${X-22}" stroke="#fff" stroke-opacity=".055" stroke-width="3"/>`;
    const body=`<rect width="${X}" height="${Y}" rx="22" fill="url(#bd)"/>${ribs}<rect x="4" y="4" width="${X-8}" height="${Y-8}" rx="20" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="5"/>`+
      // the hinged flap along the front edge
      `<path d="M10 24Q10 8 28 8H${X-28}Q${X-10} 8 ${X-10} 24V150H10Z" fill="url(#fl)"/><path d="M10 150H${X-10}" stroke="#000" stroke-width="9"/><path d="M10 158H${X-10}" stroke="#fff" stroke-opacity=".14" stroke-width="4"/>`+
      `<path d="M${X/2-20} 104l20 -34 20 34z" fill="none" stroke="#8b8e93" stroke-width="5"/><text x="${X/2-300}" y="104" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" letter-spacing="3" fill="#75787e">INSERT THIS SIDE INTO RECORDER</text><text x="${X/2+300}" y="104" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" letter-spacing="3" fill="#75787e">DO NOT TOUCH THE TAPE INSIDE</text><text x="${X-120}" y="106" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-style="italic" font-size="44" fill="#8b8e93">VHS</text>`+
      `<rect x="92" y="262" width="${X-184}" height="506" rx="34" fill="#141517" stroke="#000" stroke-width="7"/><rect x="98" y="268" width="${X-196}" height="494" rx="30" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="4"/>`+
      win(118,false)+win(X-528,true)+`<rect x="540" y="272" width="${X-1080}" height="486" rx="10" fill="#1a1b1e" stroke="#000" stroke-width="5"/>`+
      `<circle cx="${X/2}" cy="826" r="19" fill="#050506" stroke="#fff" stroke-opacity=".2" stroke-width="4"/><path d="M60 ${Y-86}H${X-60}" stroke="#000" stroke-opacity=".7" stroke-width="7"/>`;
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Y} ${X}" preserveAspectRatio="none"><defs><linearGradient id="bd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2c30"/><stop offset=".5" stop-color="#1e1f22"/><stop offset="1" stop-color="#17181a"/></linearGradient><linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#46484e"/><stop offset=".25" stop-color="#2a2b2f"/><stop offset="1" stop-color="#1b1c1f"/></linearGradient><linearGradient id="wg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9dcda"/><stop offset="1" stop-color="#8d9290"/></linearGradient><linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".34" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient></defs><g transform="translate(0 ${X}) rotate(-90)">${body}</g></svg>`)}")`;
  })();
  // NES Game Pak, 120 x 134 mm, drawn from photos
  const nes=(()=>{
    let r="";for(let y=196;y<1290;y+=43)r+=`<rect x="206" y="${y}" width="250" height="27" rx="4" fill="url(#rg)"/><path d="M206 ${y+29}h250" stroke="#2e2f32" stroke-width="7"/>`;
    const out="M14 12H1186Q1194 12 1194 20V1092H1130V1326Q1130 1338 1118 1338H82Q70 1338 70 1326V1092H6V20Q6 12 14 12Z";
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1342" preserveAspectRatio="none"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a3a3a6"/><stop offset=".45" stop-color="#8c8c90"/><stop offset="1" stop-color="#77777b"/></linearGradient><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9a9ad"/><stop offset=".35" stop-color="#88888c"/><stop offset="1" stop-color="#636367"/></linearGradient><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .16 0"/></filter><clipPath id="c"><path d="${out}"/></clipPath></defs><g clip-path="url(#c)"><rect width="1200" height="1342" fill="url(#b)"/><rect width="1200" height="1342" filter="url(#n)" opacity=".55"/>`+
      `<path d="M70 14V1338M1130 14V1338" stroke="#5d5d61" stroke-width="7"/><path d="M78 14V1338M1138 14V1338" stroke="#c3c3c6" stroke-opacity=".5" stroke-width="4"/>`+
      `<rect x="196" y="14" width="270" height="1330" fill="#58585c"/><rect x="206" y="24" width="250" height="150" fill="#3a3a3e"/><path d="M206 174h250" stroke="#b5b5b9" stroke-opacity=".5" stroke-width="5"/>${r}<path d="M196 14V1340" stroke="#434347" stroke-width="7"/><path d="M466 14V1340" stroke="#c9c9cc" stroke-opacity=".55" stroke-width="6"/>`+
      `<rect x="478" y="4" width="566" height="910" fill="#6b6b6f" stroke="#55555a" stroke-width="8"/><path d="M482 918H1048V8" fill="none" stroke="#c5c5c8" stroke-opacity=".6" stroke-width="5"/>`+
      `<path d="M548 1000h92l-46 78z" fill="#7b7b7f" stroke="#55555a" stroke-width="7"/><path d="M552 1006h84" stroke="#c5c5c8" stroke-opacity=".5" stroke-width="3" transform="translate(0 -8)"/></g><path d="${out}" fill="none" stroke="#4c4c50" stroke-width="8"/><path d="M20 24H1180" stroke="#dcdcdf" stroke-opacity=".7" stroke-width="7"/><path d="M6 1092H70M1130 1092H1194" stroke="#4c4c50" stroke-width="8"/></svg>`)}")`;
  })();
  const dv=(()=>{const h=W/.6667;return `.cp-nes{--nes:${nes}}`})()+(()=>{const h=W/.6667;return `.mvx{--tape:${tape};--dvt:${uri(h,rim(h)+well(W/2,h*.5,88*4.98,8,"two")+latch(h))};--dvl:${lid(.6667)}}`})();
  let css=dv+`.jc,.jv{--mold:${jewel};--tabs:${tabs}}.k-dc{--mold:${dcm}!important}`;
  for(const k in M)css+=`.${k}{--mold:${keep(...M[k])};--moldlid:${lid(M[k][0])}}`;
  {const h=W/.592;css+=`.k-psp{--mold:${uri(h,pane(h)+umd(h))};--moldlid:${uri(h,umdlid(h))}}`}
  { // A UMD without a scan: the white shell, with the cover showing through.
    const c=W*.5;css+=`.k-psp .jw-disc.made{background:url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1015"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfe2e7"/></linearGradient></defs><path d="${umdPath(c,507,984)}" fill="url(#g)" stroke="#b9bec7" stroke-width="8"/><circle cx="500" cy="500" r="462" fill="#c4c9d1"/></svg>`)}") center/contain no-repeat}`+
      `.k-psp .jw-disc.made::before{background:url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><circle cx="200" cy="200" r="196" fill="#fafbfc" stroke="#cfd4db" stroke-width="6"/><text x="200" y="224" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="300" font-size="118" textLength="270" fill="#3f7fc4">UMD</text><text x="200" y="268" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="25" textLength="262" fill="#6f7681">UNIVERSAL MEDIA DISC</text></svg>`)}") center/100% 100% no-repeat}`}
  for(const [k,car,f] of [["k-vita",.78,slot]]){const h=W/car;css+=`.${k}{--mold:${uri(h,rim(h)+f(h)+latch(h))};--moldlid:${lid(car,true)}}`}
  { // Genesis: corner brackets and a clip above and below, the cartridge on its side
    const h=W/.7,dk=(d,w)=>`<path d="${d}" fill="none" stroke="#000" stroke-opacity=".7" stroke-width="${w+8}"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="${w}" transform="translate(-3 -3)"/>`;
    const cx=470,cy=h*.54,a=322,b=486,hole=(x,y,w,q)=>box(x,y,w,q,5,"#d9dde3").replace('fill="#d9dde3"','fill="#d9dde3" fill-opacity=".8"');
    const gen=box(cx-a,cy-b,2*a,2*b,14,"#000").replace('fill="#000"','fill="#000" fill-opacity=".26"')+
      dk(`M${cx-a} ${N(cy-b+210)}v-210h${a-90}M${cx+90} ${N(cy-b)}h${a-90}v210M${cx-a} ${N(cy+b-210)}v210h${a-90}M${cx+90} ${N(cy+b)}h${a-90}v-210`,16)+
      hole(cx-56,cy-b+14,112,62)+box(cx-44,cy-b-56,88,92,8,"#17181b","#fff",3).replace('stroke="#fff"','stroke="#fff" stroke-opacity=".22"')+hole(cx-56,cy+b-76,112,62)+box(cx-44,cy+b-36,88,92,8,"#17181b","#fff",3).replace('stroke="#fff"','stroke="#fff" stroke-opacity=".22"')+
      hole(W-74,h*.17,46,64)+hole(W-74,h*.8,46,64);
    const genlid=hole(28,h*.17,46,64)+hole(28,h*.8,46,64)+hole(W*.45,h-104,100,60)+[.2,.74].map(p=>box(W*.87,h*p,22,84,11,"#0b0c0d","#fff",3).replace('stroke="#fff"','stroke="#fff" stroke-opacity=".2"')).join("");
    css+=`.k-gen{--mold:${uri(h,rim(h)+gen)};--moldlid:${uri(h,rim(h)+genlid)}}`;
    // DS: a slot for a Game Boy Advance game above, the stepped card holder below
    const dh=W/1.1,x=500,y=dh*.62,p=176,q=186,gba=`M300 ${N(dh*.12)}h90v26h220v-26h90v${N(dh*.2)}h-60v-34h-280v34h-60z`,hold=`M${x-p-26} ${N(y-q)}q0 -26 26 -26h${2*p}q26 0 26 26v90h40v${2*q-180}h-40v90q0 26 -26 26h-${2*p}q-26 0 -26 -26z`;
    const ds=`<path d="${gba}" fill="#000" fill-opacity=".3"/>`+dk(gba,7)+hole(262,dh*.17,16,86)+hole(722,dh*.17,16,86)+`<path d="${hold}" fill="#000" fill-opacity=".34"/>`+dk(hold,9)+box(x-p+18,y-q+14,2*p-36,2*q-28,16,"#000","#fff",4).replace('fill="#000"','fill="#000" fill-opacity=".3"').replace('stroke="#fff"','stroke="#fff" stroke-opacity=".16"');
    css+=`.k-ds{--mold:${uri(dh,rim(dh)+ds+latch(dh))};--moldlid:${lid(1.1)}}`;
    // 3DS: the same, in white
    const th=W/1.125,ty=th*.42,tq=186,slotp=`M${x-p-24} ${N(ty-tq)}q0 -24 24 -24h${2*p}q24 0 24 24v90h36v${2*tq-180}h-36v90q0 24 -24 24h-${2*p}q-24 0 -24 -24z`;
    const t3=`<path d="${slotp}" fill="#8f9aa8" fill-opacity=".22"/>`+edge(slotp,7)+box(x-p+16,ty-tq+14,2*p-32,2*tq-28,16,"#fff",LN,4).replace('fill="#fff"','fill="#8f9aa8" fill-opacity=".2"').replace('stroke="','stroke-opacity=".3" stroke="')+
      [250,430,610].map(v=>edge(`M${v} ${N(th*.78)}h140v${N(th*.11)}h-140z`,4)).join("");
    css+=`.k-3ds{--mold:${uri(th,pane(th)+t3)};--moldlid:${uri(th,pane(th)+[.12,.76].map(v=>`<path d="M20 ${N(th*v)}h104a28 28 0 0 1 28 28v${N(th*.03)}a28 28 0 0 1 -28 28h-104z" fill="#f4f6f8" stroke="${LN}" stroke-opacity=".5" stroke-width="5"/>`).join(""))}}`;
  }
  css+=`.k-sw{--mold:${uri(swh,rim(swh)+swc+latch(swh))};--moldlid:${uri(swh,rim(swh)+box(60,60,W-120,swh-120,16,"none","url(#a)",5))}}`;
  const st=document.createElement("style");st.textContent=css;document.head.append(st);
}
caseMolds();
// The printed spine, and the plain plastic behind it.
function spineHTML(item,label,scan){
  return `<div class="cs-spine"><span>${esc(item.title)}</span><i>${esc(label)}</i>${scan?`<img loading="lazy" src="/jewel/spine/${item.id}" alt="" onerror="this.remove()">`:""}</div>`;
}
// A case at the left edge slides over as it opens, so its lid never ends up
// under the sidebar or off the screen.
document.addEventListener("pointerover",e=>{
  const card=e.target.closest&&e.target.closest(".card");
  if(!card||card.contains(e.relatedTarget))return;
  const box=card.querySelector(".jc,.mvx-dvd,.mvx-bd,.mvx-sl,.cp-n64,.n6b:not(.tall)");if(!box)return;
  const main=card.closest("main"),r=box.getBoundingClientRect();
  const m=main?main.getBoundingClientRect():{left:0,right:innerWidth};
  if(box.matches(".cp-n64,.n6b,.mvx-sl")){ // opens to the right, so it slides left when it is the last in its row
    box.style.setProperty("--sh",Math.round(Math.min(0,m.right-8-r.right-r.width*.52))+"px");return;
  }
  const room=r.left-m.left;
  box.style.setProperty("--sh",Math.round(Math.max(0,Math.min(r.width*.8,r.width*.8-room)))+"px");
});
let jewelWant=null;
document.addEventListener("click",e=>{
  // Remember which disc on a shelf card was clicked, for the game page.
  const c=e.target.closest(".card");if(!c)return;
  const d=e.target.closest(".jc.multi .jd");
  jewelWant=d?{id:c.dataset.id,n:+d.dataset.jd}:null;
},true);
// Disc systems whose case opens. k-dvd = tall keep case, the rest are jewel cases.
const DISC_CASES={"Sega Genesis":"k-dvd k-gen","Nintendo DS":"k-dvd k-ds","Nintendo 3DS":"k-dvd k-3ds","PlayStation":"k-ps1","Sega Dreamcast":"k-dc","PlayStation 2":"k-dvd k-ps2","Xbox":"k-dvd k-xb","Nintendo GameCube":"k-dvd k-gc",
  "Sega Saturn":"k-dvd k-sat","PlayStation Portable":"k-dvd k-psp","Xbox 360":"k-dvd k-x360","Wii":"k-dvd k-wii","PlayStation Vita":"k-dvd k-vita","Nintendo Switch":"k-dvd k-sw","Nintendo Switch 2":"k-dvd k-sw k-sw2",
  "PlayStation 3":"k-dvd k-ps3","PlayStation 4":"k-dvd k-ps4","PlayStation 5":"k-dvd k-ps5","Xbox One":"k-dvd k-xone","Nintendo Wii U":"k-dvd k-wiiu",
  "Sega CD":"k-dvd k-scd","3DO Interactive Multiplayer":"k-dvd k-3do","NEC TurboGrafx-CD":"k-jc","NEC PC-FX":"k-jc","Philips CD-i":"k-jc",
  "SNK Neo Geo CD":"k-jc","Commodore Amiga CD32":"k-jc","PC":"k-jc","PC 2K":"k-jc","Steam Deck":"k-jc"};
const CABINETS=new Set(["Arcade","Sega Naomi","Sega Naomi 2","Sammy Atomiswave","Sega ST-V","Pinball"]);
// Which case a game's disc lives in, or "" for cartridge and arcade games.
// A system nobody listed goes by its files: disc images get a jewel case.
function discCase(item){
  const s=item.system;
  if(s==="Sega Dreamcast"&&/\(Europe\b|\(E\)/.test(item.path||""))return "k-dc k-dceu";   // blue plastic there
  if(DISC_CASES[s])return DISC_CASES[s];
  if(CART_PAKS[s]||CABINETS.has(s)||s==="Nintendo 64")return "";
  return /\.(iso|chd|cue|gdi|cdi|ccd|mdf|nrg|m3u)$/i.test(item.path||"")?"k-jc":"";
}
function discWord(item){return item.system==="Sega Genesis"?"cartridge":/DS$/.test(item.system)?"game card":/Vita|Switch/.test(item.system)?"game card":item.system==="PlayStation Portable"?"UMD":"disc"}
function jewelDiscs(item){
  return item.disc_items&&item.disc_items.length?[...item.disc_items].sort((a,b)=>a.n-b.n):[{n:1,id:item.id,path:item.path}];
}
function jewelFit(img){
  if(img.closest(".k-sw")){
    // Every Switch case is the same size. A picture that is not shaped like
    // the case is shown whole, over a soft copy of itself.
    img.parentNode.classList.add("ok");
    if(img.closest(".jw-lid.inner")||Math.abs(img.naturalWidth/img.naturalHeight/.6177-1)<.05)return;
    const soft=new Image();soft.src=img.src;soft.alt="";soft.className="soft";
    img.className="whole";img.before(soft);return;
  }
  img.parentNode.classList.add("ok");if(img.naturalWidth>img.naturalHeight*1.25)img.parentNode.classList.add("wide");else if(img.naturalWidth>img.naturalHeight*.76)img.parentNode.classList.add("short");const r=img.naturalWidth/img.naturalHeight;if(r<.85||r>1.2)img.classList.add("odd")}
function jewelDiscFail(img){
  // No scan of this disc: print the cover on it instead.
  if(img.classList.contains("cov")){img.remove();return}
  img.classList.add("cov");img.parentNode.classList.add("made");img.src="/jewel/front/"+img.dataset.id;
}
function jewelDiscHTML(item,d){
  const pak=CASE_CARTS[item.system];
  if(pak){
    const [slug,lo,hi]=pak,sh=cartShell(item);
    return `<span class="jw-cart cp-${slug}${sh.cls}" style="${sh.css}">${kartCards.html(item)}<span class="cp-shell"><span class="cp-body"></span><span class="cp-label${item.label?" real":""}">`+
      `<img loading="lazy" data-id="${item.id}" data-lo="${lo}" data-hi="${hi}" src="${item.label?"/labelart/":"/poster/"}${item.id}" alt="" onload="cartLabelFit(this)" onerror="cartLabelFail(this)">`+
      `<span>${esc(item.title)}</span></span></span></span>`;
  }
  const scan=!!item.label;
  return `<span class="jw-disc${scan?"":" made"}">${kartCards.html(item)}<img loading="lazy"${scan?"":` class="cov"`} data-id="${item.id}" src="${scan?"/labelart/"+d.id:"/jewel/front/"+item.id}" alt="" onerror="jewelDiscFail(this)"></span>`;
}
function jewelTrayHTML(item,art){
  return `<div class="jw-tray">${art&&!CASE_CARTS[item.system]?`<img loading="lazy" src="/jewel/${/Switch/.test(item.system)?"front":"tray"}/${item.id}" alt="" onerror="this.remove()">`:""}</div>`;
}
// Jewel cases: the hinge strip is part of the tray. The lid starts beside it.
function jewelBarHTML(item){
  if(/k-dvd/.test(discCase(item)))return "";
  return item.system==="Sega Dreamcast"?`<div class="jw-bar dc"><img loading="lazy" src="/jewel/tray/${item.id}" alt="" onerror="this.parentNode.classList.add('plain');this.remove()"><span>Sega<i></i>Dreamcast</span></div>`:`<div class="jw-bar"></div>`;
}
function jewelLidHTML(item){
  return `<div class="jw-lid"><div class="jw-ins"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div>`+
    `<img loading="lazy" src="/jewel/front/${item.id}" alt="" onload="jewelFit(this)" onerror="this.remove()"></div></div>`;
}
function jewelPageFail(img){
  if(img.src.includes("/page/"))img.src="/jewel/front/"+img.dataset.id;else img.remove();
}
function jewelPageHTML(item){
  if(/k-dvd/.test(discCase(item)))return `<div class="jw-lid inner"><div class="jw-ins"><img loading="lazy" data-id="${item.id}" src="/jewel/${item.system==="Sega Saturn"?"page":"front"}/${item.id}" alt="" onload="jewelFit(this)" onerror="jewelPageFail(this)"></div></div>`;
  return `<div class="jw-lid inner"><div class="jw-ins"><img loading="lazy" src="/jewel/page/${item.id}" alt="" onerror="this.remove()"></div></div>`;
}
// Keep cases: the lid hangs on the spine. Jewel cases: the spine is part of
// the tray and the lid has its own hinge.
function caseLidHTML(item,lid){
  const spine=spineHTML(item,caseStyle(item.system).label,true);
  return /k-dvd/.test(discCase(item))?`<div class="cs-sp">${spine}<div class="cs-spin"></div>${lid}</div>`:`<div class="cs-sp cs-side">${spine}</div>${lid}`;
}
function jewelCardHTML(item){
  const ds=jewelDiscs(item),n=ds.length,step=n>1?Math.min(38,56/(n-1)):0;
  return `<div class="poster cartpak jc ${discCase(item)||""}${n>1?" multi":""}"><div class="jc-case">${jewelTrayHTML(item,true)}`+
    ds.map((d,i)=>`<div class="jd" data-jd="${d.n}" style="--i:${i}${n>1?`;--x:${(step*(i-(n-1)/2)-4).toFixed(1)}cqw;--y:-34cqw;--k:.6;--r:0deg`:""}">`+
      jewelDiscHTML(item,d)+(n>1?`<b class="jw-num">${d.n}</b>`:"")+`</div>`).join("")+
    `<i class="cs-wall bw"></i>`+jewelBarHTML(item)+caseLidHTML(item,`<div class="jc-lid">${jewelLidHTML(item)}${jewelPageHTML(item)}<i class="cs-wall lw"></i></div>`)+`</div><div class="playov"><span>▶</span></div></div>`;
}
function jewelViewHTML(item){
  // A book: lid, then trays that hold a disc on each side, then the base.
  const ds=jewelDiscs(item),n=ds.length,L=Math.floor(n/2);
  const disc=d=>d?`<button class="jv-disc" data-jv="${d.n}" aria-label="${n>1?"Disc "+d.n:"The "+discWord(item)}">${jewelDiscHTML(item,d)}${n>1?`<b class="jw-num">DISC ${d.n}</b>`:""}</button>`:"";
  const total=L+1;
  const z=i=>`--zr:${total-i};--zl:${i+1}`;
  let h=`<div class="jv-base">${jewelTrayHTML(item,true)}${disc(n%2?ds[n-1]:null)}${jewelBarHTML(item)}<i class="cs-wall bw"></i></div>`;
  for(let i=L-1;i>=0;i--)h+=`<div class="jv-leaf" data-leaf="${i+1}" style="${z(i+1)}"><div class="jv-face">${jewelTrayHTML(item,false)}${disc(ds[2*i])}</div><div class="jv-face back">${jewelTrayHTML(item,false)}${disc(ds[2*i+1])}</div></div>`;
  h+=`<div class="jv-rear"><div class="jw-lid"><div class="jw-ins"><img src="/jewel/back/${item.id}" alt="Back cover" onload="jewelFit(this)" onerror="const b=document.getElementById('jvBack');if(b)b.remove();this.remove()"></div></div></div>`;
  h+=caseLidHTML(item,`<div class="jv-leaf jv-lid" data-leaf="0" style="${z(0)}"><div class="jv-face">${jewelLidHTML(item)}</div><div class="jv-face back">${jewelPageHTML(item)}</div><i class="cs-wall lw"></i></div>`);
  return `<div class="jv ${discCase(item)||""}" id="jewelView"><div class="jv-top"><h2>${n>1?n+" discs in this case":"In the case"}</h2><span>Click ${n>1?"a":"the"} ${discWord(item)} to take it out</span></div>`+
    `<div class="jv-stage"><div class="jv-book shut">${h}</div></div>`+
    `<div class="jv-bar">${n>1?ds.map(d=>`<button class="jv-tab" data-jt="${d.n}">Disc ${d.n}</button>`).join(""):""}`+
    `<button class="pillbtn" id="jvPlay">▶ Play</button><button class="jv-tab" id="jvShut">Close case</button><button class="jv-tab" id="jvBack">Back cover</button></div><div class="jv-file" id="jvFile"></div></div>`;
}
function bindJewel(item){
  const root=$("jewelView");if(!root)return;
  const ds=jewelDiscs(item),n=ds.length,book=root.querySelector(".jv-book");
  let cur=ds[0],out=false,open=false,rear=false;
  const draw=()=>{
    const k=ds.indexOf(cur),turned=open?1+Math.floor((k+1)/2):0;
    if(open)rear=false;
    book.classList.toggle("shut",!open);book.classList.toggle("rear",rear);
    const bb=$("jvBack");if(bb){bb.classList.toggle("on",rear);bb.textContent=rear?"Front cover":"Back cover"}
    root.querySelectorAll(".jv-leaf").forEach(l=>l.classList.toggle("turned",+l.dataset.leaf<turned));
    root.querySelectorAll(".jv-disc").forEach(b=>{
      const me=+b.dataset.jv===cur.n;b.classList.toggle("out",open&&out&&me);b.tabIndex=open&&me?0:-1});
    root.querySelectorAll("[data-jt]").forEach(b=>b.classList.toggle("on",open&&+b.dataset.jt===cur.n));
    $("jvPlay").textContent="▶ Play"+(n>1?" Disc "+cur.n:"");
    $("jvShut").textContent=open?"Close case":"Open case";
    $("jvFile").textContent=(cur.path||"").split(String.fromCharCode(92)).pop();
  };
  const show=(d,pull)=>{
    const wait=!open||ds.indexOf(d)!==ds.indexOf(cur);
    cur=d;open=true;out=false;draw();
    if(pull)setTimeout(()=>{if(root.isConnected&&cur===d&&open){out=true;draw()}},wait?800:0);
  };
  root.querySelectorAll(".jv-disc").forEach(b=>b.onclick=e=>{
    e.stopPropagation();const d=ds.find(x=>x.n===+b.dataset.jv);
    if(open&&d===cur){out=!out;draw()}else show(d,true)});
  root.querySelectorAll("[data-jt]").forEach(b=>b.onclick=()=>show(ds.find(x=>x.n===+b.dataset.jt),true));
  root.querySelector(".jv-lid").onclick=()=>{if(open){open=false;out=false;draw()}else show(cur,false)};
  $("jvShut").onclick=()=>{if(open){open=false;out=false;draw()}else show(cur,false)};
  if($("jvBack"))$("jvBack").onclick=()=>{open=false;out=false;rear=!rear;draw()};
  $("jvPlay").onclick=()=>playGame(item,cur.path,item.title+(n>1?" — Disc "+cur.n:""));
  draw();
  const want=jewelWant&&jewelWant.id===item.id?ds.find(d=>d.n===jewelWant.n):null;
  if(want)setTimeout(()=>{if(root.isConnected)root.scrollIntoView({block:"center",behavior:"smooth"})},250);
  setTimeout(()=>{if(root.isConnected&&!open)show(want||cur,!!want)},500);
}

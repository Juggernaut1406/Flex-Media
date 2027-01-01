// ---- the emulators' own settings and buttons, in the app
let esList=null,esNow=null,esTab="",esPad=0,esWait=null,esPend=[],esTimer=0,esFind="";
const ES_TABS=["Picture","Screen effects","Playing","Sound"],ES_PHYS={A:"A",B:"B",X:"X",Y:"Y",LB:"LB",RB:"RB",LT:"LT",RT:"RT",Back:"View",Start:"Menu",LS:"Left stick press",RS:"Right stick press",Up:"D-pad up",Down:"D-pad down",Left:"D-pad left",Right:"D-pad right"};
// where each button is on the picture: [x, y, side its name goes to]
const ES_AT={LT:[172,44,0],LB:[172,82,0],LS:[186,158,0],Up:[252,204,0],Left:[228,228,0],Right:[276,228,0],Down:[252,252,0],Back:[272,154,0],Start:[328,154,1],RT:[428,44,1],RB:[428,82,1],Y:[414,126,1],X:[382,158,1],B:[446,158,1],A:[414,190,1],RS:[348,228,1]};
const ES_SIGN={Up:"\u2191",Down:"\u2193",Left:"\u2190",Right:"\u2192",Triangle:"\u25b3",Circle:"\u25cb",Cross:"\u2715",Square:"\u25a1",Minus:"\u2212",Plus:"+","C up":"C\u2191","C down":"C\u2193","C left":"C\u2190","C right":"C\u2192"};
const esPadSvg=()=>`<svg viewBox="0 0 600 380" aria-hidden="true"><defs><linearGradient id="esg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3f49"/><stop offset="1" stop-color="#1d1f25"/></linearGradient></defs>
  <path d="M142 62q0-34 34-34h16q20 0 20 20v22h-70zM458 62q0-34-34-34h-16q-20 0-20 20v22h70z" fill="#2a2d35"/><path d="M132 92q4-22 30-22h46q16 0 24 10h136q8-10 24-10h46q26 0 30 22z" fill="#323640"/>
  <path d="M196 88h208q44 0 66 40 34 66 46 148 6 62-34 68-34 4-66-46-18-28-46-28H230q-28 0-46 28-32 50-66 46-40-6-34-68 12-82 46-148 22-40 66-40z" fill="url(#esg)" stroke="#565b67" stroke-width="2"/>
  <circle cx="300" cy="118" r="15" fill="#15161a" stroke="#6b707c"/><circle cx="186" cy="158" r="31" fill="#15161a" stroke="#565b67" stroke-width="2"/><circle cx="348" cy="228" r="31" fill="#15161a" stroke="#565b67" stroke-width="2"/><path d="M240 194h24v22h22v24h-22v22h-24v-22h-22v-24h22z" fill="#15161a" stroke="#565b67" stroke-width="2"/></svg>`;
async function esOpen(id){
  document.getElementById("emuSet")?.remove();const d=document.createElement("dialog");d.id="emuSet";d.setAttribute("aria-label","Emulator settings");d.innerHTML=`<div class="es-wait">Looking at your emulators\u2026</div>`;document.body.appendChild(d);
  d.addEventListener("close",()=>{esStop();esFlush();d.remove()});d.addEventListener("cancel",e=>{if(esWait){e.preventDefault();esStop();esDraw()}});d.showModal();
  try{esList=(await (await fetch("/api/emusettings/list")).json()).emulators||[]}catch(e){esList=[]}
  if(!d.isConnected)return;if(!esList.length){d.innerHTML=`<button type="button" class="ei-x" data-es="close" aria-label="Close">\u2715</button><div class="es-wait">No emulators are in use yet. Set one up in Settings, Emulators.</div>`;d.onclick=esClick;return}
  d.innerHTML=`<nav aria-label="Emulators">${esList.map(r=>`<button type="button" data-esid="${esc(r.id)}"><img src="/sysart/${sysSlug(r.systems[0]||"")}" alt="" onerror="this.style.visibility='hidden'"><span><b>${esc(r.name)}</b><small>${esc(r.systems.slice(0,3).join(", "))}</small></span></button>`).join("")}</nav><section><button type="button" class="ei-x" data-es="close" aria-label="Close">\u2715</button><div id="esBody"></div></section>`;
  d.onclick=esClick;d.onchange=esChange;d.oninput=e=>{if(e.target.type==="range")e.target.nextElementSibling.textContent=e.target.value;if(e.target.id==="esFind"){esFind=e.target.value;esRows()}};
  esShow(esList.some(r=>r.id===id)?id:esList[0].id)}
async function esShow(id){
  await esFlush();esStop();const b=$("esBody"),r=esList.find(x=>x.id===id);document.querySelectorAll("#emuSet nav button").forEach(x=>{const on=x.dataset.esid===id;x.classList.toggle("on",on);x.setAttribute("aria-current",on);if(on)x.scrollIntoView({block:"nearest"})});
  b.innerHTML=`<div class="es-wait">Reading its settings\u2026</div>`;let j=null;try{j=await (await fetch("/api/emusettings?id="+encodeURIComponent(id))).json()}catch(e){}
  if(!$("esBody"))return;if(!j||!j.ok){esNow=null;b.innerHTML=`<h2>${esc(r.name)}</h2><p class="es-none">${esc((j&&j.error)||"Its settings could not be read")}. You can still change them in the emulator itself.</p><div class="setbtns"><button type="button" class="primary" data-es="run">Open ${esc(r.name)}</button></div>`;b.dataset.sys=r.systems[0];b.dataset.name=r.name;return}
  esNow=j;esPad=0;esFind="";if(!esTabs().includes(esTab))esTab=esTabs()[0];esDraw()}
const esTabs=()=>[...ES_TABS.filter(t=>esNow.rows.some(r=>r.group===t)),...(esNow.pads.length?["Buttons"]:[]),"Everything"];
function esField(r,i){const id="es"+i,v=r.value;
  if(r.type==="bool"){const on=v===r.options[0][0];return `<label class="es-row"><span><b>${esc(r.name)}</b>${r.hint?`<small>${esc(r.hint)}</small>`:""}</span><input type="checkbox" class="es-sw" role="switch" data-row="${i}" ${on?"checked":""}></label>`}
  if(r.type==="range"){const n=v==null?r.options[1]:Math.round(+v);return `<label class="es-row"><span><b>${esc(r.name)}</b>${r.hint?`<small>${esc(r.hint)}</small>`:""}</span><span class="es-rg"><input type="range" data-row="${i}" min="${r.options[0]}" max="${r.options[1]}" value="${n}"><output>${n}</output></span></label>`}
  return `<label class="es-row"><span><b>${esc(r.name)}</b>${r.hint?`<small>${esc(r.hint)}</small>`:""}</span><select data-row="${i}">${v==null||v===""&&!r.options.some(o=>o[0]==="")?'<option value="" selected disabled>As the emulator has it</option>':""}${r.options.map(([a,n])=>`<option value="${esc(a)}" ${a===v?"selected":""}>${esc(n)}</option>`).join("")}</select></label>`}
function esRows(){const q=esFind.trim().toLowerCase(),box=$("esEvery");if(!box)return;let sec=null;const l=esNow.every.map((r,i)=>[r,i]).filter(([r])=>!q||(r[1]+" "+r[2]+" "+r[4]).toLowerCase().includes(q)),cut=l.slice(0,250);
  box.innerHTML=cut.map(([r,i])=>{const h=r[1]!==sec?`<h4>${esc(sec=r[1])||"General"}</h4>`:"";const b=/^(true|false)$/i.test(r[3])||/^(yes|no)$/i.test(r[3]);return h+`<label class="es-row es-raw"><span><b>${esc(r[2])}</b>${r[4]?`<small>${esc(r[4])}</small>`:""}</span>${b?`<input type="checkbox" class="es-sw" role="switch" data-every="${i}" ${/^(true|yes)$/i.test(r[3])?"checked":""}>`:`<input type="text" data-every="${i}" value="${esc(r[3])}" spellcheck="false">`}</label>`}).join("")+(l.length>250?`<p class="es-none">${l.length-250} more. Type part of a name to find them.</p>`:l.length?"":`<p class="es-none">Nothing has that name.</p>`)}
function esDraw(){
  const b=$("esBody");if(!b||!esNow)return;const j=esNow,top=b.scrollTop;
  b.innerHTML=`<h2>${esc(j.name)}</h2>${j.open?`<p class="es-open">${esc(j.name)} is open. Close it first, or it will write its old settings back. <button type="button" data-es="again">Check again</button></p>`:""}
   <div class="es-tabs" role="tablist">${esTabs().map(t=>`<button type="button" role="tab" data-tab="${t}" aria-selected="${t===esTab}" class="${t===esTab?"on":""}">${t}</button>`).join("")}</div><div class="es-page ${j.open?"off":""}">${
   esTab==="Buttons"?esButtons():esTab==="Everything"?`<p class="es-tip">Every line in ${esc(j.name)}\u2019s own settings file, by its own name. Change only what you know.</p><input type="search" id="esFind" placeholder="Find a setting" value="${esc(esFind)}" aria-label="Find a setting"><div id="esEvery"></div>`:j.rows.map((r,i)=>r.group===esTab?esField(r,i):"").join("")}</div>
   <footer><span id="esSaid" role="status">${j.backup?"Your first settings are kept safe.":"Before the first change, your settings are copied to a safe place."}</span>${j.backup?'<button type="button" data-es="back">Put my old settings back</button>':""}</footer>`;
  b.scrollTop=top;if(esTab==="Everything")esRows()}
function esButtons(){const p=esNow.pads[esPad];if(!p)return "";const pick=esNow.pads.length>1?`<div class="es-pads">${esNow.pads.map((q,i)=>`<button type="button" data-pad="${i}" class="${i===esPad?"on":""}">${esc(q.name)}</button>`).join("")}</div>`:"";
  if(!p.ok)return pick+`<p class="es-none">${esc(esNow.name)} has no Xbox-style controller set up for this yet. Set one up in the emulator once, and its buttons can be changed here.</p>`;
  const by={};for(const [n,l] of p.buttons)if(p.now[n])(by[p.now[n]]=by[p.now[n]]||[]).push(l);
  return pick+`<div class="es-map"><div class="es-pic">${esPadSvg()}${Object.entries(ES_AT).map(([k,[x,y]])=>`<span class="es-dot${by[k]?" on":""}" data-phys="${k}" title="${ES_PHYS[k]}: ${by[k]?esc(by[k].join(", ")):"not used"}" style="left:${x/6}%;top:${y/3.8}%">${by[k]?esc(ES_SIGN[by[k][0]]||by[k][0].replace(/ (button|stick press)$/,"")):""}</span>`).join("")}</div>
   <div class="es-list">${p.buttons.map(([n,l])=>`<div class="es-b${esWait===n?" wait":""}"><b>${esc(l)}</b><button type="button" data-set="${esc(n)}">${esWait===n?"Press it on your controller\u2026":p.now[n]?ES_PHYS[p.now[n]]:"Stick or other"}</button><select data-pick="${esc(n)}" aria-label="Button for ${esc(l)}"><option value="" ${p.now[n]?"":"selected"} disabled>Pick</option>${Object.entries(ES_PHYS).map(([k,v])=>`<option value="${k}" ${p.now[n]===k?"selected":""}>${v}</option>`).join("")}</select></div>`).join("")}</div></div><p class="es-tip">Press a name, then press the button on your controller. If that button was already used, the two change places. This is for player 1.</p>`}
const esSay=t=>{const s=$("esSaid");if(s)s.textContent=t};
async function esSend(what,body){esSay("Saving\u2026");let j=null;try{j=await post("/api/emusettings/"+what,{id:esNow.id,...body})}catch(e){}
  if(!j||!j.ok){toast((j&&j.error)||"That could not be saved");if(esNow&&$("esBody")){const f=await (await fetch("/api/emusettings?id="+encodeURIComponent(esNow.id))).json().catch(()=>null);if(f&&f.ok)esNow=f;esDraw()}return false}
  if(esNow&&j.id===esNow.id){esNow=j;if($("esBody"))esDraw();esSay(what==="restore"?"Your old settings are back.":"Saved. It counts the next time you start a game.")}return true}
async function esFlush(){clearTimeout(esTimer);esTimer=0;if(!esPend.length||!esNow)return;const c=esPend;esPend=[];await esSend("set",{changes:c})}
function esPut(c){esPend=esPend.filter(x=>x.at!==c.at||x.sec!==c.sec||x.key!==c.key).concat(c);clearTimeout(esTimer);esTimer=setTimeout(esFlush,450);esSay("Saving\u2026")}
function esChange(e){const t=e.target,d=t.dataset;
  if(d.row!==undefined){const r=esNow.rows[+d.row],v=r.type==="bool"?r.options[t.checked?0:1][0]:t.value;r.value=v;esPut({at:r.at,sec:r.sec,key:r.key,value:v})}
  else if(d.every!==undefined){const r=esNow.every[+d.every],yn=/^(yes|no)$/i.test(r[3]),cap=/^[A-Z]/.test(r[3]);let v=t.type==="checkbox"?(yn?(t.checked?"yes":"no"):(t.checked?"true":"false")):t.value;if(t.type==="checkbox"&&cap)v=v[0].toUpperCase()+v.slice(1);r[3]=v;esPut({at:r[0],sec:r[1],key:r[2],value:v})}
  else if(d.pick)esAssign(d.pick,t.value)}
function esAssign(name,phys){const p=esNow.pads[esPad],was=p.now[name],c={[name]:phys};esStop();if(was===phys){esDraw();return}
  const other=p.buttons.find(([n])=>n!==name&&p.now[n]===phys);if(other&&was)c[other[0]]=was;esSend("buttons",{pad:p.id,changes:c})}
function esStop(){if(esStop.raf)cancelAnimationFrame(esStop.raf);esStop.raf=0;esWait=null}
function esListen(name){esStop();esWait=name;esDraw();const order=["A","B","X","Y","LB","RB","LT","RT","Back","Start","LS","RS","Up","Down","Left","Right"];let free=false;
  const f=()=>{if(esWait!==name||!$("esBody"))return;let hit=null;for(const p of navigator.getGamepads?navigator.getGamepads():[])if(p&&p.mapping==="standard"){const i=p.buttons.findIndex((b,k)=>k<16&&(b.pressed||b.value>.6));if(i>=0)hit=order[i]}
    if(!hit)free=true;else if(free){esAssign(name,hit);return}esStop.raf=requestAnimationFrame(f)};f()}
async function esClick(e){const b=e.target.closest("button,[data-phys]");if(e.target.id==="emuSet"){e.target.close();return}if(!b)return;const d=b.dataset;
  if(d.esid)esShow(d.esid);else if(d.tab){await esFlush();esStop();esTab=d.tab;esDraw();$("esBody").scrollTop=0}else if(d.pad!==undefined){esStop();esPad=+d.pad;esDraw()}
  else if(d.set)esWait===d.set?(esStop(),esDraw()):esListen(d.set)
  else if(d.phys){const p=esNow.pads[esPad],n=p.buttons.find(([x])=>p.now[x]===d.phys);if(n)esListen(n[0])}
  else if(d.es==="close")$("emuSet").close();else if(d.es==="again")esShow(esNow.id)
  else if(d.es==="back"){if(!b.dataset.sure){b.dataset.sure=1;b.textContent="Press again to put them back";return}esPend=[];await esSend("restore",{})}
  else if(d.es==="run"){const x=$("esBody").dataset;await post("/api/emulators/open",{system:x.sys,name:x.name,what:"run"}).catch(()=>null)}}

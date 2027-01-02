// ---- who's playing: players and controllers before a game starts
async function playGame(item,path,label){
  const what=label||item.title;
  if(goBusy)return;
  const start=async pads=>{
    const body={id:item.id};if(path)body.path=path;if(pads!==undefined)body.pads=pads;
    const send=async more=>{const j=await post("/api/launch-game",{...body,...more}).catch(()=>({ok:false}));
      if(!j.ok)toast(j.error||"Could not launch that game");return j};
    // anything that would stop it is said before the show, not after
    if(!(await send({check:true})).ok)return false;
    goInside(item,path,async()=>{const j=await send({});if(j.ok){toast("Playing via "+j.emulator);MemberCard.note("game",item.id,item.title)}return j.ok});
    return true;
  };
  let j={};try{j=await (await fetch("/api/pads?id="+encodeURIComponent(item.id))).json()}catch(e){}
  goPlayers=1;if(!j.can)return start();
  whosPlaying(item,j,start);
}
function whosPlaying(item,first,start){
  const old=$("whoPlays");if(old)old.remove();
  const plan=Object.assign({max:4,own:4,emulator:"",retro:false,fixed:false,kind:""},first.plan),alone=plan.kind==="alone";
  const back=document.activeElement,el=document.createElement("div");
  el.id="whoPlays";el.innerHTML=`<div class="wp" role="dialog" aria-modal="true" aria-label="Who's playing"><h2>Who's playing?</h2><p class="wp-g">${esc(item.title)}</p>
    <div class="wp-n" role="group" aria-label="How many players">${[1,2,3,4].slice(0,plan.max).map(n=>`<button data-n="${n}">${n}</button>`).join("")}<span>${plan.max>1?"players":"player"}</span></div>
    <div class="wp-r"></div><p class="wp-h" aria-live="polite"></p>
    <div class="wp-b"><button class="pillbtn" id="wpGo">Play</button><button class="ghostbtn" id="wpOwn">Use the emulator's own setup</button><button class="ghostbtn" id="wpNo">Cancel</button></div></div>`;
  document.body.appendChild(el);
  let pads=first.pads||[],picks=[null],chose=false,seen="",held=new Set(pads.filter(p=>p.on).map(p=>p.slot)),live=true;
  const have=s=>pads.some(p=>p.slot===s);
  const size=n=>{picks=picks.slice(0,n);while(picks.length<n)picks.push(null);fill()};
  const fill=()=>{picks=picks.map(s=>s!==null&&have(s)?s:null);
    for(const p of pads){if(picks.includes(p.slot))continue;const i=picks.indexOf(null);if(i<0)break;picks[i]=p.slot}};
  const give=(row,slot)=>{const at=picks.indexOf(slot);if(at===row)return;if(at>=0)picks[at]=picks[row];picks[row]=slot;post("/api/pads",{buzz:slot}).catch(()=>{});draw(true)};
  const draw=force=>{
    // one player in the person's own emulator, which looks after itself
    const solo=alone&&picks.length===1,tap=picks.length>plan.own;
    const key=JSON.stringify([picks,pads.map(p=>[p.slot,p.name,p.guest])]);
    if(force||key!==seen){seen=key;
      el.querySelectorAll("[data-n]").forEach(b=>{const on=+b.dataset.n===picks.length;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)});
      el.querySelector(".wp-r").innerHTML=solo?"":picks.map((s,i)=>`<div class="wp-p"><b>Player ${i+1}</b><div>${pads.length?pads.map(p=>`<button data-row="${i}" data-slot="${p.slot}" ${plan.fixed?"disabled ":""}class="${p.slot===s?"on":""}" aria-pressed="${p.slot===s}"><i></i>${esc(p.name)} ${p.slot+1}${p.guest&&first.parsec?" <small>maybe a Parsec guest</small>":""}</button>`).join(""):"<em>Turn a controller on</em>"}</div></div>`).join("");
      if(!plan.fixed)el.querySelectorAll("[data-row]").forEach(b=>b.onclick=()=>give(+b.dataset.row,+b.dataset.slot));
      const miss=picks.filter(s=>s===null).length;
      el.querySelector(".wp-h").textContent=!pads.length?"No controller is on yet. Turn one on, or have your friend join, and it shows up here.":miss?"Waiting for "+(miss>1?miss+" more controllers":"one more controller")+". It shows up here by itself.":plan.fixed?"Press a button to see which one is yours. This emulator always goes in this order: to swap, turn the controllers off, then back on in the order you want.":"Press a button on a controller to see which one it is. Click one to swap.";
      if(solo)el.querySelector(".wp-h").textContent=`One player opens in ${plan.emulator} with your own setup.${plan.max>1?" Playing together? Pick how many.":""}`;
      else if(tap&&!miss&&pads.length)el.querySelector(".wp-h").textContent+=` This many play in RetroArch, so games you saved in ${plan.emulator} won't be there.`;
      $("wpOwn").hidden=solo||plan.fixed;
      $("wpGo").textContent=pads.length||solo?"Play":"Play without one";$("wpGo").disabled=!solo&&!!pads.length&&miss>0;
    }
    el.querySelectorAll("[data-slot]").forEach(b=>{const p=pads.find(x=>x.slot===+b.dataset.slot);b.classList.toggle("lit",!!(p&&p.on))});
  };
  const shut=()=>{live=false;document.removeEventListener("keydown",keys,true);el.remove();if(back&&back.isConnected)back.focus({preventScroll:true})};
  const keys=e=>{
    if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();shut();return}
    if(e.key==="Tab"){const f=[...el.querySelectorAll("button:not(:disabled)")],i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus()}
    e.stopPropagation()};
  document.addEventListener("keydown",keys,true);
  el.onclick=e=>{if(e.target===el)shut()};
  el.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{chose=true;size(+b.dataset.n);draw(true)});
  const go=async pads=>{goPlayers=picks.length;el.querySelectorAll("button").forEach(b=>b.disabled=true);live=false;const ok=await start(pads);if(ok)shut();else{live=true;el.querySelectorAll("button").forEach(b=>b.disabled=false);draw(true);listen()}};
  $("wpGo").onclick=()=>go(pads.length&&!plan.fixed&&!(alone&&picks.length===1)?picks.slice():"own");$("wpOwn").onclick=()=>go("own");$("wpNo").onclick=shut;
  const take=now=>{pads=now;
    // everybody whose controller is on plays, until a number is picked
    if(plan.fixed)picks=picks.map(()=>null);
    if(!chose)size(alone?1:Math.max(1,Math.min(plan.max,pads.length)));else fill();
    held=new Set(pads.filter(p=>p.on).map(p=>p.slot));draw()};
  const listen=async()=>{while(live&&el.isConnected){let j;try{j=await (await fetch("/api/pads?listen=1")).json()}catch(e){await new Promise(r=>setTimeout(r,800));continue}
    if(!live)return;take(j.pads||[])}};
  take(pads);$("wpGo").focus({preventScroll:true});listen();
}
// Arcade games never had a case: a cabinet, lit up on hover.
function cabinetHTML(item,overlay=true){
  const t=esc(item.title),n=item.title.length,fs=n>40?4.2:n>28?5.2:n>18?6.6:n>10?8.6:11;
  let h=0;for(const c of item.title)h=(h*31+c.charCodeAt(0))%360;
  return `<div class="poster cab" style="--h:${h}"><canvas class="c3" data-cab="${item.id}"></canvas><div class="cb-body"></div>`+
    `<div class="cb-marq${item.sign?"":" made"}"><span style="font-size:${fs}cqw">${t}</span>`+
    (item.sign?`<img loading="lazy" src="/arcade/sign/${item.id}" alt="${t}" onload="if(this.naturalWidth/this.naturalHeight>3.9){const m=this.parentNode;m.classList.add('wide');m.style.setProperty('--sg','url('+this.src+')')}" onerror="this.parentNode.classList.add('made');this.remove()">`:"")+`</div>`+
    `<div class="cb-scr"><div class="cb-ttl"><b>${t}</b><i>INSERT COIN</i></div>`+
    `<img loading="lazy" src="${item.scr?"/arcade/screen/"+item.id:"/gameimg/"+item.id+"/snap"}" alt="" onload="this.parentNode.classList.add('ok')" onerror="if(this.dataset.b)this.remove();else{this.dataset.b=1;this.src='/poster/${item.id}'}"></div>`+
    `<div class="cb-glass"></div>`+(overlay?`<div class="playov"><span>\u25b6</span></div>`:"")+`</div>`;
}
// Hovering a cabinet plays the game on its screen.
function cabinetPlay(card,item){
  clearTimeout(previewTimer);
  previewTimer=setTimeout(()=>{
    stopPreview();const scr=card.querySelector(".cb-scr");if(!scr||scr.parentNode.classList.contains("c3ok")||!card.matches(":hover"))return;
    const v=document.createElement("video");v.className="cb-vid";v.muted=true;v.playsInline=true;v.autoplay=true;v.loop=true;
    v.src="/gamevideo/"+item.id;v.onplaying=()=>v.classList.add("on");v.onerror=()=>v.remove();
    scr.appendChild(v);previewEl=v;v.play().catch(()=>{});
  },260);
}
// One upright cabinet, drawn once; each game brings its sign and screen.
function drawCabinet(){
  const btn=(x,y,c,d)=>`<ellipse cx="${x}" cy="${y+7}" rx="27" ry="17" fill="#000" fill-opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="27" ry="17" fill="${d}"/><ellipse cx="${x}" cy="${y-5}" rx="21" ry="13" fill="${c}"/><ellipse cx="${x-6}" cy="${y-10}" rx="9" ry="4" fill="#fff" fill-opacity=".55"/>`;
  const stick=(x,y,g)=>`<ellipse cx="${x}" cy="${y+8}" rx="40" ry="22" fill="#000" fill-opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="36" ry="19" fill="url(#mt)"/><ellipse cx="${x}" cy="${y-2}" rx="24" ry="12" fill="#111"/><path d="M${x-8} ${y-4}l2 -74h12l2 74z" fill="url(#rod)"/><circle cx="${x}" cy="${y-98}" r="35" fill="url(#${g})"/><ellipse cx="${x-11}" cy="${y-112}" rx="10" ry="7" fill="#fff" fill-opacity=".7"/>`;
  const six=(x,c1,d1,c2,d2)=>[[0,8],[66,-6],[132,-4]].map(([a,b])=>btn(x+a,1142+b,c1,d1)).join("")+[[-8,50],[60,36],[128,38]].map(([a,b])=>btn(x+a,1142+b,c2,d2)).join("");
  const coin=x=>`<rect x="${x}" y="1392" width="86" height="118" rx="9" fill="#0b0c0e" stroke="#6b7079" stroke-width="4"/><rect x="${x+10}" y="1402" width="66" height="62" rx="5" fill="url(#lamp)"/><text x="${x+43}" y="1441" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="25" fill="#fff3e6">25\u00a2</text><rect x="${x+38}" y="1472" width="10" height="30" rx="4" fill="#000" stroke="#8b9099" stroke-width="2"/>`;
  const lg=(id,x,y,st)=>`<linearGradient id="${id}" x1="0" y1="0" x2="${x}" y2="${y}">${st.map(([o,c,q])=>`<stop offset="${o}" stop-color="${c}"${q!=null?` stop-opacity="${q}"`:""}/>`).join("")}</linearGradient>`;
  const ball=(id,a,b,c)=>`<radialGradient id="${id}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
  let slits="";for(let i=0;i<15;i++)slits+=`<rect x="${326+i*24}" y="352" width="9" height="34" rx="4.5" fill="#000"/><rect x="${327+i*24}" y="386" width="7" height="2" fill="#fff" fill-opacity=".18"/>`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1780"><defs>${lg("bd",1,0,[[0,"#0b0c0f"],[.06,"#24262d"],[.14,"#17181d"],[.86,"#15161a"],[.94,"#24262d"],[1,"#08090b"]])}${lg("tm",1,0,[[0,"#7d0d14"],[.35,"#ff4a4f"],[.6,"#d3141d"],[1,"#5d060b"]])}${lg("pn",0,1,[[0,"#23252c"],[.5,"#15171b"],[1,"#0c0d10"]])}${lg("cp",0,1,[[0,"#33363f"],[.35,"#1f2127"],[1,"#121317"]])}${lg("lip",0,1,[[0,"#4d515c"],[.2,"#1d1f25"],[1,"#08090b"]])}${lg("mt",1,1,[[0,"#f3f5f8"],[.4,"#8d939d"],[.7,"#cfd4db"],[1,"#4b5059"]])}${lg("rod",1,0,[[0,"#5c616a"],[.4,"#f4f6f8"],[1,"#4a4e56"]])}${lg("lamp",0,1,[[0,"#ff7a4d"],[1,"#b31d0a"]])}${lg("bl",1,0,[[0,"#000"],[1,"#24262d"]])}${lg("br",1,0,[[0,"#24262d"],[1,"#000"]])}${lg("bt",0,1,[[0,"#000"],[1,"#1b1d22"]])}${lg("bb",0,1,[[0,"#2c2f37"],[1,"#101115"]])}${ball("rb","#ff9a94","#dd1a26","#6d0510")}${ball("bb2","#9cc6ff","#1c62d6","#082a70")}<radialGradient id="fl"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>`+
    `<ellipse cx="500" cy="1752" rx="490" ry="28" fill="url(#fl)"/>`+
    `<path d="M78 14H922Q942 14 942 34V336L916 372V1040L984 1196V1262L930 1290V1744H70V1290L16 1262V1196L84 1040V372L58 336V34Q58 14 78 14Z" fill="url(#bd)"/>`+
    `<path d="M78 14H922Q942 14 942 34V336L916 372V1040L984 1196V1262L930 1290V1744M70 1744V1290L16 1262V1196L84 1040V372L58 336V34Q58 14 78 14" fill="none" stroke="url(#tm)" stroke-width="13" stroke-linejoin="round"/>`+
    `<rect x="84" y="38" width="832" height="280" rx="10" fill="#050506" stroke="#4a4e58" stroke-width="5"/><rect x="92" y="46" width="816" height="264" rx="6" fill="none" stroke="#000" stroke-width="8"/>`+
    `<path d="M92 330H908L892 404H108Z" fill="url(#pn)"/>${slits}`+
    `<path d="M108 404H892L822 470H178Z" fill="url(#bt)"/><path d="M108 404L178 470V1000L108 1050Z" fill="url(#bl)"/><path d="M892 404L822 470V1000L892 1050Z" fill="url(#br)"/><path d="M178 1000H822L892 1050H108Z" fill="url(#bb)"/>`+
    `<rect x="178" y="470" width="644" height="530" rx="8" fill="#060607"/><rect x="194" y="484" width="612" height="502" rx="34" fill="#000" stroke="#2c2f36" stroke-width="5"/>`+
    `<path d="M106 1050H894L972 1204H28Z" fill="url(#cp)"/><path d="M106 1050H894L898 1058H102Z" fill="#fff" fill-opacity=".22"/><path d="M52 1168H948L954 1180H46Z" fill="#d3141d"/><path d="M59 1154H941L945 1162H55Z" fill="#f0b429"/>`+
    stick(170,1132,"rb")+six(262,"#ff5c55","#8d0e14","#ffd24a","#8f6400")+stick(596,1132,"bb2")+six(688,"#58a0ff","#0d3b91","#f4f6f9","#7c828c")+
    `<circle cx="478" cy="1088" r="11" fill="#f4f6f9" stroke="#5b606a" stroke-width="3"/><circle cx="522" cy="1088" r="11" fill="#f4f6f9" stroke="#5b606a" stroke-width="3"/>`+
    `<path d="M28 1204H972V1246Q972 1258 960 1258H40Q28 1258 28 1246Z" fill="url(#lip)"/>`+
    `<path d="M92 1290H908V1690H92Z" fill="url(#pn)"/><path d="M92 1290H908V1318H92Z" fill="#000" fill-opacity=".5"/>`+
    `<rect x="352" y="1350" width="296" height="292" rx="12" fill="url(#mt)"/><rect x="362" y="1360" width="276" height="272" rx="8" fill="#1a1c21" stroke="#000" stroke-width="3"/>${coin(396)}${coin(518)}<rect x="400" y="1540" width="78" height="62" rx="6" fill="#08090a" stroke="#5a5f69" stroke-width="4"/><rect x="522" y="1540" width="78" height="62" rx="6" fill="#08090a" stroke="#5a5f69" stroke-width="4"/><circle cx="500" cy="1572" r="12" fill="url(#mt)" stroke="#000" stroke-width="2"/><rect x="498" y="1565" width="4" height="13" fill="#000"/>`+
    `<path d="M84 1690H916V1744H84Z" fill="#08090b"/><path d="M84 1690H916V1696H84Z" fill="#fff" fill-opacity=".14"/></svg>`;
  const st=document.createElement("style");st.textContent=`.cb-body{background:url("data:image/svg+xml,${encodeURIComponent(svg)}") center/100% 100% no-repeat}`;document.head.append(st);
}
drawCabinet();
function gameCardArt(item){
  const eb=eboxHTML(item);if(eb)return eb;
  const pak=CART_PAKS[item.system];if(pak)return cartPakHTML(item,pak);
  if(discCase(item))return jewelCardHTML(item);
  if(item.system==="Nintendo 64")return n64BoxHTML(item);
  if(CABINETS.has(item.system))return cabinetHTML(item);
  return cartPakHTML(item,GENERIC_PAK);
}
function posterHTML(item,overlay=true){
  if(item.kind==="game"&&CABINETS.has(item.system))return cabinetHTML(item,overlay);
  if(item.kind==="game"&&jewelDiscs(item).length<2){const eb=eboxHTML(item,overlay);if(eb)return eb}
  if(item.kind==="game")return gameBoxHTML(item,overlay);
  if(item.kind==="movie"||item.kind==="show")return mvCaseHTML(item,"",overlay);
  return `<div class="poster"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div>`+
    `<img loading="lazy" src="/poster/${item.id}" alt="" onerror="this.remove()">`+
    (overlay?`<div class="playov"><span>▶</span></div>`:"")+`</div>`;
}
// What it came out on in the US, where the year alone gets it wrong: some
// older films only reached the US after tapes had ended, on DVD.
const US_RELEASE=[
  [/goku'?s? (?:and )?(?:the )?(?:fire|traffic)|bardock.*father|history of trunks/,"vhs"],
  [/bio-?broly|fusion reborn|wrath of the dragon|revenge of the sith|advent children|lucario|temple of the sea|mastermind of mirage|champion of the road|mashiba|grappler baki|yo,? son goku|hajime no ippo|boondocks|pokemon chronicles/,"dvd"]];
// Movies and shows: puffy clamshell VHS until 2005, then Blu-ray when the
// files are HD or Blu-ray rips, otherwise DVD.
function mvFormat(item){
  if(item.plain)return "vhs"; // no cover of its own: the video store has it on tape
  const y=+(item.year||item.era_year||0),name=String(item.title||"").toLowerCase().replace(/\u00e9/g,"e");
  for(const [re,f] of US_RELEASE)if(re.test(name))return f;
  if(item.kind==="movie"&&y>2005&&/^pokemon/.test(name))return "dvd";
  if(y&&y<2006)return "vhs";
  if(item.kind==="movie"&&+item.size>=2e9)return "bd"; // that big is HD even when the name does not say so
  const files=item.kind==="show"?(item.episodes||[]).slice(0,40).map(e=>e.path):[item.path,...(item.versions||[]).map(v=>v&&v.path)];
  return files.some(f=>/blu-?ray|bd-?rip|br-?rip|1080p|2160p|4k|uhd/i.test(String(f||"")))?"bd":"dvd";
}
function mvFit(img){
  const box=img.parentNode;if(!box||!img.naturalWidth)return;
  const r=img.naturalWidth/img.naturalHeight;
  box.style.setProperty("--art",'url("'+img.getAttribute("src")+'")');
  box.classList.add("ok");if(r>1)box.classList.add("wide");
}
// Family films and shows came in the puffy white case; most other films came
// in a printed cardboard sleeve, open at the side.
function tapeSleeve(item){
  return item.kind==="movie"&&!/disney|goofy|mickey|pixar|don bluth|land before time/i.test([item.title,item.studio,item.network,item.collection].join(" "));
}
function sleeveHTML(item,badge,overlay,art,label){
  const ink=`<div class="sl-ink">${art}></div>`;
  return `<div class="poster mvx mvx-sl"><canvas class="v3" data-vid="${item.id}"></canvas><div class="sl"><div class="sl-back"></div><div class="sl-bot">${ink}</div><div class="sl-in"></div>`+
    `<div class="sl-tape"><div class="tp-face">${label}</div><div class="tp-side"></div><div class="tp-top"></div></div>`+
    `<div class="sl-top">${ink}</div><div class="sl-front"><div class="mx-ins"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div>${art} onload="mvFit(this)"><em>${esc(item.title)}</em></div>`+
    (badge&&!item.cover?`<span class="badge${brandCls(badge)}">${esc(badge)}</span>`:"")+`<div class="mx-gloss"></div></div></div>`+
    `<span class="mx-tag">VHS</span>`+(overlay?`<div class="playov"><span>\u25b6</span></div>`:"")+`</div>`;
}
function mvCaseHTML(item,badge,overlay){
  const eb=eboxHTML(item,overlay);if(eb)return eb;
  const f=mvFormat(item),src="/cover/"+item.id;
  const label={vhs:"VHS",dvd:"DVD",bd:"Blu-ray"}[f];
  const art=`<img loading="lazy" src="${src}" alt="" onerror="this.remove()"`;
  const tapeLabel=`<div class="tp-label">${art}><b>${esc(item.title)}</b><i>VHS</i></div>`;
  if(f==="vhs"&&tapeSleeve(item))return sleeveHTML(item,badge,overlay,art,tapeLabel);
  const media=f==="vhs"
    ?`<div class="mx-hole"></div><div class="mx-tape">${tapeLabel}</div>`
    :`<div class="mx-disc">${art}><i></i></div>`;
  const flat=f==="vhs",base=`<div class="mx-base"><div class="mx-tray"></div>${flat?media:""}</div>`;
  return `<div class="poster mvx mvx-${f}"><canvas class="v3" data-vid="${item.id}"></canvas>`+(flat?base:`<div class="cs-case">${base}${media}<i class="cs-wall bw"></i><div class="cs-sp">${spineHTML(item,label,false)}<div class="cs-spin"></div>`)+
    `<div class="mx-lid"><div class="mx-out"><div class="mx-spine"></div>${f==="bd"?'<div class="mx-band">Blu-ray</div>':""}`+
    `<div class="mx-ins"><div class="ph"><b>${esc(initials(item.title))}</b><span>${esc(item.title)}</span></div>${art} onload="mvFit(this)"><em>${esc(item.title)}</em></div>`+
    (badge&&!item.cover?`<span class="badge${brandCls(badge)}">${esc(badge)}</span>`:"")+`<div class="mx-gloss"></div></div><div class="mx-in"></div>${flat?"":'<i class="cs-wall lw"></i>'}</div>${flat?"":"</div></div>"}`+
    `<span class="mx-tag">${label}</span>`+(overlay?`<div class="playov"><span>▶</span></div>`:"")+`</div>`;
}
function cardHTML(item){
  const badge=item.kind==="game"?(item.system||""):(item.network||item.studio||"");
  const sub=item.kind==="game"?[view==="games"&&libFilter&&libFilter.type==="system"?"":item.system,item.year,item.emulator?"":"No emulator yet"].filter(Boolean).join(" · "):
    [item.year,item.meta,item.collection&&item.collection!=="Standalone Movies"?item.collection:""].filter(Boolean).join(" · ");
  if(item.kind==="game")
    return `<div class="card" data-id="${item.id}">${gameCardArt(item)}
    <h3>${esc(item.title)}</h3><p>${esc(sub)||"&nbsp;"}</p></div>`;
  return `<div class="card" data-id="${item.id}">${mvCaseHTML(item,badge,true)}
    <h3>${esc(item.title)}</h3><p>${esc(sub)||"&nbsp;"}</p></div>`;
}
// a game's picture behind the top of its page, fading down into it
function gameTop(item){
  let a=$("gameAmb");if(a&&a.dataset.id===item.id)return;if(a)a.remove();
  a=document.createElement("div");a.id="gameAmb";a.className="play";a.dataset.id=item.id;a.setAttribute("aria-hidden","true");
  a.innerHTML='<div class="al"></div><div class="as"></div>';document.body.appendChild(a);
  const l=a.firstChild,im=new Image(),on=()=>requestAnimationFrame(()=>{a.classList.add("on");l.classList.add("on")});
  const soft=()=>{const c=document.createElement("canvas");c.width=26;c.height=16;c.getContext("2d").drawImage(im,0,0,26,16);l.prepend(c)};
  im.alt="";im.onerror=()=>{if(im._b)return on();im._b=1;im.src="/poster/"+item.id};
  im.onload=()=>{if(im._b)soft();else{if(im.naturalHeight>im.naturalWidth*.9){soft();im.className="tall"}l.append(im)}on()};im.src="/gameimg/"+item.id+"/snap";
}
function gameTopOff(){const a=$("gameAmb");if(!a)return;a.id="";a.remove()}
let previewTimer=null,previewEl=null;
let detailPreviewEl=null,detailPreviewTimer=null;
function stopDetailPreview(){
  clearTimeout(detailPreviewTimer);detailPreviewTimer=null;
  if(typeof stopGamePreview==="function")stopGamePreview();
  if(detailPreviewEl){try{detailPreviewEl.pause();detailPreviewEl.removeAttribute("src");detailPreviewEl.load()}catch(e){}
    detailPreviewEl.remove();detailPreviewEl=null}
}
function startDetailPreview(item,path){
  stopDetailPreview();
  if(item.kind==="game"){
    detailPreviewTimer=setTimeout(()=>{
      if(view!=="detail"||detailItem!==item)return;
      const hero=document.querySelector("#gameAmb .al");if(!hero)return;
      startGamePreview(item,hero,true);
    },500);
    return;
  }
  if(!path)return;
  detailPreviewTimer=setTimeout(()=>{
    if(view!=="detail"||detailItem!==item)return;
    if($("playerOverlay").classList.contains("open"))return;
    const hero=document.querySelector(".detail-hero");if(!hero)return;
    const v=document.createElement("video");
    v.className="detailbg";v.muted=true;v.playsInline=true;v.autoplay=true;v.loop=true;
    v.src="/stream?path="+encodeURIComponent(path)+"&t="+(item.kind==="show"?45:90)+"&preview=hd";
    v.onplaying=()=>v.classList.add("on");
    v.onerror=()=>{v.remove();if(detailPreviewEl===v)detailPreviewEl=null};
    hero.insertBefore(v,hero.querySelector(".shade"));
    detailPreviewEl=v;
    v.play().catch(()=>{});
  },650);
}
let gamePreviewEl=null;
function stopGamePreview(){
  if(gamePreviewEl){
    if(gamePreviewEl.tagName==="VIDEO"){
      try{gamePreviewEl.pause();gamePreviewEl.removeAttribute("src");
          gamePreviewEl.load()}catch(e){}
      const tag=gamePreviewEl.parentElement&&
        gamePreviewEl.parentElement.querySelector(".previewtag");
      if(tag)tag.remove();
    }
    gamePreviewEl.remove();gamePreviewEl=null}
  document.querySelectorAll(".gamepreview").forEach(e=>e.remove());
}
async function startGamePreview(item,host,detail=false){
  stopGamePreview();
  let data=null;
  try{data=await (await fetch("/api/game-preview?id="+
    encodeURIComponent(item.id))).json()}catch(e){}
  if(!host.isConnected)return;
  if(data&&data.video){
    const v=document.createElement("video");
    v.className="previewvid";v.muted=true;v.playsInline=true;
    v.autoplay=true;v.loop=true;v.src=data.video;
    v.onplaying=()=>v.classList.add("on");
    v.onerror=()=>{v.remove()};
    host.appendChild(v);
    const tag=document.createElement("span");
    tag.className="previewtag";tag.textContent="VIDEO PREVIEW";
    host.appendChild(tag);
    gamePreviewEl=v;
    v.play().catch(()=>{});
    return;
  }
  const images=(data&&data.images)||[];
  if(!images.length)return;
  const box=document.createElement("div");
  box.className="gamepreview";
  box.innerHTML=images.map(im=>
    `<img src="${im.url}" alt="">`).join("")+
    `<span class="previewtag">${esc(images[0].label)} preview</span>`;
  host.appendChild(box);
  gamePreviewEl=box;
  requestAnimationFrame(()=>box.classList.add("on"));
}
function stopPreview(){
  clearTimeout(previewTimer);previewTimer=null;
  if(view!=="detail")stopGamePreview();
  if(previewEl){try{previewEl.pause();previewEl.removeAttribute("src");previewEl.load()}catch(e){}
    const tag=previewEl.parentElement&&previewEl.parentElement.querySelector(".previewtag");
    if(tag)tag.remove();previewEl.remove();previewEl=null}
}
function bindCards(root){
  root.querySelectorAll(".card").forEach(c=>{
    c.onclick=()=>{stopPreview();const it=findItem(c.dataset.id);
      if(it&&(it.kind==="music_video"||it.kind==="vertical")){
        playInWindow(it.path,it.title,0,{id:it.id,kind:it.kind,title:it.title,
          subtitle:it.artist||"",badge:"",path:it.path});return}
      if(it&&it.kind==="book"){
        if(/\.pdf$/i.test(it.path||"")){openBookReader(it);return}
        post("/api/play",{path:it.path}).then(j=>toast(j.ok?
          "Opening "+it.title+" in its app":"Could not open that book"));return}
      openDetail(c.dataset.id)};
    c.addEventListener("mouseenter",()=>{
      const item=findItem(c.dataset.id);
      if(!item)return;
      if(item.kind==="game"){if(CABINETS.has(item.system))cabinetPlay(c,item);return}
      const path=item.kind==="show"?(item.episodes&&item.episodes[0]&&item.episodes[0].path):item.path;
      if(!path)return;
      clearTimeout(previewTimer);
      previewTimer=setTimeout(()=>{
        if($("playerOverlay").classList.contains("open"))return;
        stopPreview();
        const poster=c.querySelector(".poster");if(!poster)return;
        const v=document.createElement("video");
        v.className="previewvid";v.muted=true;v.playsInline=true;v.autoplay=true;v.loop=true;
        v.src="/stream?path="+encodeURIComponent(path)+"&t="+(item.kind==="show"?45:90)+"&preview=1";
        v.onplaying=()=>v.classList.add("on");
        poster.appendChild(v);
        const tag=document.createElement("span");tag.className="previewtag";tag.textContent="PREVIEW";
        poster.appendChild(tag);previewEl=v;
        v.play().catch(()=>{});
      },c.querySelector(".mvx")?2600:650);
    });
    c.addEventListener("mouseleave",stopPreview);
  });
}
// Missing artwork: one job on the server, watched from Settings.
let artTimer=0;
function artCounts(o){
  const one=(n,a,b)=>n?`${n.toLocaleString()} ${n===1?a:b}`:"";
  return [one(o.covers,"cover","covers"),one(o.labels,"label or disc","labels and discs"),one(o.systems,"console photo","console photos")].filter(Boolean).join(", ");
}
async function pollArt(started){
  clearTimeout(artTimer);
  let j;try{j=await (await fetch("/api/art/status")).json()}catch(e){artTimer=setTimeout(()=>pollArt(started),3000);return}
  const btn=$("artGet"),box=$("artState"),got=artCounts(j),left=artCounts(j.missing);
  if(j.running)artTimer=setTimeout(()=>pollArt(true),1200);
  if(btn&&box){
    btn.textContent=j.running?(j.stop?"Stopping…":"Stop"):"Get missing artwork";btn.dataset.run=j.running?"1":"";
    box.innerHTML=j.running?`<div class="artbar"><i style="width:${j.total?Math.round(100*j.done/j.total):0}%"></i></div><p>Looking for ${esc(j.step)}${j.total?` · ${j.done.toLocaleString()} of ${j.total.toLocaleString()}`:""}${got?` · found ${got}`:""}</p>`:
      `<p>${j.error?esc(j.error)+" ":""}${j.finished?(got?`Added ${got}. `:"Nothing new found. "):""}${left?`Missing: ${left}.${j.finished?" No matching picture was found for these.":""}`:"Nothing is missing."}</p>`;
  }
  if(!j.running&&started){
    if(got)mxTilesOf.drop("");
    try{LIB=await (await fetch("/api/library")).json();applyDoubles()}catch(e){}
    toast(got?"Added "+got:"No new artwork found");
  }
}
function bindArtButton(){
  const btn=$("artGet");if(!btn)return;
  btn.onclick=async()=>{
    const stop=!!btn.dataset.run;btn.textContent=stop?"Stopping…":"Starting…";
    const r=await post("/api/art/get",{stop});
    if(!r.ok)toast(r.error||"Could not start");
    pollArt(true);
  };
  pollArt(false);
}
function openArtPicker(item){
  const box=$("artPick");if(!box)return;
  if(box.innerHTML){box.innerHTML="";return}
  box.innerHTML=`<div class="artpick"><form><input id="artQuery" aria-label="Search for artwork" value="${esc(String(item.title||"").replace(/\s*[([].*$/,""))}"><button class="pillbtn">Search</button></form><div id="artFound" aria-live="polite"></div></div>`;
  let turn=0;
  const run=async()=>{
    const me=++turn,out=$("artFound");out.textContent="Searching…";
    let j;try{j=await (await fetch("/api/art/search?id="+encodeURIComponent(item.id)+"&q="+encodeURIComponent($("artQuery").value))).json()}catch(e){j={ok:false}}
    if(me!==turn||!out.isConnected)return;
    if(!j.ok){out.textContent="Could not search. Check your internet and try again.";return}
    const part=(kind,name)=>{const f=j.found.filter(x=>x.kind===kind);
      return f.length?`<h3>${name}</h3><div class="artgrid">${f.map(x=>`<button data-art="${j.found.indexOf(x)}"><img loading="lazy" src="${esc(x.url)}" alt="" onerror="this.parentNode.remove()"><span>${esc(x.name.replace(/\.(png|jpe?g)$/i,""))}</span></button>`).join("")}</div>`:""};
    out.innerHTML=(part("cover","Covers")+part("label",discCase(item)&&!CASE_CARTS[item.system]?"Disc art":"Cartridge labels"))||"<p>Nothing found. Try a shorter name.</p>";
    if(j.trouble)out.insertAdjacentHTML("beforeend","<p>One of the sources didn't answer, so there may be more. Try again in a minute.</p>");
    out.querySelectorAll("[data-art]").forEach(b=>b.onclick=async()=>{
      const x=j.found[+b.dataset.art];toast("Saving…");
      const r=await post("/api/art/use",{id:item.id,kind:x.kind,src:x.src,name:x.name,url:x.url});
      if(!r.ok){toast(r.error||"Could not save that picture");return}
      mxTilesOf.drop(item.id);if(x.kind==="label")item.label=1;
      toast(x.kind==="label"?"New label saved":"New cover saved");
      if(view==="detail"&&detailItem&&detailItem.id===item.id)openDetail(item.id);
    });
  };
  box.querySelector("form").onsubmit=e=>{e.preventDefault();run()};
  run();
}
// Doubles: the server marks every extra copy with double_of. LIB.allGames is
// everything on disk, LIB.games is what the app shows.
function applyDoubles(){
  LIB.allGames=LIB.allGames||LIB.games;
  LIB.games=APP_CONFIG.hide_doubles===false?LIB.allGames:LIB.allGames.filter(g=>!g.double_of);
}
// Switches at once and saves behind it: during the first cover downloads
// a save can wait several seconds for its turn.
function setHideDoubles(on){
  const apply=v=>{APP_CONFIG.hide_doubles=v;applyDoubles();renderNav();updateStatus();
    const b=$("hideDoubles");if(b)b.classList.toggle("on",v);
    if(view==="games")renderLibrary()};
  apply(on);toast(on?"Doubles hidden":"Showing doubles");
  const undo=()=>{if(APP_CONFIG.hide_doubles===on){apply(!on);toast("Could not save that setting")}};
  post("/api/config",{hide_doubles:on}).then(r=>{if(!r.ok)undo()},undo);
}
function renderDupBar(){
  const bar=$("dupbar");if(!bar)return;
  const sys=libFilter&&libFilter.type==="system"?libFilter.value:"";
  const n=view==="games"?(LIB.allGames||[]).filter(g=>g.double_of&&(!sys||g.system===sys)).length:0;
  bar.style.display=n?"flex":"none";if(!n)return;
  const on=APP_CONFIG.hide_doubles!==false;
  bar.innerHTML=`<button class="${on?"on":""}" role="switch" aria-checked="${on}" aria-label="Hide doubles"><i></i></button>`+
    `<span>Hide doubles · ${n.toLocaleString()} extra ${n===1?"copy":"copies"} ${on?"hidden":"showing"}</span>`;
  bar.querySelector("button").onclick=()=>setHideDoubles(!on);
}
function copyName(g){
  const t=(String(g.rom_stem||"").match(/\([^()]*\)|\[[^\[\]]*\]/g)||[]).join(" ");
  return t||g.system_folder||"Copy";
}
function copiesHTML(item){
  const main=item.double_of||item.id,all=(LIB.allGames||[]).filter(g=>g.id===main||g.double_of===main);
  if(all.length<2)return "";
  const names=all.map(copyName);
  return `<div class="copyrow"><b>${all.length} copies of this game</b>`+all.map((g,i)=>{
    const same=names.filter(n=>n===names[i]).length>1;
    return `<button class="chip" data-copy="${g.id}" title="${esc(g.path)}" ${g.id===item.id?'disabled aria-current="true"':""}>${g.id===item.id?"✓ ":""}${esc(names[i]+(same?" · "+String(g.folder||"").split(/[\\/]/).pop():""))}</button>`}).join("")+`</div>`;
}
function allItems(){return [...LIB.movies,...LIB.shows,...LIB.games,...(LIB.music||[]),...(LIB.music_videos||[]),...(LIB.audiobooks||[]),...(LIB.podcasts||[]),...(LIB.books||[]),...(LIB.gallery||[]),...(LIB.verticals||[])]}
function findItem(id){return allItems().find(i=>i.id===id)||(LIB.movies||[]).find(i=>i.ids&&i.ids.includes(id))||(LIB.allGames||[]).find(i=>i.id===id)}
const IP_ART={"lines":{"home":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\" /><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" /></svg>","tv":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><rect width=\"20\" height=\"15\" x=\"2\" y=\"7\" rx=\"2\" ry=\"2\" /><polyline points=\"17 2 12 7 7 2\" /></svg>","movies":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><path d=\"M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z\" /><path d=\"m6.2 5.3 3.1 3.9\" /><path d=\"m12.4 3.4 3.1 4\" /><path d=\"M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z\" /></svg>","shows":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><path d=\"M10 7.75a.75.75 0 0 1 1.142-.638l3.664 2.249a.75.75 0 0 1 0 1.278l-3.664 2.25a.75.75 0 0 1-1.142-.64z\" /><path d=\"M12 17v4\" /><path d=\"M8 21h8\" /><rect x=\"2\" y=\"3\" width=\"20\" height=\"14\" rx=\"2\" /></svg>","games":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><line x1=\"6\" x2=\"10\" y1=\"11\" y2=\"11\" /><line x1=\"8\" x2=\"8\" y1=\"9\" y2=\"13\" /><line x1=\"15\" x2=\"15.01\" y1=\"12\" y2=\"12\" /><line x1=\"18\" x2=\"18.01\" y1=\"10\" y2=\"10\" /><path d=\"M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z\" /></svg>","archive":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\" /><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\" /><path d=\"M10 12h4\" /></svg>","music":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><path d=\"M9 18V5l12-2v13\" /><circle cx=\"6\" cy=\"18\" r=\"3\" /><circle cx=\"18\" cy=\"16\" r=\"3\" /></svg>","musicvid":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /><path d=\"m9 8 6 4-6 4Z\" /></svg>","audiobooks":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><path d=\"M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3\" /></svg>","podcasts":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><path d=\"M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z\" /><path d=\"M19 10v2a7 7 0 0 1-14 0v-2\" /><line x1=\"12\" x2=\"12\" y1=\"19\" y2=\"22\" /></svg>","books":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><path d=\"M12 7v14\" /><path d=\"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z\" /></svg>","gallery":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\" /><circle cx=\"9\" cy=\"9\" r=\"2\" /><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\" /></svg>","verticals":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\" ry=\"2\" /><path d=\"M12 18h.01\" /></svg>","watchlist":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><path d=\"m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z\" /></svg>","settings":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" ><path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\" /><circle cx=\"12\" cy=\"12\" r=\"3\" /></svg>","vstore":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05\"/></svg>"},"solid":{"home":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z\"/></svg>","tv":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M216,64H147.31l34.35-34.34a8,8,0,1,0-11.32-11.32L128,60.69,85.66,18.34A8,8,0,0,0,74.34,29.66L108.69,64H40A16,16,0,0,0,24,80V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V80A16,16,0,0,0,216,64Zm0,136H40V80H216V200ZM200,100v80a4,4,0,0,1-4,4H60a4,4,0,0,1-4-4V100a4,4,0,0,1,4-4H196A4,4,0,0,1,200,100Z\"/></svg>","movies":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M216,104H102.09L210,75.51a8,8,0,0,0,5.68-9.84l-8.16-30a15.93,15.93,0,0,0-19.42-11.13L35.81,64.74a15.75,15.75,0,0,0-9.7,7.4,15.51,15.51,0,0,0-1.55,12L32,111.56c0,.14,0,.29,0,.44v88a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V112A8,8,0,0,0,216,104ZM192.16,40l6,22.07L164.57,71,136.44,54.72ZM77.55,70.27l28.12,16.24-59.6,15.73-6-22.08Z\"/></svg>","shows":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M168,224a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,224ZM232,64V176a24,24,0,0,1-24,24H48a24,24,0,0,1-24-24V64A24,24,0,0,1,48,40H208A24,24,0,0,1,232,64Zm-68,56a8,8,0,0,0-3.41-6.55l-40-28A8,8,0,0,0,108,92v56a8,8,0,0,0,12.59,6.55l40-28A8,8,0,0,0,164,120Z\"/></svg>","games":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M247.44,173.75a.68.68,0,0,0,0-.14L231.05,89.44c0-.06,0-.12,0-.18A60.08,60.08,0,0,0,172,40H83.89a59.88,59.88,0,0,0-59,49.52L8.58,173.61a.68.68,0,0,0,0,.14,36,36,0,0,0,60.9,31.71l.35-.37L109.52,160h37l39.71,45.09c.11.13.23.25.35.37A36.08,36.08,0,0,0,212,216a36,36,0,0,0,35.43-42.25ZM104,112H96v8a8,8,0,0,1-16,0v-8H72a8,8,0,0,1,0-16h8V88a8,8,0,0,1,16,0v8h8a8,8,0,0,1,0,16Zm40-8a8,8,0,0,1,8-8h24a8,8,0,0,1,0,16H152A8,8,0,0,1,144,104Zm84.37,87.47a19.84,19.84,0,0,1-12.9,8.23A20.09,20.09,0,0,1,198,194.31L167.8,160H172a60,60,0,0,0,51-28.38l8.74,45A19.82,19.82,0,0,1,228.37,191.47Z\"/></svg>","archive":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M224,48H32A16,16,0,0,0,16,64V88a16,16,0,0,0,16,16v88a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V104a16,16,0,0,0,16-16V64A16,16,0,0,0,224,48Zm-72,96H104a8,8,0,0,1,0-16h48a8,8,0,0,1,0,16Zm72-56H32V64H224V88Z\"/></svg>","music":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M212.92,17.71a7.89,7.89,0,0,0-6.86-1.46l-128,32A8,8,0,0,0,72,56V166.1A36,36,0,1,0,88,196V102.25l112-28V134.1A36,36,0,1,0,216,164V24A8,8,0,0,0,212.92,17.71Z\"/></svg>","musicvid":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M232,208a8,8,0,0,1-8,8H32a8,8,0,0,1,0-16H224A8,8,0,0,1,232,208Zm0-152V168a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V56A16,16,0,0,1,40,40H216A16,16,0,0,1,232,56Zm-68,56a8,8,0,0,0-3.41-6.55l-40-28A8,8,0,0,0,108,84v56a8,8,0,0,0,12.59,6.55l40-28A8,8,0,0,0,164,112Z\"/></svg>","audiobooks":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M232,128v56a24,24,0,0,1-24,24H192a24,24,0,0,1-24-24V144a24,24,0,0,1,24-24h23.65a87.71,87.71,0,0,0-87-80H128a88,88,0,0,0-87.64,80H64a24,24,0,0,1,24,24v40a24,24,0,0,1-24,24H48a24,24,0,0,1-24-24V128A104.11,104.11,0,0,1,201.89,54.66,103.41,103.41,0,0,1,232,128Z\"/></svg>","podcasts":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M80,128V64a48,48,0,0,1,96,0v64a48,48,0,0,1-96,0Zm128,0a8,8,0,0,0-16,0,64,64,0,0,1-128,0,8,8,0,0,0-16,0,80.11,80.11,0,0,0,72,79.6V240a8,8,0,0,0,16,0V207.6A80.11,80.11,0,0,0,208,128Z\"/></svg>","books":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M240,56V200a8,8,0,0,1-8,8H160a24,24,0,0,0-24,23.94,7.9,7.9,0,0,1-5.12,7.55A8,8,0,0,1,120,232a24,24,0,0,0-24-24H24a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8H88a32,32,0,0,1,32,32v87.73a8.17,8.17,0,0,0,7.47,8.25,8,8,0,0,0,8.53-8V80a32,32,0,0,1,32-32h64A8,8,0,0,1,240,56Z\"/></svg>","gallery":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM156,88a12,12,0,1,1-12,12A12,12,0,0,1,156,88Zm60,112H40V160.69l46.34-46.35a8,8,0,0,1,11.32,0h0L165,181.66a8,8,0,0,0,11.32-11.32l-17.66-17.65L173,138.34a8,8,0,0,1,11.31,0L216,170.07V200Z\"/></svg>","verticals":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M176,16H80A24,24,0,0,0,56,40V216a24,24,0,0,0,24,24h96a24,24,0,0,0,24-24V40A24,24,0,0,0,176,16ZM80,32h96a8,8,0,0,1,8,8v8H72V40A8,8,0,0,1,80,32Zm96,192H80a8,8,0,0,1-8-8v-8H184v8A8,8,0,0,1,176,224Z\"/></svg>","watchlist":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M184,32H72A16,16,0,0,0,56,48V224a8,8,0,0,0,12.24,6.78L128,193.43l59.77,37.35A8,8,0,0,0,200,224V48A16,16,0,0,0,184,32Z\"/></svg>","settings":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M237.94,107.21a8,8,0,0,0-3.89-5.4l-29.83-17-.12-33.62a8,8,0,0,0-2.83-6.08,111.91,111.91,0,0,0-36.72-20.67,8,8,0,0,0-6.46.59L128,41.85,97.88,25a8,8,0,0,0-6.47-.6A111.92,111.92,0,0,0,54.73,45.15a8,8,0,0,0-2.83,6.07l-.15,33.65-29.83,17a8,8,0,0,0-3.89,5.4,106.47,106.47,0,0,0,0,41.56,8,8,0,0,0,3.89,5.4l29.83,17,.12,33.63a8,8,0,0,0,2.83,6.08,111.91,111.91,0,0,0,36.72,20.67,8,8,0,0,0,6.46-.59L128,214.15,158.12,231a7.91,7.91,0,0,0,3.9,1,8.09,8.09,0,0,0,2.57-.42,112.1,112.1,0,0,0,36.68-20.73,8,8,0,0,0,2.83-6.07l.15-33.65,29.83-17a8,8,0,0,0,3.89-5.4A106.47,106.47,0,0,0,237.94,107.21ZM128,168a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z\"/></svg>","vstore":"<svg viewBox=\"0 0 256 256\"><path fill=\"currentColor\" d=\"M231.69 93.81L217.35 43.6A16.07 16.07 0 0 0 202 32H54a16.07 16.07 0 0 0-15.35 11.6L24.31 93.81A8 8 0 0 0 24 96v16a40 40 0 0 0 16 32v72a8 8 0 0 0 8 8h160a8 8 0 0 0 8-8v-72a40 40 0 0 0 16-32V96a8 8 0 0 0-.31-2.19M88 112a24 24 0 0 1-35.12 21.26a8 8 0 0 0-1.82-1.06A24 24 0 0 1 40 112v-8h48Zm64 0a24 24 0 0 1-48 0v-8h48Zm64 0a24 24 0 0 1-11.07 20.2a8 8 0 0 0-1.8 1.05A24 24 0 0 1 168 112v-8h48Z\"/></svg>"},"duo":{"home":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M216,120v96H152V152H104v64H40V120a8,8,0,0,1,2.34-5.66l80-80a8,8,0,0,1,11.32,0l80,80A8,8,0,0,1,216,120Z\" opacity=\"0.2\"/><path d=\"M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z\"/></svg>","tv":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M224,80V200a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8H216A8,8,0,0,1,224,80Z\" opacity=\"0.2\"/><path d=\"M216,64H147.31l34.35-34.34a8,8,0,1,0-11.32-11.32L128,60.69,85.66,18.34A8,8,0,0,0,74.34,29.66L108.69,64H40A16,16,0,0,0,24,80V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V80A16,16,0,0,0,216,64Zm0,136H40V80H216V200Z\"/></svg>","movies":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M67.71,64.59l47.79,27.6L40.43,112,32.27,82a7.76,7.76,0,0,1,5.58-9.52ZM199.84,37.76a7.9,7.9,0,0,0-9.66-5.49L126.61,49.05,174.4,76.64,208,67.77Z\" opacity=\"0.2\"/><path d=\"M216,104H102.09L210,75.51a8,8,0,0,0,5.68-9.84l-8.16-30a15.93,15.93,0,0,0-19.42-11.13L35.81,64.74a15.75,15.75,0,0,0-9.7,7.4,15.51,15.51,0,0,0-1.55,12L32,111.56c0,.14,0,.29,0,.44v88a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V112A8,8,0,0,0,216,104ZM192.16,40l6,22.07-22.62,6L147.42,51.83Zm-66.69,17.6,28.12,16.24-36.94,9.75L88.53,67.37Zm-79.4,44.62-6-22.08,26.5-7L94.69,89.4ZM208,200H48V120H208v80Z\"/></svg>","shows":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M208,48H48A16,16,0,0,0,32,64V176a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V64A16,16,0,0,0,208,48ZM112,152V88l48,32Z\" opacity=\"0.2\"/><path d=\"M208,40H48A24,24,0,0,0,24,64V176a24,24,0,0,0,24,24H208a24,24,0,0,0,24-24V64A24,24,0,0,0,208,40Zm8,136a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V64a8,8,0,0,1,8-8H208a8,8,0,0,1,8,8Zm-48,48a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,224Zm-3.56-110.66-48-32A8,8,0,0,0,104,88v64a8,8,0,0,0,12.44,6.66l48-32a8,8,0,0,0,0-13.32ZM120,137.05V103l25.58,17Z\"/></svg>","games":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M216.86,207.57a28,28,0,0,1-24.66-7.77L150.09,152H172a51.94,51.94,0,0,0,51.2-61h0l16.36,84.17A28,28,0,0,1,216.86,207.57Z\" opacity=\"0.2\"/><path d=\"M176,112H152a8,8,0,0,1,0-16h24a8,8,0,0,1,0,16ZM104,96H96V88a8,8,0,0,0-16,0v8H72a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0v-8h8a8,8,0,0,0,0-16ZM241.48,200.65a36,36,0,0,1-54.94,4.81c-.12-.12-.24-.24-.35-.37L146.48,160h-37L69.81,205.09l-.35.37A36.08,36.08,0,0,1,44,216,36,36,0,0,1,8.56,173.75a.68.68,0,0,1,0-.14L24.93,89.52A59.88,59.88,0,0,1,83.89,40H172a60.08,60.08,0,0,1,59,49.25c0,.06,0,.12,0,.18l16.37,84.17a.68.68,0,0,1,0,.14A35.74,35.74,0,0,1,241.48,200.65ZM172,144a44,44,0,0,0,0-88H83.89A43.9,43.9,0,0,0,40.68,92.37l0,.13L24.3,176.59A20,20,0,0,0,58,194.3l41.92-47.59a8,8,0,0,1,6-2.71Zm59.7,32.59-8.74-45A60,60,0,0,1,172,160h-4.2L198,194.31a20.09,20.09,0,0,0,17.46,5.39,20,20,0,0,0,16.23-23.11Z\"/></svg>","archive":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M216,96v96a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V96Z\" opacity=\"0.2\"/><path d=\"M224,48H32A16,16,0,0,0,16,64V88a16,16,0,0,0,16,16v88a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V104a16,16,0,0,0,16-16V64A16,16,0,0,0,224,48ZM208,192H48V104H208ZM224,88H32V64H224V88ZM96,136a8,8,0,0,1,8-8h48a8,8,0,0,1,0,16H104A8,8,0,0,1,96,136Z\"/></svg>","music":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M208,164a28,28,0,1,1-28-28A28,28,0,0,1,208,164ZM52,168a28,28,0,1,0,28,28A28,28,0,0,0,52,168Z\" opacity=\"0.2\"/><path d=\"M212.92,17.69a8,8,0,0,0-6.86-1.45l-128,32A8,8,0,0,0,72,56V166.08A36,36,0,1,0,88,196V110.25l112-28v51.83A36,36,0,1,0,216,164V24A8,8,0,0,0,212.92,17.69ZM52,216a20,20,0,1,1,20-20A20,20,0,0,1,52,216ZM88,93.75V62.25l112-28v31.5ZM180,184a20,20,0,1,1,20-20A20,20,0,0,1,180,184Z\"/></svg>","musicvid":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M216,48H40a8,8,0,0,0-8,8V168a8,8,0,0,0,8,8H216a8,8,0,0,0,8-8V56A8,8,0,0,0,216,48ZM112,144V80l48,32Z\" opacity=\"0.2\"/><path d=\"M164.44,105.34l-48-32A8,8,0,0,0,104,80v64a8,8,0,0,0,12.44,6.66l48-32a8,8,0,0,0,0-13.32ZM120,129.05V95l25.58,17ZM216,40H40A16,16,0,0,0,24,56V168a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,128H40V56H216V168Zm16,40a8,8,0,0,1-8,8H32a8,8,0,0,1,0-16H224A8,8,0,0,1,232,208Z\"/></svg>","audiobooks":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M80,144v40a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V128H64A16,16,0,0,1,80,144Zm112-16a16,16,0,0,0-16,16v40a16,16,0,0,0,16,16h16a16,16,0,0,0,16-16V128Z\" opacity=\"0.2\"/><path d=\"M201.89,54.66A104.08,104.08,0,0,0,24,128v56a24,24,0,0,0,24,24H64a24,24,0,0,0,24-24V144a24,24,0,0,0-24-24H40.36A88,88,0,0,1,128,40h.67a87.71,87.71,0,0,1,87,80H192a24,24,0,0,0-24,24v40a24,24,0,0,0,24,24h16a24,24,0,0,0,24-24V128A103.41,103.41,0,0,0,201.89,54.66ZM64,136a8,8,0,0,1,8,8v40a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V136Zm152,48a8,8,0,0,1-8,8H192a8,8,0,0,1-8-8V144a8,8,0,0,1,8-8h24Z\"/></svg>","podcasts":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M168,64v64a40,40,0,0,1-40,40h0a40,40,0,0,1-40-40V64a40,40,0,0,1,40-40h0A40,40,0,0,1,168,64Z\" opacity=\"0.2\"/><path d=\"M128,176a48.05,48.05,0,0,0,48-48V64a48,48,0,0,0-96,0v64A48.05,48.05,0,0,0,128,176ZM96,64a32,32,0,0,1,64,0v64a32,32,0,0,1-64,0Zm40,143.6V240a8,8,0,0,1-16,0V207.6A80.11,80.11,0,0,1,48,128a8,8,0,0,1,16,0,64,64,0,0,0,128,0,8,8,0,0,1,16,0A80.11,80.11,0,0,1,136,207.6Z\"/></svg>","books":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M232,56V200H160a32,32,0,0,0-32,32,32,32,0,0,0-32-32H24V56H96a32,32,0,0,1,32,32,32,32,0,0,1,32-32Z\" opacity=\"0.2\"/><path d=\"M232,48H160a40,40,0,0,0-32,16A40,40,0,0,0,96,48H24a8,8,0,0,0-8,8V200a8,8,0,0,0,8,8H96a24,24,0,0,1,24,24,8,8,0,0,0,16,0,24,24,0,0,1,24-24h72a8,8,0,0,0,8-8V56A8,8,0,0,0,232,48ZM96,192H32V64H96a24,24,0,0,1,24,24V200A39.81,39.81,0,0,0,96,192Zm128,0H160a39.81,39.81,0,0,0-24,8V88a24,24,0,0,1,24-24h64Z\"/></svg>","gallery":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M224,56V178.06l-39.72-39.72a8,8,0,0,0-11.31,0L147.31,164,97.66,114.34a8,8,0,0,0-11.32,0L32,168.69V56a8,8,0,0,1,8-8H216A8,8,0,0,1,224,56Z\" opacity=\"0.2\"/><path d=\"M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,16V158.75l-26.07-26.06a16,16,0,0,0-22.63,0l-20,20-44-44a16,16,0,0,0-22.62,0L40,149.37V56ZM40,172l52-52,80,80H40Zm176,28H194.63l-36-36,20-20L216,181.38V200ZM144,100a12,12,0,1,1,12,12A12,12,0,0,1,144,100Z\"/></svg>","verticals":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M192,56V200H64V56Z\" opacity=\"0.2\"/><path d=\"M176,16H80A24,24,0,0,0,56,40V216a24,24,0,0,0,24,24h96a24,24,0,0,0,24-24V40A24,24,0,0,0,176,16ZM72,64H184V192H72Zm8-32h96a8,8,0,0,1,8,8v8H72V40A8,8,0,0,1,80,32Zm96,192H80a8,8,0,0,1-8-8v-8H184v8A8,8,0,0,1,176,224Z\"/></svg>","watchlist":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M192,48V224l-64-40L64,224V48a8,8,0,0,1,8-8H184A8,8,0,0,1,192,48Z\" opacity=\"0.2\"/><path d=\"M184,32H72A16,16,0,0,0,56,48V224a8,8,0,0,0,12.24,6.78L128,193.43l59.77,37.35A8,8,0,0,0,200,224V48A16,16,0,0,0,184,32Zm0,177.57-51.77-32.35a8,8,0,0,0-8.48,0L72,209.57V48H184Z\"/></svg>","settings":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\" fill=\"currentColor\"><path d=\"M230.1,108.76,198.25,90.62c-.64-1.16-1.31-2.29-2-3.41l-.12-36A104.61,104.61,0,0,0,162,32L130,49.89c-1.34,0-2.69,0-4,0L94,32A104.58,104.58,0,0,0,59.89,51.25l-.16,36c-.7,1.12-1.37,2.26-2,3.41l-31.84,18.1a99.15,99.15,0,0,0,0,38.46l31.85,18.14c.64,1.16,1.31,2.29,2,3.41l.12,36A104.61,104.61,0,0,0,94,224l32-17.87c1.34,0,2.69,0,4,0L162,224a104.58,104.58,0,0,0,34.08-19.25l.16-36c.7-1.12,1.37-2.26,2-3.41l31.84-18.1A99.15,99.15,0,0,0,230.1,108.76ZM128,168a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z\" opacity=\"0.2\"/><path d=\"M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm109.94-52.79a8,8,0,0,0-3.89-5.4l-29.83-17-.12-33.62a8,8,0,0,0-2.83-6.08,111.91,111.91,0,0,0-36.72-20.67,8,8,0,0,0-6.46.59L128,41.85,97.88,25a8,8,0,0,0-6.47-.6A111.92,111.92,0,0,0,54.73,45.15a8,8,0,0,0-2.83,6.07l-.15,33.65-29.83,17a8,8,0,0,0-3.89,5.4,106.47,106.47,0,0,0,0,41.56,8,8,0,0,0,3.89,5.4l29.83,17,.12,33.63a8,8,0,0,0,2.83,6.08,111.91,111.91,0,0,0,36.72,20.67,8,8,0,0,0,6.46-.59L128,214.15,158.12,231a7.91,7.91,0,0,0,3.9,1,8.09,8.09,0,0,0,2.57-.42,112.1,112.1,0,0,0,36.68-20.73,8,8,0,0,0,2.83-6.07l.15-33.65,29.83-17a8,8,0,0,0,3.89-5.4A106.47,106.47,0,0,0,237.94,107.21Zm-15,34.91-28.57,16.25a8,8,0,0,0-3,3c-.58,1-1.19,2.06-1.81,3.06a7.94,7.94,0,0,0-1.22,4.21l-.15,32.25a95.89,95.89,0,0,1-25.37,14.3L134,199.13a8,8,0,0,0-3.91-1h-.19c-1.21,0-2.43,0-3.64,0a8.1,8.1,0,0,0-4.1,1l-28.84,16.1A96,96,0,0,1,67.88,201l-.11-32.2a8,8,0,0,0-1.22-4.22c-.62-1-1.23-2-1.8-3.06a8.09,8.09,0,0,0-3-3.06l-28.6-16.29a90.49,90.49,0,0,1,0-28.26L61.67,97.63a8,8,0,0,0,3-3c.58-1,1.19-2.06,1.81-3.06a7.94,7.94,0,0,0,1.22-4.21l.15-32.25a95.89,95.89,0,0,1,25.37-14.3L122,56.87a8,8,0,0,0,4.1,1c1.21,0,2.43,0,3.64,0a8,8,0,0,0,4.1-1l28.84-16.1A96,96,0,0,1,188.12,55l.11,32.2a8,8,0,0,0,1.22,4.22c.62,1,1.23,2,1.8,3.06a8.09,8.09,0,0,0,3,3.06l28.6,16.29A90.49,90.49,0,0,1,222.9,142.12Z\"/></svg>","vstore":"<svg viewBox=\"0 0 256 256\"><g fill=\"currentColor\"><path d=\"M224 96v16a32 32 0 0 1-64 0V96H96v16a32 32 0 0 1-64 0V96l14.34-50.2A8 8 0 0 1 54 40h148a8 8 0 0 1 7.69 5.8Z\" opacity=\".2\"/><path d=\"M231.69 93.81L217.35 43.6A16.07 16.07 0 0 0 202 32H54a16.07 16.07 0 0 0-15.35 11.6L24.31 93.81A8 8 0 0 0 24 96v16a40 40 0 0 0 16 32v72a8 8 0 0 0 8 8h160a8 8 0 0 0 8-8v-72a40 40 0 0 0 16-32V96a8 8 0 0 0-.31-2.19M54 48h148l11.42 40H42.61Zm98 56v8a24 24 0 0 1-48 0v-8ZM51.06 132.2A24 24 0 0 1 40 112v-8h48v8a24 24 0 0 1-35.12 21.26a8 8 0 0 0-1.82-1.06M200 208H56v-56.8a40.6 40.6 0 0 0 8 .8a40 40 0 0 0 32-16a40 40 0 0 0 64 0a40 40 0 0 0 32 16a40.6 40.6 0 0 0 8-.8Zm16-96a24 24 0 0 1-11.07 20.2a8 8 0 0 0-1.8 1.05A24 24 0 0 1 168 112v-8h48Z\"/></g></svg>"},"pixel":{"home":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M4 20h16v2H4zm16-10h2v10h-2zM2 10h2v10H2zm2-2h2v2H4zm2-2h2v2H6zm2-2h2v2H8zm2-2h4v2h-4zm4 2h2v2h-2zm2 2h2v2h-2zm2 2h2v2h-2zM8 14h2v6H8zm2-2h4v2h-4zm4 2h2v6h-2z\"/></svg>","tv":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M4 3h16v2H4zM2 5h2v10H2zm2 10h16v2H4zM20 5h2v10h-2zM6 19h12v2H6zm3-2h2v2H9zm4 0h2v2h-2z\"/></svg>","movies":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M4 3h16v2H4zm0 6h16v2H4zM2 5h2v14H2zm18 0h2v14h-2zM4 19h16v2H4zM18 7h-2v2h2zm-8 0H8v2h2zm6-2h-2v2h2zM8 5H6v2h2z\"/></svg>","shows":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M4 2h16v2H4zm0 14h16v2H4zM2 4h2v12H2zm18 0h2v12h-2zm-9 14h2v2h-2zm-3 2h8v2H8z\"/></svg>","games":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><g fill=\"currentColor\"><path d=\"M4 4h16v2H4zm0 14h16v2H4zM2 6h2v12H2zm18 0h2v12h-2zM8 9h2v6H8z\"/><path d=\"M6 11h6v2H6zm8-2h2v2h-2zm2 4h2v2h-2z\"/></g></svg>","archive":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M3 2h18v2H3zm0 5h18v2H3zM1 4h2v3H1zm20 0h2v3h-2zm-2 5h2v11h-2zM3 9h2v11H3zm2 11h14v2H5zm4-9h6v2H9z\"/></svg>","music":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M4 12h4v2H4zm-2 2h2v4H2zm2 4h4v2H4zM8 6h2v12H8zm10 0h2v12h-2zm-6 8h2v4h-2zm2-2h4v2h-4zm0 6h4v2h-4zM10 4h8v2h-8z\"/></svg>","musicvid":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M20 17V7h2v10zm-2-2V9h2v6zM2 7h2v10H2zm14 0h2v10h-2zM4 5h12v2H4zm0 12h12v2H4z\"/></svg>","audiobooks":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><g fill=\"currentColor\"><path d=\"M14 13h7v2h-7zm2 6h3v2h-3z\"/><path d=\"M14 13h2v8h-2zm5-6h2v12h-2zM3 13h7v2H3zm2 6h3v2H5z\"/><path d=\"M3 7h2v12H3zm5 6h2v8H8zM7 3h10v2H7zM5 5h2v2H5zm12 0h2v2h-2z\"/></g></svg>","podcasts":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M10 2h4v2h-4zM8 4h2v10H8zm2 10h4v2h-4zm4-10h2v10h-2zM4 10h2v6H4zm2 6h2v2H6zm2 2h8v2H8zm8-2h2v2h-2zm2-6h2v6h-2zm-7 10h2v2h-2z\"/></svg>","books":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M2 3h9v2H2zM0 19h11v2H0zM13 3h9v2h-9zm0 16h11v2H13zM11 5h2v18h-2zM0 5h2v14H0zm22 0h2v14h-2zm-7 2h5v2h-5zm0 4h5v2h-5zm0 4h2v2h-2z\"/></svg>","gallery":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><g fill=\"currentColor\"><path d=\"M4 2h16v2H4zm0 18h16v2H4zM2 4h2v16H2zm18 0h2v16h-2zm-4 8h2v2h-2zm-2 2h2v2h-2zm4 0h2v2h-2zm-8 0h2v2h-2zm2 2h2v2h-2zm2 2h2v2h-2z\"/><path d=\"M20 16h2v2h-2zM8 16h2v2H8zm-2 2h2v2H6zM8 6h2v2H8zM6 8h2v2H6zm2 2h2v2H8zm2-2h2v2h-2z\"/></g></svg>","verticals":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M6 2h12v2H6zm0 18h12v2H6zM4 4h2v16H4zm14 0h2v16h-2zm-7 13h2v2h-2z\"/></svg>","watchlist":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M6 2h12v2H6zM4 4h2v18H4zm14 0h2v18h-2zm-2 16h2v2h-2zm-2-2h2v2h-2zm-8 2h2v2H6zm2-2h2v2H8zm2-2h4v2h-4z\"/></svg>","settings":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><path fill=\"currentColor\" d=\"M4 20h3v-2h4v4h2v-4h4v2h-2v4H9v-4H7v2H2v-5h2zm18 2h-5v-2h3v-3h2zM6 11H2v2h4v4H4v-2H0V9h4V7h2zm14-2h4v6h-4v2h-2v-4h4v-2h-4V7h2zm-6 7h-4v-2h4zm-4-2H8v-4h2zm6 0h-2v-4h2zm-2-4h-4V8h4zM7 4H4v3H2V2h5zm8 0h2V2h5v5h-2V4h-3v2h-4V2h-2v4H7V4h2V0h6z\"/></svg>","vstore":"<svg viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M4 3h16v2H4V3zm0 4h18v8h-2v6h-2v-6h-4v6H4v-6H2V7h2zm8 12v-4H6v4h6zm0-6h8V9H4v4h8z\"/></svg>"}};

// ---- where to get an emulator: every system, good ones for it, and their official sites
let emuGet=null,emuAt="";
async function emuGetDraw(sys){
  const box=$("emuGet");if(!box)return;if(!emuGet)try{emuGet=(await (await fetch("/api/emulators/get")).json()).systems||[]}catch(e){emuGet=[]}
  if(!$("emuGet"))return;const have=new Set(gameSystems().map(s=>s.name||s)),list=[...emuGet].sort((a,b)=>have.has(b.system)-have.has(a.system));if(!list.length){box.innerHTML="<p>The list could not be loaded.</p>";return}
  emuAt=sys||emuAt||list[0].system;const r=list.find(x=>x.system===emuAt)||list[0];emuAt=r.system;
  box.innerHTML=`<label class="eg-pick"><span>System</span><select id="emuGetSys">${list.map(x=>`<option ${x.system===r.system?"selected":""}>${esc(x.system)}</option>`).join("")}</select></label><div class="eg-list">${r.list.map((e,i)=>`<div class="eg-row" data-ei="${esc(e.name)}"><div><b><button type="button" aria-haspopup="dialog">${esc(e.name)}</button></b>${i===0&&r.list.length>1?'<em class="eg-top">Best to start with</em>':""}${e.have?'<em class="eg-have">You have this</em>':""}<small>${esc(e.about)}</small><small class="eg-site">${esc(e.site)}</small></div>${e.can?`<button type="button" class="glassbtn" data-ein="1" aria-haspopup="dialog">${e.have?"Check for an update":"Install"}</button>`:""}<button type="button" class="glassbtn" data-eg="${esc(e.name)}" aria-label="Open the official ${esc(e.name)} website">Official site</button></div>`).join("")||"<p>There isn\u2019t one good enough to recommend for this system yet.</p>"}</div>`;
  $("emuGetSys").onchange=e=>emuGetDraw(e.target.value);
  box.querySelectorAll("[data-ei]").forEach(b=>b.onclick=ev=>emuInfo(emuAt,b.dataset.ei,!!ev.target.closest("[data-ein]")));
  box.querySelectorAll("[data-eg]").forEach(b=>b.onclick=async ev=>{ev.stopPropagation();const j=await post("/api/emulators/site",{system:emuAt,name:b.dataset.eg}).catch(()=>null);toast(j&&j.ok?b.dataset.eg+"\u2019s website is open in your browser":"That website could not be opened")});
}
// ---- install an emulator from its maker, stable or nightly
async function emuSetup(d,r,system,name){
  const box=d.querySelector(".ei-get");if(!box)return;const mb=n=>n?n>=1e9?(n/1e9).toFixed(1)+" GB":Math.max(1,Math.round(n/1e6))+" MB":"",day=s=>s?new Date(s+"T12:00").toLocaleDateString([], {month:"long",day:"numeric",year:"numeric"}):"";
  box.innerHTML="<h3>Install</h3><p>Asking the maker for the newest versions\u2026</p>";
  let b=null;try{b=await (await fetch("/api/emulators/builds?name="+encodeURIComponent(r.name))).json()}catch(e){}
  if(!d.isConnected)return;
  if(!b||!b.ok||!b.rows.length){box.innerHTML=`<h3>Install</h3><p>${b&&b.ok&&!b.failed?"There is no ready-made version for Windows right now.":"The maker could not be reached just now."} Its official site has the downloads.</p>`;return}
  let at=b.rows[0].channel;const mine=()=>(r.installed||[]).find(x=>x.channel===at);
  const say={stable:["Stable","Tested by its makers. Best for most people."],nightly:["Nightly","The newest changes, made often. Something may not work."]};
  const draw=(msg="",after="")=>{const x=b.rows.find(q=>q.channel===at),m=mine(),old=m&&m.version===x.version&&m.day===x.day;
    box.innerHTML=`<h3>Install</h3><div class="ei-ch" role="radiogroup" aria-label="Which version">${["stable","nightly"].map(c=>{const q=b.rows.find(y=>y.channel===c);return `<button type="button" role="radio" aria-checked="${c===at}" data-ch="${c}" ${q?"":"disabled"} class="${c===at?"on":""}"><b>${say[c][0]}</b><small>${q?say[c][1]:(b.later||[]).includes(c)?"Not ready just now. Try again later":"Its makers do not offer one"}</small>${q?`<small>${[q.version,day(q.day),mb(q.size)].filter(Boolean).map(esc).join(" \u00b7 ")}</small>`:""}</button>`}).join("")}</div>
     <div class="ei-go"><button type="button" class="primary" data-in>${m?old?"Install again":"Update":"Install"}</button><span>From ${esc(x.host)}${m?`. You have ${esc(m.version||"an earlier one")}, and its saves and settings stay.`:""}</span></div><div class="ei-bar" hidden><i></i></div><p class="ei-say" role="status">${msg}</p>${after}`;
    box.querySelectorAll("[data-ch]").forEach(q=>q.onclick=()=>{at=q.dataset.ch;draw()});box.querySelector("[data-in]").onclick=go_;
    box.querySelectorAll("[data-use]").forEach(q=>q.onclick=async()=>{q.disabled=true;const back=q.dataset.use==="",j=await post("/api/emulators/use",{name:back?"":r.name,channel:at,system}).catch(()=>null);if(j&&j.ok){toast(back?system+" uses the emulator from before again":r.name+" now plays your "+system+" games");d.close();renderSettings()}else{q.disabled=false;toast("That could not be changed")}})};
  const offer=()=>mine()&&r.can_use&&system?r.uses_mine===at?!r.before?"":`<button type="button" data-use="">Go back to the emulator from before</button>`:`<button type="button" class="primary" data-use="1">Use it for ${esc(system)}</button>`:"";
  const watch=async()=>{for(;;){await new Promise(q=>setTimeout(q,400));if(!d.isConnected)return;let j=null;try{j=await (await fetch("/api/emulators/job")).json()}catch(e){continue}
      const bar=box.querySelector(".ei-bar"),p=box.querySelector(".ei-say"),bt=box.querySelector("[data-in]");if(!bar)return;
      if(j.step==="download"){bar.hidden=false;const k=j.total?j.got/j.total:0;bar.firstChild.style.width=(k*100).toFixed(1)+"%";p.textContent=`Downloading: ${mb(j.got)||"0 MB"}${j.total?" of "+mb(j.total):""}`;bt.disabled=false;bt.textContent="Stop";bt.onclick=()=>post("/api/emulators/stop",{})}
      else if(j.step==="unpack"||j.step==="place"){bar.hidden=false;bar.firstChild.style.width="100%";p.textContent=j.step==="unpack"?"Unpacking\u2026":"Putting it in its folder\u2026";bt.disabled=true;bt.textContent="Installing\u2026"}
      else if(j.step==="done"){try{r=await (await fetch("/api/emulators/info?system="+encodeURIComponent(system)+"&name="+encodeURIComponent(name))).json()}catch(e){}emuGet=null;const u=(j.used||[]).length;draw(`<b>${esc(r.name)} is installed.</b> ${u?"It plays your "+esc(system)+" games from now on.":""}`,offer());return}
      else{draw(esc(j.error||"It could not be installed."),offer());return}}};
  const go_=async()=>{const q=box.querySelector("[data-in]");q.disabled=true;const j=await post("/api/emulators/install",{name:r.name,channel:at,system}).catch(()=>null);if(!j||!j.ok){draw(esc(j&&j.error||"It could not be started."),offer());return}watch()};
  const m0=(r.installed||[])[0];if(m0&&b.rows.some(x=>x.channel===m0.channel))at=m0.channel;draw("",offer());
  try{const j=await (await fetch("/api/emulators/job")).json();if(j.on&&j.name===r.name){at=j.channel;draw();watch()}}catch(e){}
}
// ---- click an emulator to read about it
async function emuInfo(system,name="",install=false){
  const q="system="+encodeURIComponent(system)+"&name="+encodeURIComponent(name);let d=$("emuInfo");if(d)d.remove();
  d=document.createElement("dialog");d.id="emuInfo";d.innerHTML=`<div class="ei"><p class="ei-wait">Loading\u2026</p></div>`;document.body.appendChild(d);d.onclose=()=>d.remove();d.onclick=e=>{if(e.target===d)d.close()};d.showModal();
  let r=null;try{r=await (await fetch("/api/emulators/info?"+q)).json()}catch(e){}
  if(!d.isConnected)return;const box=d.firstChild,x=`<button type="button" class="ei-x" aria-label="Close">\u2715</button>`;
  if(!r||!r.ok){box.innerHTML=x+"<p>There is nothing to show about this one yet.</p>";box.querySelector(".ei-x").onclick=()=>d.close();return}
  const a=r.about||{},h=r.here,row=(k,v)=>v?`<div><dt>${k}</dt><dd>${v}</dd></div>`:"",sum=r.used.reduce((n,u)=>n+u.count,0);
  d.setAttribute("aria-label",r.name);
  box.innerHTML=x+`<header><span class="ei-pic"><img src="/emuicon?${q}" alt="" onerror="this.onerror=()=>this.remove();this.src='/sysart/${sysSlug(r.plays[0]||system)}'"></span><div><h2>${esc(r.name)}</h2><p>${esc(r.line||r.label||"")}</p>${h?'<em class="eg-have">On this PC</em>':'<em class="eg-top">Not on this PC</em>'}</div></header>
   <p class="ei-text">${esc(a.text||"Flex Media has no description of this one. What your PC knows about it is below.")}</p>
   <dl>${row("Plays",r.plays.map(esc).join(", "))}${row("Needs",esc(a.needs||""))}${row("Your PC",esc(a.pc||""))}${row("Opens",esc(a.files||""))}${row("Price",esc(a.price||""))}${row("Updates",esc(a.updates||""))}${row("Website",esc(r.site))}</dl>
   ${h?`<h3>On this PC</h3><dl>${row("Version",esc(h.version||"It does not say"))}${row("File from",esc(h.day))}${row("Used for",r.used.length?r.used.map(u=>`${esc(u.system)} (${u.count.toLocaleString()} ${u.count===1?"game":"games"})`).join(", "):"No system in Flex Media")}${row("Where",`<span class="ei-path">${esc(h.path)}</span>`)}</dl>`:""}${r.can_install?'<div class="ei-get"></div>':""}${r.note?`<p class="ei-note">${esc(r.note)}</p>`:""}
   <div class="setbtns">${h?'<button type="button" class="primary" data-eo="run">Open it</button><button type="button" data-eo="folder">Show its folder</button><button type="button" data-essay="1">Settings and buttons</button>':""}${r.site?`<button type="button" ${h?"":'class="primary"'} data-eo="site">Official site</button>`:""}</div>`;
  box.querySelector("[data-essay]")?.addEventListener("click",()=>{d.close();esOpen(h.path)});box.querySelector(".ei-x").onclick=()=>d.close();emuSetup(d,r,system,name);if(install)d.querySelector(".ei-get")?.scrollIntoView({block:"start"});
  box.querySelectorAll("[data-eo]").forEach(b=>b.onclick=async()=>{const k=b.dataset.eo;b.disabled=true;
    const j=await post(k==="site"?"/api/emulators/site":"/api/emulators/open",k==="site"?{system:r.plays[0],name:r.name}:{system,name,what:k}).catch(()=>null);b.disabled=false;
    toast(j&&j.ok?(k==="site"?r.name+"\u2019s website is open in your browser":k==="run"?"Opening "+r.name:"Its folder is open"):k==="site"?"That website could not be opened":"That could not be opened")});
}
// ---- an emulator that is on this PC already: pick its program, then the systems it should play
function emuAdd(mapping){
  $("emuInfo")?.remove();const d=document.createElement("dialog");d.id="emuInfo";d.setAttribute("aria-label","Add an emulator you have");document.body.appendChild(d);d.onclose=()=>d.remove();d.onclick=e=>{if(e.target===d)d.close()};
  const rows=[...mapping].sort((a,b)=>(b.count>0)-(a.count>0)||a.system.localeCompare(b.system));let got=null;
  d.innerHTML=`<div class="ei ea"><button type="button" class="ei-x" aria-label="Close">\u2715</button><h2>Add an emulator you have</h2><p class="ei-text">Pick the emulator\u2019s program. That is the file you open it with, and its name ends in .exe.</p>
   <div class="ea-pick"><input type="text" id="eaExe" placeholder="No program picked yet" aria-label="The emulator\u2019s program" spellcheck="false"><button type="button" class="primary" id="eaBrowse">Browse\u2026</button></div>
   <div id="eaRest" hidden><label for="eaName">Name</label><input type="text" id="eaName" maxlength="60"><h3>Which systems should it play?</h3><p class="ei-note" id="eaSay"></p><div class="ea-list" role="group" aria-label="Systems">${rows.map(r=>`<label><input type="checkbox" value="${esc(r.system)}"><span><b>${esc(r.system)}</b><small>${r.count?r.count.toLocaleString()+(r.count===1?" game":" games"):"No games yet"}${r.name?" \u00b7 now "+esc(r.name):""}</small></span></label>`).join("")}</div>
   <details class="ea-more"><summary>How games are handed to it</summary><p class="ei-note">Leave this alone unless games don\u2019t start. {rom} stands for the game.</p><input type="text" id="eaArgs" spellcheck="false" aria-label="Launch options"></details></div>
   <div class="setbtns"><button type="button" class="primary" id="eaSave" disabled>Add it</button></div></div>`;d.showModal();
  const q=s=>d.querySelector(s),ok=()=>{q("#eaSave").disabled=!(got&&q("#eaExe").value.trim()&&d.querySelector(".ea-list input:checked"))};
  const look=async()=>{const exe=q("#eaExe").value.trim().replace(/^"|"$/g,"");q("#eaExe").value=exe;if(!exe)return;if(!/\.exe$/i.test(exe)){toast("That is not a program. Its name should end in .exe");return}
    got=await fetch("/api/emulators/guess?exe="+encodeURIComponent(exe)).then(r=>r.json()).catch(()=>null);if(!got||!got.ok){toast("That program could not be read");return}
    q("#eaRest").hidden=false;q("#eaName").value=got.name;q("#eaArgs").value=got.args.join(" ");q("#eaSay").textContent=got.systems.length?`${got.name} is good for the ones that are ticked. Change them if you like.`:"Flex Media doesn\u2019t know this one. Tick what it plays.";
    d.querySelectorAll(".ea-list input").forEach(c=>{const r=rows.find(x=>x.system===c.value);c.checked=got.systems.includes(c.value)&&(!r.name||got.systems.length===1)});ok()};
  q(".ei-x").onclick=()=>d.close();q("#eaBrowse").onclick=async e=>{e.target.disabled=true;const j=await post("/api/pick-file",{}).catch(()=>null);e.target.disabled=false;if(j&&j.path){q("#eaExe").value=j.path;look()}};q("#eaExe").onchange=look;q(".ea-list").onchange=ok;
  q("#eaSave").onclick=async()=>{const emulators={},args=q("#eaArgs").value.trim().split(/\s+/).filter(Boolean);for(const c of d.querySelectorAll(".ea-list input:checked"))emulators[c.value]={name:q("#eaName").value.trim()||got.name,exe:q("#eaExe").value.trim(),args:args.length?args:["{rom}"]};
    q("#eaSave").disabled=true;const j=await post("/api/config",{emulators}).catch(()=>null);if(j&&j.ok){const n=Object.keys(emulators);toast(`${q("#eaName").value.trim()||got.name} now plays ${n.length===1?n[0]:n.length+" systems"}`);d.close();await load();go("settings")}else{toast("That could not be saved");ok()}};
}
async function renderSettings(){
  let cfg=APP_CONFIG,st={};
  try{cfg=await (await fetch("/api/config")).json();APP_CONFIG=cfg}catch(e){}
  try{st=await (await fetch("/api/status")).json()}catch(e){}
  const libs=cfg.libraries||LIB.libraries||{};
  const systems=gameSystems();
  let mapping=[];
  try{mapping=(await (await fetch("/api/emulators")).json()).mapping||[]}catch(e){}
  const emuRows=mapping.map(r=>`
    <div class="emurow" data-system="${esc(r.system)}" data-source="${esc(r.source)}">
      <div><b>${esc(r.system)}</b><small>${r.count.toLocaleString()} games · ${r.source==="individual"?"your emulator":r.source==="custom"?"custom":"RetroArch fallback"}${r.exe?(r.exists?" · found":" · NOT FOUND"):""}${r.note?"<br>"+esc(r.note):""}</small>${r.name||r.exe?`<button type="button" class="emumore" data-einfo="${esc(r.system)}">About this emulator</button>`:""}<button type="button" class="emumore" data-more="${esc(r.system)}">See good emulators for this</button></div>
      <input type="text" class="emu-name" value="${esc(r.name||"")}" placeholder="Emulator name" data-default="${esc(r.name||"")}">
      <input type="text" class="emu-exe" value="${esc(r.exe||"")}" placeholder="RetroArch core fallback (no individual emulator)" data-default="${esc(r.exe||"")}" data-args="${esc(JSON.stringify(r.args||["{rom}"]))}">
      <button type="button" class="emubrowse">Browse…</button>
    </div>`).join("");
  const tvMuted=localStorage.getItem("tf-tv-muted")==="1";
  const bannerSecs=+(localStorage.getItem("tf-tv-banner")||cfg.tv_banner_seconds||5);
  $("view-settings").innerHTML=`
   <div class="libhead"><h1>Settings</h1></div>
   <div class="settabs" id="settabs">${tabOrder(cfg).map(k=>`<button data-stab="${k}" class="${settingsTab===k?"on":""}">${TAB_LABELS[k]}</button>`).join("")}</div>
   <div class="setgrid">
    <div class="setpanel" data-panel="libraries"><div class="setcard" style="grid-column:1/-1"><h2>Library scan</h2>
      <div id="scanSummary">${scanSummaryHtml()}</div>
    </div>
    <div class="setcard"><h2>Libraries</h2>
      <p>Folders Flex Media scans. Nothing in them is moved, renamed or deleted.</p>
      <label>Movies</label><input type="text" id="libMovies" value="${esc(libs.movies||"")}">
      <label>Shows</label><input type="text" id="libShows" value="${esc(libs.shows||"")}">
      <label>Games (excluding Video)</label><input type="text" id="libGames" value="${esc(libs.games||"")}">
      <label>Music</label><input type="text" id="libMusic" value="${esc(libs.music||"")}" placeholder="Leave blank until you pick a folder">
      <label>Music Videos</label><input type="text" id="libMusicVideos" value="${esc(libs.music_videos||"")}" placeholder="Leave blank until you pick a folder">
      <label>Audiobooks</label><input type="text" id="libAudiobooks" value="${esc(libs.audiobooks||"")}" placeholder="Leave blank until you pick a folder">
      <label>Podcasts</label><input type="text" id="libPodcasts" value="${esc(libs.podcasts||"")}" placeholder="Leave blank until you pick a folder">
      <label>Books</label><input type="text" id="libBooks" value="${esc(libs.books||"")}" placeholder="Leave blank until you pick a folder">
      <label>Gallery</label><input type="text" id="libGallery" value="${esc(libs.gallery||"")}" placeholder="Leave blank until you pick a folder">
      <label>Verticals</label><input type="text" id="libVerticals" value="${esc(libs.verticals||"")}" placeholder="Leave blank until you pick a folder">
      <div class="setbtns"><button class="primary" id="saveLibs">Save paths</button>
      <button id="rescan">↻ Rescan libraries</button></div>
      <p style="margin-top:12px">${LIB.movies.length} movies · ${LIB.shows.length} shows · ${LIB.games.length.toLocaleString()} games${LIB.scanned_at?" · scanned "+esc(LIB.scanned_at):""}</p>
      <h3 style="margin:18px 0 4px">Automatic scan</h3>
      <p>New files are found on their own: at once on drives inside this PC, and on USB or network drives when you come back to the app or start using it. The list of an unplugged drive stays. Turn one off and that section only changes when you rescan by hand.</p>
      <div class="twocol">${[["movies","Movies"],["shows","TV Shows"],["games","Games"],["music","Music"],["music_videos","Music Videos"],["audiobooks","Audiobooks"],["podcasts","Podcasts"],["books","Books"],["gallery","Gallery"],["verticals","Verticals"]].map(([k,label])=>
        `<div class="toggle"><span>${label}</span><button class="autotoggle ${(cfg.auto_scan||{})[k]!==false?"on":""}" data-autoscan="${k}" aria-label="Auto-scan ${label}"><i></i></button></div>`).join("")}</div>
    </div>
    </div><div class="setpanel" data-panel="appearance"><div class="setcard" id="gfxCard"><h2>3D graphics</h2><p>For the video store, the consoles, the arcade and the music players. If it stutters on this PC, pick a lower one, or turn things down one by one. The store has these too, under Graphics.</p>
      <div id="gfxBox"></div></div><div class="setcard"><h2>Appearance</h2>
      <p>Graphite gray/black is the default. Your theme is saved and stays after restart.</p>
      <div id="themes"><div class="themes">${THEME_LIST.filter(t=>!CONSOLE_LOOK[t[0]]).map(t=>
        `<button data-theme="${t[0]}"><span class="dot" style="background:${t[2]}"></span>${t[1]}</button>`).join("")}</div>
      <div class="themes con"><h3>Console themes</h3>${THEME_LIST.filter(t=>CONSOLE_LOOK[t[0]]).map(t=>{const [pic,cb,ca,ct,st]=CONSOLE_LOOK[t[0]];
        return `<button data-theme="${t[0]}" style="--cb:${cb};--ca:${ca};--ct:${ct}">${pic?`<img loading="lazy" src="/sysart/${pic}" alt="" onerror="this.remove()">`:`<span class="thi">${conIc.pad(t[0],CONSOLE_LOOK[t[0]][2])}</span>`}<b>${t[1]}</b><small class="thy">${Math.floor(CON_YEAR[t[0]]||0)||""}</small><i style="background:linear-gradient(90deg,${st.map((c,i)=>`${c} ${i*100/st.length}% ${(i+1)*100/st.length}%`).join(",")})"></i></button>`}).join("")}</div></div>
      ${Moments.html()}
      <h3 style="margin:18px 0 4px">Menu icons</h3>
      <div id="iconPacks"></div>
      <label class="setcheck"><input type="checkbox" id="bgMove" ${sceneOn()?"checked":""}> Moving background</label>
      <label class="setcheck"><input type="checkbox" id="reelClips" ${localStorage.getItem("tf-reelclips")!=="0"?"checked":""}> Play silent clips at the top of Home, Movies and TV Shows</label>
      <label class="setcheck"><input type="checkbox" id="menuSnd" ${sndOn()?"checked":""}> Menu sounds (console themes)</label>
      <label class="setcheck"><input type="checkbox" id="goInOn" ${goSet("tf-goin")?"checked":""}> Show the game going into its console when I press Play</label>
      <label class="setcheck"><input type="checkbox" id="goPadsOn" ${goSet("tf-pads")?"checked":""}> Plug in the controllers first</label>
      <label class="setcheck"><input type="checkbox" id="goBootOn" ${goSet("tf-boot")?"checked":""}> Show the console starting up</label>
      <label class="setcheck"><input type="checkbox" id="vidInOn" ${goSet("tf-vidin")?"checked":""}> Show the tape or disc going into its player when I play a movie or show</label>
      <label class="setcheck"><input type="checkbox" id="artBack" ${artBackOn()?"checked":""}> Show the art of what I point at behind everything</label>
      <h3 style="margin:18px 0 4px">Your colors</h3>
      <p>Start from a theme, then make it yours. Pick any color for a part of the app, or give one sidebar section its own color. Icons and labels flip light or dark by themselves so they always stay readable.</p>
      <div id="colorParts"></div>
      <details class="setfold"><summary>Section colors — one color per sidebar section</summary>
      <div id="colorSections"></div></details>
      <div class="setbtns"><button id="resetColors">Reset to theme</button></div>
    </div>
    </div><div class="setpanel" data-panel="libraries"><div class="setcard"><h2>Missing artwork</h2>
      <p>One button finds covers, cartridge labels, disc art and console photos you don't have yet, and downloads them to this PC. Art you already have is left alone. To choose a picture yourself, open a game and press Find art.</p>
      <div class="setbtns"><button id="artGet">Get missing artwork</button></div>
      <div id="artState" aria-live="polite"></div>
    </div>
    <div class="setcard"><h2>Posters &amp; box art</h2>
      <p>Real posters from Kitsu, AniList, Jikan, iTunes, TVMaze and Wikipedia, cached in the app folder and reused. Frame grabs are only used when there is no poster anywhere.</p><p>Clearing the cache keeps every cover you picked yourself, and only removes what can be downloaded again.</p>
      <div class="maprow"><b>Real posters</b><span>${st.real_posters??"–"} / ${st.poster_total??"–"}</span></div>
      <div class="maprow"><b>Fallback frame grabs</b><span>${st.poster_fallback??"–"}</span></div>
      <div class="maprow"><b>Game box art</b><span>${st.game_boxart?st.game_boxart.boxart_covered.toLocaleString()+" / "+st.game_boxart.games_total.toLocaleString()+(st.game_boxart.boxart_fetching?" · fetching…":""):"–"}</span></div>
      <div class="setbtns"><button id="refetchPosters">Fetch missing posters &amp; box art</button>
      <button id="clearPosters">Clear poster cache</button></div>
    </div>
    </div><div class="setpanel" data-panel="sections"><div class="setcard"><h2>Sections</h2>
      <p>Show or hide sections in the sidebar and on the Home page. Turning one off only hides it — its library, files and settings stay exactly as they are, and
      you can turn it back on any time.</p>
      <div class="twocol">${[["home","Home"],["tv","Live TV"],["movies","Movies"],["shows","TV Shows"],["games","Games"],["archive","Internet Archive"],["music","Music"],["musicvid","Music Videos"],["audiobooks","Audiobooks"],["podcasts","Podcasts"],["books","Books"],["gallery","Gallery"],["verticals","Verticals"],["watchlist","Watchlist"]].map(([k,label])=>
        `<div class="toggle"><span>${label}</span><button class="sectoggle ${(cfg.sections||{})[k]!==false?"on":""}" data-section="${k}" role="switch" aria-checked="${(cfg.sections||{})[k]!==false}" aria-label="Show ${label}"><i></i></button></div>`).join("")}</div>
    </div>
    </div><div class="setpanel" data-panel="music"><div id="dawnSet"></div>
    </div><div class="setpanel" data-panel="tv"><div class="setcard"><h2>Flex TV</h2>
      <p>Live-TV style channels built from your own library.</p>
      <div class="toggle"><span>Start TV muted</span><button id="tvMuted" class="${tvMuted?"on":""}" aria-label="Start TV muted"><i></i></button></div>
      <div class="toggle"><span>Channel-change static</span><button id="tvStaticTgl" class="${cfg.tv_static===false?"":"on"}" aria-label="Channel-change static"><i></i></button></div>
      <label>Info banner seconds</label>
      <input type="text" id="tvBanner" value="${bannerSecs}" inputmode="numeric">
      <div class="setbtns"><button class="primary" id="saveTV">Save TV options</button>
      <button id="openTV">Open Flex TV</button></div>
    </div>
    <div class="setcard"><h2>Phone &amp; FireStick</h2>
      <p>Watch the same library, posters and resume points on your phone or
      FireStick. Your PC hosts it on your <b>home network only</b> — the
      address below is a local address inside your house, not the internet.
      Do not port-forward it. Anyone connecting needs the PIN. After 5 wrong
      tries a phone has to wait, and longer each time. This PC never does.</p>
      <div class="toggle"><span>Allow phone / FireStick on home network</span>
      <button id="lanToggle" class="${cfg.lan_enabled?"on":""}" aria-label="Allow phone and FireStick"><i></i></button></div>
      ${cfg.lan_enabled?`<div class="maprow"><b>Address</b><span>http://${esc(cfg.lan_ip||"")}:${cfg.port||8901}</span></div>
      <div class="maprow"><b>PIN</b><span style="font-size:22px;letter-spacing:4px">${esc(cfg.lan_pin||"")}</span></div>
      <p>Open the Flex Media app on the phone/FireStick and enter that address
      and PIN once. Progress and watchlist sync both ways.</p>`:
      `<p>Off right now: the app is reachable only on this PC
      (127.0.0.1). Turn it on and the app restarts to start hosting.</p>`}
      <div class="setbtns"><button class="primary" id="saveLan">${cfg.lan_enabled?"Turn off &amp; restart":"Turn on &amp; restart"}</button>
      ${cfg.lan_enabled?`<button id="regenPin">New PIN</button>`:""}</div>
    </div>
    </div><div class="setpanel" data-panel="app">${howAllHTML()}<div class="setcard"><h2>App</h2>
      <p>Flex Media ${esc(cfg.version||"")} · ${cfg.lan_enabled?"home network + PIN":"local only"} (127.0.0.1:${cfg.port||8901}) · Python 3.12</p>
      <div class="setbtns"><button id="shot">Save screenshot</button>
      <button id="restart">Restart app</button></div>
      <p style="margin-top:14px">Flex Media is open source. Get the code, report a problem, or grab the latest installer from GitHub.</p>
      <div class="setbtns"><button id="openGithub">Flex Media on GitHub</button>
      <button id="checkUpdate">Check for updates</button></div>
      <div id="updateBox" style="margin-top:12px"></div>
    </div><div class="setcard" id="licCard"><h2>Licenses</h2><p>Flex Media's own code is free and open, under the Apache License 2.0. It is built with these projects, each under its own license.</p>
      <ul class="liclist"><li><b>pywebview</b><span>The desktop window</span><i>BSD 3-Clause License</i></li><li><b>Babylon.js</b><span>Everything in 3D</span><i>Apache License 2.0</i></li><li><b>Microsoft Rocketbox</b><span>The clerk in the video store and his movements; his clothes were recolored</span><i>MIT License</i></li><li><b>Phosphor Icons</b><span>The sidebar icons</span><i>MIT License</i></li><li><b>Lucide</b><span>A menu icon pack</span><i>ISC License</i></li><li><b>Pixelarticons</b><span>A menu icon pack</span><i>MIT License</i></li><li><b>Fluent Emoji</b><span>A menu icon pack, by Microsoft</span><i>MIT License</i></li><li><b>Tabler, Bootstrap Icons, Ionicons, Iconoir, Huge Icons, Fluent UI System Icons</b><span>Icon packs for the menu</span><i>MIT License</i></li><li><b>Material Symbols, Noto Emoji, MingCute</b><span>Icon packs for the menu</span><i>Apache License 2.0</i></li><li><b>Solar by 480 Design, Streamline, Twemoji</b><span>Icon packs for the menu</span><i>CC BY 4.0</i></li><li><b>Game-icons.net, by Lorc, Delapouite and others</b><span>Icon packs for the menu</span><i>CC BY 3.0</i></li><li><b>Python.NET</b><span>Connects Python to Windows</span><i>MIT License</i></li><li><b>clr-loader</b><span>Starts .NET for Python.NET</span><i>MIT License</i></li><li><b>Bottle</b><span>Part of the desktop window</span><i>MIT License</i></li><li><b>Pillow</b><span>Works with pictures</span><i>MIT-CMU License</i></li><li><b>faster-whisper</b><span>Makes subtitles</span><i>MIT License</i></li><li><b>OpenAI Whisper</b><span>The speech models for subtitles</span><i>MIT License</i></li><li><b>FFmpeg</b><span>Plays, converts and reads video and audio</span><i>GPL 3.0</i></li><li><b>Dawn FM</b><span>The player behind the Music page, changed for Flex Media</span><i>GPL 3.0</i></li><li><b>Python</b><span>Runs the app</span><i>PSF License</i></li></ul>
      <details id="licFull"><summary>Read the full license texts</summary><pre tabindex="0">Getting them…</pre></details>
      <details><summary>Where pictures, sounds and information come from</summary><p>Posters and info from Wikipedia, Kitsu, AniList, Jikan, iTunes and TVMaze. Streaming and game video previews from the Internet Archive (archive.org). Cartridge label and disc scans come from the EmuVR community collection on the Internet Archive, covers from libretro-thumbnails and Wikipedia. Console photography includes Wikimedia Commons images, mostly by Evan-Amos (public domain, CC0 or CC BY-SA) (PlayStation 2 photo by Evan-Amos, CC BY-SA 3.0). Game artwork: cartridge, disc and case photos are real photographs from Wikimedia Commons (including the PlayStation 2 case interior by Aya19790, CC BY-SA 4.0), downloaded once and cached; per-game box art comes from the libretro-thumbnails project (free artwork database), also cached after a single download. The VHS cassette photograph is from Wikimedia Commons (CC BY-SA 4.0). Movie and show details and ratings come from TVMaze, MyAnimeList (via Jikan), AniList and Kitsu, with Wikipedia summaries as a fallback — each rating is labeled with its source in the app, and everything is cached locally after one download. YouTube Music and Spotify open their official sites in the Music section; YouTube Music is a trademark of Google LLC and Spotify is a trademark of Spotify AB. All games, media, artwork and streamed content belong to their respective owners.</p></details>
    </div>
    <div class="setcard"><h2>Automatic game artwork</h2>
      <p>When Flex Media scans your games, it downloads the real-photo cartridge and case templates for your systems once, then fits each game's cover art onto its cartridge automatically. Everything is cached on this PC — each image downloads only once.</p>
      <div class="toggle"><span>Auto-download artwork on scan</span><button id="autoArt" class="${cfg.auto_art===false?"":"on"}" aria-label="Auto-download artwork on scan"><i></i></button></div>
      <div class="toggle"><span>Auto-fetch details &amp; ratings on scan</span><button id="enrichMeta" class="${cfg.enrich_meta===false?"":"on"}" aria-label="Auto-fetch details and ratings"><i></i></button></div>
    </div>
    <div class="setcard"><h2>Doubles</h2>
      <p>Shows each game once when you have several copies of it, such as betas, older versions, re-releases or the same file in two folders. Your files are never deleted, and every copy is still listed on the game's page.</p>
      <div class="toggle"><span>Hide doubles</span><button id="hideDoubles" class="${cfg.hide_doubles===false?"":"on"}" aria-label="Hide doubles"><i></i></button></div>
    </div>
    <div class="setcard"><h2>Settings tab order</h2>
      <p>Put the Settings tabs in the order you like — for example Libraries and Emulators side by side. Saved on this PC.</p>
      <div id="tabOrderList">${tabOrder(cfg).map((k,i,arr)=>`<div class="tabordrow" data-tab="${k}"><b>${TAB_LABELS[k]}</b><span><button data-mv="-1" ${i===0?"disabled":""}>↑ Up</button> <button data-mv="1" ${i===arr.length-1?"disabled":""}>↓ Down</button></span></div>`).join("")}</div>
    </div>
    </div><div class="setpanel" data-panel="player"><div class="setcard"><h2>Video player</h2>
      <p>Premium glass controls: seek with time preview, skip intro, audio &amp; subtitle tracks, resume where you left off.</p>
      <div class="toggle"><span>Autoplay next episode</span><button id="autoplayNext" class="${(cfg.player||{}).autoplay_next!==false?"on":""}" aria-label="Autoplay next episode"><i></i></button></div>
      <div class="toggle"><span>Language to start with, when a video has it</span><select id="langLike" aria-label="Language to start with"><option value="">The file's own</option>${Object.entries(LANGS).slice(0,11).map(([k,n])=>`<option value="${k}" ${langLike().l===k?"selected":""}>${n}</option>`).join("")}</select></div>
      <div class="setbtns"><button class="primary" id="savePlayer">Save player options</button></div>
    </div>
    </div><div class="setpanel" data-panel="emulators"><div class="setcard" id="emuOwn" style="grid-column:1/-1"><div><h2>Emulator settings and buttons</h2><p>Resolution, screen effects, sound and buttons for every emulator you use, without opening them.</p></div><div class="setbtns"><button type="button" class="primary" onclick="esOpen()">Open the settings</button></div></div><div class="setcard" id="emuGetCard" style="grid-column:1/-1"><h2>Get an emulator</h2>
      <p>Pick a system to see good emulators for it. Install gets it from its maker and sets it up for you. Official site opens the maker’s own website. Games and system files are not included.</p>
      <div id="emuGet"><p>Loading…</p></div></div>
    <div class="setcard" style="grid-column:1/-1"><h2>Emulator mapping</h2>
      <p>Your individual emulator per system is primary — RetroArch only fills in where you have none (Commodore 64 / Amiga). Edit a name or exe path and save; Play launches exactly that.</p>
      <details class="setfold"><summary>${mapping.length} systems — show the emulator list</summary>
      ${emuRows||"<p>No games scanned yet.</p>"}</details>
      <div class="setbtns"><button class="primary" id="saveEmulators">Save emulator mapping</button><button type="button" id="addEmulator" aria-haspopup="dialog">Add an emulator I have</button></div>
    </div></div>
   </div>`;
  document.querySelectorAll("[data-einfo]").forEach(b=>b.onclick=()=>emuInfo(b.dataset.einfo));
  emuGetDraw();document.querySelectorAll("[data-more]").forEach(b=>b.onclick=()=>{emuGetDraw(b.dataset.more).then(()=>{$("emuGetCard").scrollIntoView({behavior:"smooth",block:"center"});$("emuGetSys")?.focus({preventScroll:true})})});
  $("langLike").onchange=e=>{const l=e.target.value;if(l)langKeep({language:l});else localStorage.removeItem("tf-audio-lang");toast(l?langName(l)+" first, when a video has it":"Videos start in their own language")};
  document.querySelectorAll("#settabs button").forEach(b=>b.onclick=()=>{settingsTab=b.dataset.stab;renderSettings()});
  document.querySelectorAll("#tabOrderList .tabordrow").forEach(row=>{
    row.querySelectorAll("button").forEach(b=>b.onclick=async()=>{
      const order=tabOrder(cfg),k=row.dataset.tab,i=order.indexOf(k),j=i+(+b.dataset.mv);
      if(i<0||j<0||j>=order.length)return;
      [order[i],order[j]]=[order[j],order[i]];
      const res=await post("/api/config",{settings_tab_order:order});
      if(res.ok){cfg.settings_tab_order=order;APP_CONFIG=cfg;renderSettings()}
      else toast("Could not save tab order");
    });
  });
  document.querySelectorAll(".setpanel").forEach(p=>{p.style.display=p.dataset.panel===settingsTab?"contents":"none"});
  if(settingsTab==="music"&&!window.pywebview)$("dawnSet").innerHTML=`<div class="setcard"><h2>Music</h2><p>The music settings open in the Flex Media window on your PC.</p></div>`;
  else if(settingsTab==="music"){$("dawnSet").innerHTML=dawnHTML();dawnStart()}else if(dawnTimer)dawnStop();
  const aaBtn=document.getElementById("autoArt");
  if(aaBtn)aaBtn.onclick=async()=>{
    const on=!aaBtn.classList.contains("on");
    aaBtn.classList.toggle("on",on);
    const res=await post("/api/config",{auto_art:on});
    if(res.ok){cfg.auto_art=on;APP_CONFIG=cfg;toast(on?"Artwork auto-download on":"Artwork auto-download off")}
    else{aaBtn.classList.toggle("on",!on);toast("Could not save artwork setting")}
  };
  bindArtButton();
  const hdBtn=document.getElementById("hideDoubles");
  if(hdBtn)hdBtn.onclick=()=>setHideDoubles(!hdBtn.classList.contains("on"));
  const emBtn=document.getElementById("enrichMeta");
  if(emBtn)emBtn.onclick=async()=>{
    const on=!emBtn.classList.contains("on");
    emBtn.classList.toggle("on",on);
    const res=await post("/api/config",{enrich_meta:on});
    if(res.ok){cfg.enrich_meta=on;APP_CONFIG=cfg}
    else{emBtn.classList.toggle("on",!on);toast("Could not save details setting")}
  };
  document.querySelectorAll("#themes button").forEach(b=>{
    b.classList.toggle("active",b.dataset.theme===document.documentElement.dataset.theme);
    b.onclick=()=>{const th=b.dataset.theme,nm=b.querySelector("b")?b.querySelector("b").textContent:b.textContent.trim(),again=document.documentElement.dataset.theme===th;let set=false;const change=()=>{if(set)return;set=true;sndLast=performance.now();setTheme(th);renderSettings()};(again?(change(),Promise.resolve(false)):Moments.turnOn(th,change)).then(shown=>{toast(nm+" theme saved");if(!shown)realLoad(th).then(()=>{if(document.documentElement.dataset.theme===th)uiSound("hello")})})}});
  Moments.wire();
  buildColorPickers(cfg);
  ipDraw();
  $("reelClips").onchange=e=>localStorage.setItem("tf-reelclips",e.target.checked?"1":"0");
  $("bgMove").onchange=e=>{localStorage.setItem("tf-bgmove",e.target.checked?"1":"0");sceneStart()};
  $("artBack").onchange=e=>{localStorage.setItem("tf-artback",e.target.checked?"1":"0");if(!e.target.checked)artBackHide(0)};
  $("goPadsOn").onchange=e=>localStorage.setItem("tf-pads",e.target.checked?"1":"0");
  $("goInOn").onchange=e=>localStorage.setItem("tf-goin",e.target.checked?"1":"0");
  $("vidInOn").onchange=e=>localStorage.setItem("tf-vidin",e.target.checked?"1":"0");
  $("goBootOn").onchange=e=>localStorage.setItem("tf-boot",e.target.checked?"1":"0");
  $("menuSnd").onchange=e=>{localStorage.setItem("tf-menusound",e.target.checked?"1":"0");if(e.target.checked)uiSound("open")};
  $("saveLibs").onclick=async()=>{
    const j=await post("/api/config",{libraries:{movies:$("libMovies").value,
      shows:$("libShows").value,games:$("libGames").value,
      music:$("libMusic").value,music_videos:$("libMusicVideos").value,
      audiobooks:$("libAudiobooks").value,podcasts:$("libPodcasts").value,
      books:$("libBooks").value,gallery:$("libGallery").value,
      verticals:$("libVerticals").value}});
    toast(j.ok?"Library paths saved — rescanning…":"Could not save paths");
    if(j.ok){await post("/api/rescan");await load();go("settings")}};
  $("rescan").onclick=async()=>{toast("Rescanning libraries…");
    await post("/api/rescan");await load();go("settings");toast("Library updated")};
  $("refetchPosters").onclick=async()=>{toast("Fetching missing posters…");
    await post("/api/posters/fetch",{force:true});
    toast("Poster fetch running in background (Kitsu, AniList, Jikan, iTunes, Wikipedia)")};
  $("autoplayNext").onclick=()=>$("autoplayNext").classList.toggle("on");
  $("savePlayer").onclick=async()=>{
    await post("/api/config",{player:{autoplay_next:$("autoplayNext").classList.contains("on")}});
    toast("Player options saved")};
  document.querySelectorAll(".emurow").forEach(row=>{
    const btn=row.querySelector(".emubrowse"),exe=row.querySelector(".emu-exe");
    if(!btn||!exe)return;
    btn.onclick=async()=>{
      btn.disabled=true;
      try{
        const j=await post("/api/pick-file",{});
        if(j&&j.path){exe.value=j.path;
          if(!/\.exe$/i.test(j.path))toast("Heads up: that file is not an .exe — it will still save if you keep it");}
      }catch(e){}
      btn.disabled=false;
    };
  });
  $("licFull").ontoggle=async e=>{const p=e.target.querySelector("pre");if(!e.target.open||p.dataset.ok)return;const r=await fetch("/licenses").catch(()=>null);if(r&&r.ok){p.dataset.ok=1;p.textContent=await r.text()}else p.textContent="They could not be opened. Close this and try again."};
  $("addEmulator").onclick=()=>emuAdd(mapping);
  GFX.into($("gfxBox"));
  $("saveEmulators").onclick=async()=>{
    const emulators={};
    document.querySelectorAll(".emurow").forEach(row=>{
      const name=row.querySelector(".emu-name"),exe=row.querySelector(".emu-exe");
      if(!exe.value.trim()&&exe.dataset.default&&row.dataset.source==="custom")emulators[row.dataset.system]=null;
      else if(exe.value.trim()&&(exe.value.trim()!==exe.dataset.default||name.value.trim()!==name.dataset.default)){
        let args=["{rom}"];try{args=JSON.parse(exe.dataset.args)}catch(e){}
        emulators[row.dataset.system]={name:name.value.trim()||"Custom",exe:exe.value.trim(),args:args};
      }
    });
    const j=await post("/api/config",{emulators:emulators});
    toast(j.ok?"Emulator mapping saved":"Could not save mapping");
    if(j.ok){await load();go("settings")}};
  
  $("clearPosters").onclick=async()=>{
    if($("clearPosters").dataset.arm!=="1"){$("clearPosters").dataset.arm="1";
      $("clearPosters").textContent="Tap again to clear cache";return}
    const j=await post("/api/posters/clear");if(j.ok)mxTilesOf.drop("");
    toast(j.ok?`Cleared ${j.removed.toLocaleString()} files${j.kept?`, kept ${j.kept.toLocaleString()} covers that are yours or hard to find`:""}`:"Could not clear cache");
    renderSettings()};
  $("tvMuted").onclick=()=>$("tvMuted").classList.toggle("on");
  $("tvStaticTgl").onclick=()=>$("tvStaticTgl").classList.toggle("on");
  $("saveTV").onclick=async()=>{
    const muted=$("tvMuted").classList.contains("on");
    const secs=Math.max(2,Math.min(15,parseInt($("tvBanner").value)||5));
    localStorage.setItem("tf-tv-muted",muted?"1":"0");
    localStorage.setItem("tf-tv-banner",secs);
    await post("/api/config",{tv_muted:muted,tv_banner_seconds:secs,tv_static:$("tvStaticTgl").classList.contains("on")});
    if(window.APP_CONFIG)APP_CONFIG.tv_static=$("tvStaticTgl").classList.contains("on");
    toast("TV options saved")};
  $("lanToggle").onclick=()=>$("lanToggle").classList.toggle("on");
  $("saveLan").onclick=async()=>{
    const on=$("lanToggle").classList.contains("on");
    if(on===!!cfg.lan_enabled){toast(on?"Already on":"Turn the switch on first");return}
    await post("/api/config",{lan_enabled:on});
    toast(on?"Turning on home-network hosting — restarting…":"Turning off — restarting…");
    try{await post("/api/restart")}catch(e){}};
  const rp=$("regenPin");
  if(rp)rp.onclick=async()=>{await post("/api/config",{lan_pin_regen:true});
    toast("New PIN made. Every phone has to enter it again");renderSettings()};
  $("openTV").onclick=()=>go("tv");
  $("shot").onclick=async()=>{const j=await post("/api/screenshot");
    toast(j.ok?"Screenshot saved to the app folder":"Screenshot failed")};
  $("restart").onclick=async()=>{toast("Restarting Flex Media…");
    try{await post("/api/restart")}catch(e){}};
  $("openGithub").onclick=async()=>{
    const j=await post("/api/open-github",{});
    if(!j.ok)toast("Could not open GitHub in your browser")};
  $("checkUpdate").onclick=async()=>{
    const box=$("updateBox");
    box.innerHTML=`<p>Checking GitHub for the latest release\u2026</p>`;
    let j=null;
    try{j=await (await fetch("/api/update/check")).json()}catch(e){}
    if(!j||!j.ok){box.innerHTML=`<p>${esc((j&&j.error)||"The update check failed. Try again in a bit.")}</p>`;return}
    if(!j.newer){box.innerHTML=`<p><b>You're up to date (v${esc(j.current)}).</b> The latest release on GitHub is v${esc(j.latest)}.</p>`;return}
    box.innerHTML=`<p><b>Update available: v${esc(j.latest)}</b> \u2014 you have v${esc(j.current)}.</p>`+
      (j.notes?`<pre class="updatenotes">${esc(j.notes)}</pre>`:"")+
      (j.download_url?`<div class="setbtns"><button class="primary" id="doUpdate">Update now</button></div><p id="updateProg" style="margin-top:10px"></p>`
        :`<p>This release has no installer attached yet \u2014 open the GitHub page to get it.</p>`);
    const btn=$("doUpdate");
    if(btn)btn.onclick=async()=>{
      btn.disabled=true;
      const prog=$("updateProg");
      const r=await post("/api/update/start",{url:j.download_url,version:j.latest});
      if(!r.ok){prog.textContent=r.error||"Could not start the update.";btn.disabled=false;return}
      prog.textContent="Downloading update\u2026 0%";
      const poll=setInterval(async()=>{
        let st=null;
        try{st=await (await fetch("/api/update/status")).json()}catch(e){}
        if(!st)return;
        if(st.status==="downloading")prog.textContent="Downloading update\u2026 "+(st.pct||0)+"%";
        else if(st.status==="launching"){prog.textContent="Download finished \u2014 the installer is starting. Flex Media will close now and the installer will update it.";clearInterval(poll)}
        else if(st.status==="error"){prog.textContent=st.error||"The update failed.";clearInterval(poll)}
      },700);
    }};
  document.querySelectorAll(".sectoggle").forEach(b=>b.onclick=async()=>{
    b.classList.toggle("on");b.setAttribute("aria-checked",b.classList.contains("on"));
    const sections={};
    document.querySelectorAll(".sectoggle").forEach(x=>
      sections[x.dataset.section]=x.classList.contains("on"));
    SECTIONS=sections;APP_CONFIG.sections=sections;
    const j=await post("/api/config",{sections:sections});
    renderNav();
    toast(j.ok?(b.classList.contains("on")?"Showing ":"Hiding ")+b.getAttribute("aria-label").replace("Show ",""):"Could not save sections")});
  document.querySelectorAll(".autotoggle").forEach(b=>b.onclick=async()=>{
    b.classList.toggle("on");
    const auto={};
    document.querySelectorAll(".autotoggle").forEach(x=>auto[x.dataset.autoscan]=x.classList.contains("on"));
    APP_CONFIG.auto_scan=auto;
    const j=await post("/api/config",{auto_scan:auto});
    toast(j.ok?"Automatic scan settings saved":"Could not save automatic scan")});
  document.querySelectorAll("#view-settings input[id^='lib']").forEach(inp=>{
    const b=document.createElement("button");b.type="button";b.textContent="Browse\u2026";
    b.style.margin="2px 0 10px";
    b.onclick=async()=>{b.disabled=true;const j=await post("/api/pick-folder",{});
      b.disabled=false;
      if(j&&j.path){inp.value=j.path;toast("Folder picked \u2014 press Save paths to use it")}
      else toast("No folder picked \u2014 you can type the path instead")};
    inp.after(b)});
}

// ------------------------------------------------------- internet archive
let iaResults=[],iaItem=null,iaQuery="",iaSearched=false,iaMedia="video";
let iaKind="all",iaSort="best",iaInfo=null,iaRun=0,iaAllFiles=false;
let iaSaved=[];
const iaKept=id=>iaSaved.find(r=>r.id===id);
async function iaLoadSaved(){
  try{const j=await (await fetch("/api/ia/saved")).json();if(j.ok)iaSaved=j.saved}catch(e){}
}
iaLoadSaved().then(()=>{if(view==="archive"&&!iaItem&&!iaResults.length&&!iaSearched)renderArchive();else if(view==="home"&&iaSaved.length&&LIB.scanned_at)redrawHere()});
async function iaSave(id,on,tv){
  const j=await post("/api/ia/saved",{id:id,on:on,tv:tv,search:iaKind==="saved"?"":iaQuery}).catch(()=>null);
  if(!j||!j.ok){toast((j&&j.error)||"Could not save that. Try again.");return false}
  iaSaved=j.saved;tvGuide=null;
  return true;
}
function iaChannelOf(r){return r.search?`the “${r.search}” Archive channel`:r.kind==="movie"?"the Saved Movies channel":"its own channel"}
function iaPaintSaved(){
  document.querySelectorAll("#view-archive [data-iasave]").forEach(b=>{
    const on=!!iaKept(b.dataset.iasave);
    b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);
    b.title=on?"Remove from saved":"Save";b.innerHTML=IC(on?"check":"plus");
  });
  const c=$("iaSavedCount");if(c)c.textContent=iaSaved.length||"";
}
function iaSavedHTML(){
  return iaSaved.length?`<h2 class="gridtitle" style="display:block">Saved \u00b7 ${iaSaved.length}</h2>
    <p class="iap">Saved movies and shows also play on Live TV. Open one to turn that off.</p>
    <div class="grid">${iaSaved.map(iaCardHTML).join("")}</div>`
    :`<p class="iap">Nothing saved yet. Search for a movie or show and press + on it to keep it here and add it to Live TV.</p>`;
}
const iaSmart=()=>iaMedia==="video"&&iaKind!=="every"&&iaKind!=="saved";
function iaTime(n){
  n=Math.round((n||0)/60);if(!n)return "";
  return n<60?`${n} min`:`${Math.floor(n/60)}h ${n%60}m`;
}
function iaWhat(r){
  if(r.kind==="show")return `${r.count} episode${r.count===1?"":"s"}`;
  if(r.kind==="episode")return ["Single episode",iaTime(r.length)].filter(Boolean).join(" \u00b7 ");
  if(r.kind==="movie")return r.count>1?`${r.count} movies`:["Movie",iaTime(r.length)].filter(Boolean).join(" \u00b7 ");
  return "";
}
function iaResultsHTML(){
  const n=iaResults.length,more=iaInfo&&iaInfo.waiting;
  const every=iaSmart()&&iaInfo&&iaInfo.hidden?` <button class="iaevery" id="iaEvery">See everything</button>`:"";
  if(!n)return more?`<p class="iap" aria-live="polite">Still checking what\u2019s in these\u2026</p>`:
    `<p class="iap">${iaSmart()&&iaInfo&&iaInfo.hidden?`No ${iaKind==="movies"?"whole movies":iaKind==="shows"?"shows with episodes":"whole movies or shows"} found for \u201c${esc(iaQuery)}\u201d.${every}`
      :`Nothing found for \u201c${esc(iaQuery)}\u201d. Try a different title or check the spelling.`}</p>`;
  return `<h2 class="gridtitle" style="display:block">${n} result${n===1?"":"s"} \u2014 streaming from archive.org</h2>
    ${iaSmart()?`<p class="iap" aria-live="polite">${more?"Still finding more\u2026":iaInfo&&iaInfo.hidden?`Left out ${iaInfo.hidden} clips, trailers, repeats and other extras.${every}`:""}</p>`:""}
    <div class="grid">${iaResults.map(iaCardHTML).join("")}</div>`;
}
function iaBindResults(){
  $("iaBody").querySelectorAll("[data-ia]").forEach(c=>c.onclick=()=>iaOpenItem(c.dataset.ia));
  $("iaBody").querySelectorAll("[data-iasave]").forEach(b=>b.onclick=async e=>{
    e.stopPropagation();if(b.disabled)return;
    const id=b.dataset.iasave,on=!iaKept(id);b.disabled=true;
    const done=await iaSave(id,on);b.disabled=false;if(!done)return;
    toast(on?`Saved. It\u2019s on ${iaChannelOf(iaKept(id))} on Live TV`:"Removed from saved");
    if(iaKind==="saved"&&view==="archive"&&!iaItem)renderArchive();else iaPaintSaved()});
  const e=$("iaEvery");if(e)e.onclick=()=>{iaKind="every";iaAgain()};
}
function iaFilesHTML(it){
  const vids=iaAllFiles?[]:(it.videos||[]);
  if(!vids.length)return "";
  const row=(v,i)=>`<div class="iafile"><b title="${esc(v.name)}">${esc(v.title)}</b><span>${esc(iaTime(v.length))}</span><span>${esc(iaFmtSize(v.size))}</span><button class="glassbtn iaVid" data-i="${i}" aria-label="Play ${esc(v.title)}">\u25b6 Play</button></div>`;
  const seasons=new Set(vids.map(v=>v.season));let last,html="";
  vids.forEach((v,i)=>{
    if(seasons.size>1&&v.season!==last){last=v.season;
      html+=`<h4 class="iaseason">${v.season==null?"Other videos":v.season===0?"Specials":"Season "+v.season}</h4>`}
    html+=row(v,i)});
  return html;
}
function iaFmtSize(n){
  if(!n)return "";
  const u=["B","KB","MB","GB"];let i=0,x=n;
  while(x>=1024&&i<u.length-1){x/=1024;i++}
  return (i?x.toFixed(1):Math.round(x))+" "+u[i];
}
function iaCardHTML(r){
  return `<div class="card" data-ia="${esc(r.id)}"><div class="poster"><div class="ph"><b>${esc(initials(r.title))}</b><span>${esc(r.title)}</span></div>`+
    `<img loading="lazy" src="${esc(r.thumb)}" alt="" onerror="this.remove()"><div class="playov"><span>\u25b6</span></div>${iaMedia==="video"?`<button class="iasave ${iaKept(r.id)?"on":""}" data-iasave="${esc(r.id)}" aria-pressed="${!!iaKept(r.id)}" aria-label="Save ${esc(r.title)}" title="${iaKept(r.id)?"Remove from saved":"Save"}">${IC(iaKept(r.id)?"check":"plus")}</button>`:""}</div>
    <h3>${esc(r.title)}</h3><p>${esc([iaWhat(r),r.year].filter(Boolean).join(" \u00b7 ")||"Internet Archive")}</p></div>`;
}
const IA_START={video:[["Night of the Living Dead","Horror, 1968",352],["Popeye","Classic cartoons",210],["Flash Gordon","Space serials",262],["Charlie Chaplin","Silent comedy",32],["Sherlock Holmes","Mysteries",150],["Betty Boop","Classic cartoons",322],["Superman","1940s cartoons",222],["Plan 9 from Outer Space","Science fiction, 1957",178]],
  audio:[["Sherlock Holmes","Audiobooks and radio plays",150],["The Shadow","Old-time radio",262],["Alice in Wonderland","Audiobook",200],["Suspense","Old-time radio",352],["Dracula","Audiobook",8],["The War of the Worlds","Audiobook and radio play",32]]};
const iaStartHTML=()=>`<h3 style="margin:0">Somewhere to start</h3><div class="iastart">${IA_START[iaMedia==="audio"?"audio":"video"].map(([t,s,h])=>`<button data-iastart="${esc(t)}" style="--h:${h}"><b>${esc(t)}</b><small>${esc(s)}</small></button>`).join("")}</div>`;
function renderArchive(){
  const sec=$("view-archive");
  let body="";
  if(iaItem){
    const it=iaItem;
    body=`<button class="glassbtn" id="iaBack" style="background:var(--card);color:var(--text);border-color:var(--line)">\u2190 Back to results</button>
    <div class="iadetail"><img src="${esc(it.thumb)}" alt="" onerror="this.style.display='none'">
    <div class="iameta"><h2 style="margin:4px 0 8px">${esc(it.title)}</h2>
    <p>${esc([it.year,it.creator].filter(Boolean).join(" \u00b7 "))}</p>
    ${iaMedia==="video"&&(it.videos||[]).length?`<div class="iaacts"><button class="pillbtn" id="iaKeep">${IC(iaKept(it.id)?"check":"plus")}${iaKept(it.id)?"Saved":"Save"}</button>${iaKept(it.id)?`<button class="glassbtn" id="iaTv" aria-pressed="${iaKept(it.id).tv!==false}">${iaKept(it.id).tv!==false?"On Live TV":"Not on Live TV"}</button>${iaKept(it.id).tv!==false?`<button class="glassbtn" id="iaWatch">Watch on Live TV</button>`:""}`:""}</div>`:""}
    <p class="iap">${esc(it.description||"")}</p></div></div>
    <h3 style="margin:16px 0 6px">${iaMedia==="audio"?"Audio files":iaFilesHTML(it)?(it.videos.length>1?`${it.videos.length} videos`:"Video"):"Files"} \u2014 pick one to play</h3>`+
    ((it.videos||[]).length&&it.files.length>it.videos.length?`<button class="iaevery" id="iaAllFiles">${iaAllFiles?"Show one of each":"Show every file and format"}</button>`:"")+
    (iaFilesHTML(it)?iaFilesHTML(it):it.files.length?it.files.map((f,i)=>`<div class="iafile"><b title="${esc(f.name)}">${esc(f.name)}</b><span>${esc(f.format||"")}</span><span>${esc(iaFmtSize(f.size))}</span><button class="glassbtn iaPlay" data-i="${i}">\u25b6 Play</button></div>`).join("")
      :`<p class="iap">No playable ${iaMedia==="audio"?"audio":"video"} files were listed for this item.</p>`);
  }else if(iaKind==="saved"&&iaMedia==="video"){
    body=iaSavedHTML();
  }else if(iaSearched||iaResults.length){
    body=iaResultsHTML();
  }else{
    body=iaStartHTML()+(iaSaved.length&&iaMedia==="video"?iaSavedHTML():"");
  }
  sec.innerHTML=`
   <div class="libhead"><h1>Internet Archive</h1></div>
   <div class="iatop">
   <div class="gamesearch"><input type="search" id="iaSearch" placeholder="Search the Internet Archive" value="${esc(iaQuery)}">
   <button class="glassbtn" id="iaGo" style="background:var(--card);color:var(--text);border-color:var(--line)">Search</button></div>
   <p class="iap">${iaMedia==="audio"
     ?"Search free audiobooks, old-time radio, music and spoken-word audio on the Internet Archive and stream them right here. Nothing is downloaded to your PC."
     :iaSmart()?"Finds whole movies and shows with episodes on the Internet Archive, and skips clips, trailers and other extras. Nothing is downloaded to your PC.":"Search millions of free movies, cartoons, TV shows and more on the Internet Archive and stream them right here. Nothing is downloaded to your PC."}</p>
   </div>
   <div class="iabar">
   <div class="svcbar iafilter"><span class="svcbarlabel">Media</span>
   <button class="glassbtn ${iaMedia==="video"?"on":""}" data-iamedia="video" aria-pressed="${iaMedia==="video"}">Video</button>
   <button class="glassbtn ${iaMedia==="audio"?"on":""}" data-iamedia="audio" aria-pressed="${iaMedia==="audio"}">Audio &amp; Audiobooks</button></div>
   ${iaMedia==="video"?`<div class="svcbar iafilter"><span class="svcbarlabel">Show</span>
   ${[["all","Movies &amp; shows"],["movies","Movies"],["shows","TV shows"],["every","Everything"],["saved","Saved"]].map(([k,l])=>`<button class="glassbtn ${iaKind===k?"on":""}" data-iakind="${k}" aria-pressed="${iaKind===k}">${l}${k==="saved"?` <span id="iaSavedCount">${iaSaved.length||""}</span>`:""}</button>`).join("")}
   ${iaSmart()?`<label class="svcbarlabel iasort" for="iaSort">Sort</label><select id="iaSort">${[["best","Best match"],["new","Newest release"],["added","Recently added"]].map(([k,l])=>`<option value="${k}" ${iaSort===k?"selected":""}>${l}</option>`).join("")}</select>`:""}</div>`:""}
   </div>
   <div id="iaBody">${body}</div>`;
  const input=$("iaSearch");
  $("iaGo").onclick=iaDoSearch;
  sec.querySelectorAll("[data-iastart]").forEach(b=>b.onclick=()=>{input.value=b.dataset.iastart;iaDoSearch()});
  sec.querySelectorAll("[data-iamedia]").forEach(b=>b.onclick=()=>{
    if(iaMedia!==b.dataset.iamedia){iaMedia=b.dataset.iamedia;
      iaRun++;iaItem=null;iaResults=[];iaSearched=false;renderArchive()}});
  sec.querySelectorAll("[data-iakind]").forEach(b=>b.onclick=()=>{
    if(iaKind!==b.dataset.iakind){iaKind=b.dataset.iakind;iaAgain()}});
  if($("iaSort"))$("iaSort").onchange=e=>{iaSort=e.target.value;iaAgain()};
  if($("iaAllFiles"))$("iaAllFiles").onclick=()=>{iaAllFiles=!iaAllFiles;renderArchive()};
  input.addEventListener("keydown",e=>{if(e.key==="Enter")iaDoSearch()});
  if($("iaKeep"))$("iaKeep").onclick=async()=>{const it=iaItem,on=!iaKept(it.id);$("iaKeep").disabled=true;
    if(await iaSave(it.id,on))toast(on?`Saved. It\u2019s on ${iaChannelOf(iaKept(it.id))} on Live TV`:"Removed from saved");
    if(view==="archive"&&iaItem===it)renderArchive()};
  if($("iaTv"))$("iaTv").onclick=async()=>{const it=iaItem,on=iaKept(it.id).tv===false;
    if(await iaSave(it.id,true,on))toast(on?"Added to Live TV":"Taken off Live TV");
    if(view==="archive"&&iaItem===it)renderArchive()};
  if($("iaWatch"))$("iaWatch").onclick=async()=>{const r=iaKept(iaItem.id);
    pendingChannel=r.kind==="movie"&&!r.search?9:r.channel;
    try{await fetchGuide();const c=tvGuide.channels.find(c=>String(c.saved||"").split("|").includes(r.id));if(c)pendingChannel=c.number}catch(e){}
    go("tv")};
  const back=$("iaBack");
  if(back)back.onclick=()=>{leavePlace();iaItem=null;renderArchive();landPlace()};
  if(!iaItem)iaBindResults();
  wireServiceBar(sec);
  sec.querySelectorAll(".iaVid").forEach(b=>b.onclick=()=>{
    const v=iaItem.videos[+b.dataset.i];
    if(v)playRemote(v.url,iaItem.title,v.title)});
  sec.querySelectorAll(".iaPlay").forEach(b=>b.onclick=()=>{
    const f=iaItem.files[+b.dataset.i];
    if(f)playRemote(f.url,iaItem.title,f.name)});
}
// Same words, different buttons: search again if there was a search.
function iaAgain(){
  const q=($("iaSearch")&&$("iaSearch").value||iaQuery).trim();
  if(iaKind==="saved"){iaItem=null;iaRun++;renderArchive();return}
  iaQuery=q;iaItem=null;iaResults=[];iaInfo=null;iaRun++;
  if(!q)iaSearched=false;
  renderArchive();
  if(q)iaDoSearch();
}
async function iaDoSearch(){
  const input=$("iaSearch"),run=++iaRun;
  iaQuery=(input.value||"").trim();
  if(!iaQuery){toast("Type something to search for");return}
  if(iaKind==="saved"){iaKind="all";renderArchive();$("iaSearch").value=iaQuery}
  iaItem=null;iaSearched=true;iaResults=[];iaInfo={waiting:1};
  $("iaBody").innerHTML=`<p class="iap" aria-live="polite">Searching the Internet Archive\u2026</p>`;
  const url="/api/ia/search?q="+encodeURIComponent(iaQuery)+"&media="+iaMedia+(iaSmart()?`&kind=${iaKind}&sort=${iaSort}`:"");
  for(let look=0;look<9;look++){
    let j=null;
    try{j=await (await fetch(url+(look?"&again=1":""))).json()}catch(e){}
    if(run!==iaRun)return;
    if(!j||!j.ok){
      if(look){iaInfo.waiting=0;break}
      iaSearched=false;iaInfo=null;
      if(view==="archive"&&$("iaBody"))$("iaBody").innerHTML=`<p class="iap">${esc((j&&j.error)||"Search failed. Check your internet connection and try again.")}</p>`;return}
    const same=look&&(j.results||[]).length===iaResults.length;
    iaResults=j.results||[];iaInfo={hidden:j.hidden||0,waiting:look<8?j.waiting||0:0};
    if(!look)PLACES.delete("archive|");
    if(view==="archive"&&!iaItem&&$("iaBody")&&!(same&&iaInfo.waiting)){
      $("iaBody").innerHTML=iaResultsHTML();iaBindResults()}
    if(!iaInfo.waiting)break;
  }
}
async function iaOpenItem(id){
  const iaY=window.scrollY,iaKey=placeNow&&placeNow.key;
  $("iaBody").innerHTML=`<p class="iap">Loading\u2026</p>`;
  let j=null;
  try{j=await (await fetch("/api/ia/item?id="+encodeURIComponent(id)+"&media="+iaMedia)).json()}catch(e){}
  if(!j||!j.ok){toast((j&&j.error)||"Could not load that item");renderArchive();return}
  if(view!=="archive"){iaItem=j;return}
  leavePlace();if(iaKey)PLACES.get(iaKey).y=iaY;
  iaAllFiles=false;iaItem=j;renderArchive();landPlace();
}
async function playRemote(url,title,subtitle,badge,kind){
  stopDetailPreview();stopPreview();
  savePlayerProgress(true);
  playerPath="archive:"+url;playerRemote=url;
  P.retried=0;P.soft=false;P.audio=-1;P.sub=-1;
  clearSubtitleTracks($("playerVideo"),"playerSubs");
  P.info=null;P.duration=0;P.resumedFrom=0;hideUpNext();closeMenus();
  playerEntry={id:"",kind:kind||"archive",title:title||"Internet Archive",
    subtitle:subtitle||"",badge:badge||"Internet Archive",path:playerPath};
  $("playerTitle").textContent=title||"Internet Archive";
  $("playerSub").textContent=subtitle||"";
  $("playerOverlay").classList.add("open");
  showPlayerUI();
  P.next=null;buildPlayerMenus();
  loadStream(0);
}

let searchTimer=null;
$("search").addEventListener("input",()=>{
  clearTimeout(searchTimer);
  // On the Music page the box at the top searches music.
  if(view==="music"&&musicTab==="dawn"&&(dawnFlex||MUSIC_HERE)){
    const q=$("search").value.trim();dawnSync.at=Date.now();
    searchTimer=setTimeout(()=>{dawnPage=q?"search":"home";markMusicTab();dawnSend(q?"search "+q:"go home");if(MUSIC_HERE)mxSoon()},420);return}
  searchTimer=setTimeout(()=>{
    if($("search").value.trim()){if(view!=="search")go("search");else renderLibrary()}
    else if(view==="search")go("home");
  },260);
});
function updateStatus(extra){
  const stEl=$("status");if(!stEl)return;
  stEl.textContent=`${LIB.movies.length} movies · ${LIB.shows.length} shows · ${LIB.games.length} games`+
    (LIB.scanned_at?` — scanned ${LIB.scanned_at}`:"")+(extra?` · ${extra}`:"");
}
async function load(){
  // Slow first scan: say so instead of showing an empty page.
  const vh=$("view-home");
  const slow=setTimeout(()=>{if(vh&&!vh.innerHTML.trim()){
    vh.innerHTML='<p style="opacity:.75;font-size:18px;padding:40px 8px">Scanning your folders…</p>';vh.classList.add("on")}},500);
  for(let i=0;i<10;i++){
    const r=await fetch("/api/library");LIB=await r.json();applyDoubles();
    if(LIB.movies.length||LIB.shows.length||LIB.games.length)break;
    // Scan finished and found nothing: the library really is empty.
    try{
      const st=await (await fetch("/api/status")).json(),c=st.counts||{};
      if(!st.scanning&&st.scanned_at&&!c.movies&&!c.shows&&!c.games)break;
    }catch(e){}
    const stEl2=$("status");if(stEl2)stEl2.textContent="Scanning libraries…";
    await new Promise(res=>setTimeout(res,1200));
  }
  clearTimeout(slow);
  await mergeServerProgress();
  go("home");updateStatus();
}
function scanNotesHtml(){
  const rep=(LIB&&LIB.scan_report)||{};
  const names={movies:"Movies",shows:"Shows",games:"Games",music:"Music",music_videos:"Music Videos",audiobooks:"Audiobooks",podcasts:"Podcasts",books:"Books",gallery:"Gallery",verticals:"Verticals"};
  let out="";
  for(const k in names){const r=rep[k];if(!r||!r.root)continue;
    if(r.error)out+='<p style="color:#ff7b72;margin:6px 0 0">\u26a0 '+names[k]+": "+esc(r.error)+"</p>";
    else out+='<p style="opacity:.75;margin:6px 0 0">\u2713 '+names[k]+": "+Number(r.count||0).toLocaleString()+" found</p>";}
  return out;
}

function _rgbToHex(rgb){const m=String(rgb||"").match(/\d+(\.\d+)?/g);
  if(!m||m.length<3)return "#888888";
  return "#"+m.slice(0,3).map(x=>Math.round(+x).toString(16).padStart(2,"0")).join("")}
function buildColorPickers(cfg){
  const cc=(cfg&&cfg.custom_colors)||{sections:{},parts:{}};
  const parts=cc.parts||{},secs=cc.sections||{};
  const cs=getComputedStyle(document.documentElement);
  const effVar=v=>_rgbToHex(cs.getPropertyValue(v));
  const partRows=[["accent","Accent color"],["main_bg","Main background"],["sidebar_bg","Sidebar background"],["card_bg","Card background"]];
  const varFor={accent:"--accent",main_bg:"--bg",sidebar_bg:"--bg2",card_bg:"--card"};
  const mkRow=(label,val,grp,key)=>{
    const row=document.createElement("div");row.className="colorrow";
    const lab=document.createElement("span");lab.textContent=label;row.appendChild(lab);
    const inp=document.createElement("input");inp.type="color";inp.value=val;
    const clr=document.createElement("button");clr.textContent="Theme";
    clr.title="Go back to the theme's color for this one";
    clr.style.display=(grp==="parts"?parts[key]:secs[key])?"":"none";
    inp.oninput=()=>{
      const c=(APP_CONFIG.custom_colors=APP_CONFIG.custom_colors||{sections:{},parts:{}});
      if(grp==="parts")c.parts[key]=inp.value;else (c.sections=c.sections||{})[key]=inp.value;
      clr.style.display="";applyCustomColors();
      clearTimeout(inp._t);inp._t=setTimeout(()=>post("/api/config",{custom_colors:APP_CONFIG.custom_colors}),350);
    };
    clr.onclick=()=>{
      const c=(APP_CONFIG.custom_colors=APP_CONFIG.custom_colors||{sections:{},parts:{}});
      if(grp==="parts")delete c.parts[key];else delete (c.sections||{})[key];
      applyCustomColors();post("/api/config",{custom_colors:APP_CONFIG.custom_colors});
      renderSettings();
    };
    row.appendChild(inp);row.appendChild(clr);return row;
  };
  const cp=$("colorParts");
  if(cp){cp.innerHTML="";partRows.forEach(([k,label])=>cp.appendChild(mkRow(label,parts[k]||effVar(varFor[k]),"parts",k)));}
  const csx=$("colorSections");
  if(csx){csx.innerHTML="";NAV.forEach(([k,label])=>csx.appendChild(mkRow(label,secs[k]||effVar("--accent2"),"sections",k)));}
  const rc=$("resetColors");
  if(rc)rc.onclick=async()=>{
    APP_CONFIG.custom_colors={sections:{},parts:{}};applyCustomColors();
    await post("/api/config",{custom_colors:{sections:{},parts:{}}});
    toast("Colors reset to the theme");renderSettings()};
}
document.head.insertAdjacentHTML("beforeend","<style>.scannote{margin:2px 0 10px;padding:8px 12px;border-radius:10px;background:#e0a5301f;border:1px solid #e0a53055;font-size:13px;line-height:1.45}</style>");
function scanSummaryHtml(){
  const rep=(LIB&&LIB.scan_report)||{};
  const libs=(APP_CONFIG&&APP_CONFIG.libraries)||(LIB&&LIB.libraries)||{};
  const names={movies:"Movies",shows:"TV Shows",games:"Games",music:"Music",music_videos:"Music Videos",audiobooks:"Audiobooks",podcasts:"Podcasts",books:"Books",gallery:"Gallery",verticals:"Verticals"};
  let rows="";
  for(const k in names){
    const root=(rep[k]&&rep[k].root)||libs[k]||"";
    if(!root)continue;
    const r=rep[k]||{};
    if(r.error)rows+='<div class="maprow"><b>'+names[k]+'</b><span style="color:#ff7b72">'+esc(r.error)+'</span></div><p class="scanpath">'+esc(root)+'</p>';
    else rows+='<div class="maprow"><b>'+names[k]+'</b><span>'+Number(r.count||0).toLocaleString()+' found</span></div><p class="scanpath">'+esc(root)+'</p>'+(r.notes||[]).map(n=>'<p class="scannote">'+esc(n)+'</p>').join("");
  }
  if(!rows)rows="<p>No library folders are set yet \u2014 add them under Libraries below.</p>";
  return '<p>Last scan: '+((LIB&&LIB.scanned_at)?esc(LIB.scanned_at):"not scanned yet")+'. This is what Flex Media found in each folder.</p>'+rows;
}
const TAB_LABELS={libraries:"Libraries",emulators:"Emulators",sections:"Sections",tv:"TV & Phone",player:"Player",music:"Music",app:"App",appearance:"Appearance"};
const TAB_DEFAULT=["libraries","emulators","sections","tv","player","music","app","appearance"];
function tabOrder(cfg){
  const saved=(cfg&&cfg.settings_tab_order)||[];
  const out=saved.filter(k=>TAB_DEFAULT.includes(k));
  TAB_DEFAULT.forEach(k=>{if(!out.includes(k))out.push(k)});
  return out;
}
let settingsTab="libraries";

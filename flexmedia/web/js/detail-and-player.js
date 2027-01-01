// ---------------------------------------------------------- detail/player
let playerPath=null,playerEntry=null,playerRemote=null;
let P={base:0,duration:0,audio:-1,sub:-1,info:null,next:null,autoplay:true,
       retried:0,hideTimer:null,lastSave:0,scrubbing:false,resumedFrom:0,
       upNextTimer:null,soft:false};
function streamURL(path,t,transcode){
  let u="/stream?path="+encodeURIComponent(path)+"&t="+(t||0);
  if(transcode)u+="&transcode=1";
  if(P.audio>=0)u+="&audio="+P.audio;
  if(P.soft)u+="&soft=1";
  return u;
}
// ---- a file the window can play by itself goes to it untouched: nothing to convert, and the sound
// can't drift from the picture. All others, and any that turn out not to play, are converted.
const playWays=new Map(),noDirect=new Set();
const directURL=path=>"/videofile?path="+encodeURIComponent(path);
// o: path, t, audio, plain (true: don't try it untouched), url (the converted one), set(base,direct)
function startVideo(v,o,then){
  const key=o.path+"|"+o.audio+"|"+langAsk(),me=v._turn=(v._turn||0)+1;clearTimeout(v._watch);
  const go=direct=>{
    o.set(direct?0:o.t,direct);v._direct=direct?o.path:"";v.src=direct?directURL(o.path):o.url();
    if(direct){if(o.t>0)v.currentTime=o.t;
      // no picture after a while: convert it after all
      v._watch=setTimeout(()=>{if(v._turn===me&&v._direct&&v.readyState<2&&!v.error)v.dispatchEvent(new Event("error"))},9000)}
    then(v)};
  if(o.plain||noDirect.has(o.path)||!/\.(mp4|m4v|mkv|webm)$/i.test(o.path)||/^https?:/.test(o.path))return go(false);
  if(playWays.has(key))return go(playWays.get(key));
  v.pause();
  fetch("/api/play-way?path="+encodeURIComponent(o.path)+(o.audio>=0?"&audio="+o.audio:langAsk())).then(r=>r.json()).catch(()=>({})).then(j=>{
    if("direct" in j)playWays.set(key,!!j.direct);if(v._turn===me)go(!!j.direct)});
}
function stopVideo(v){v._turn=(v._turn||0)+1;v._direct="";clearTimeout(v._watch);v.pause();v.removeAttribute("src");v.load()}
// true: it was playing untouched and did not work, so this file is converted from now on
const notDirect=v=>{if(!v._direct)return false;noDirect.add(v._direct);v._direct="";return true};
function fmtClock(sec){
  sec=Math.max(0,Math.floor(sec||0));
  const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),x=sec%60;
  return (h?h+":"+String(m).padStart(2,"0"):m)+":"+String(x).padStart(2,"0");
}
function playerNow(){const v=$("playerVideo");return P.base+(isFinite(v.currentTime)?v.currentTime:0)}
function findNextEpisode(path){
  for(const show of LIB.shows){
    const i=show.episodes.findIndex(e=>e.path===path);
    if(i>=0&&i+1<show.episodes.length){
      const e=show.episodes[i+1];
      return {path:e.path,title:show.title,
        subtitle:"S"+String(e.season).padStart(2,"0")+"E"+String(e.episode??0).padStart(2,"0")+" · "+e.title,
        entry:{id:show.id,kind:"show",title:show.title,
          subtitle:"S"+String(e.season).padStart(2,"0")+"E"+String(e.episode??0).padStart(2,"0")+" · "+e.title,
          badge:show.network||show.studio||"",path:e.path}};
    }
  }
  for(const pod of (LIB.podcasts||[])){
    const i=(pod.episodes||[]).findIndex(e=>e.path===path);
    if(i>=0&&i+1<pod.episodes.length){
      const e=pod.episodes[i+1];
      return {path:e.path,title:pod.title,subtitle:"Episode "+(e.episode||i+2)+" · "+e.title,
        entry:{id:pod.id,kind:"podcast",title:pod.title,subtitle:"Episode "+(e.episode||i+2)+" · "+e.title,badge:"",path:e.path}};
    }
  }
  for(const book of (LIB.audiobooks||[])){
    const i=(book.chapters||[]).findIndex(c=>c.path===path);
    if(i>=0&&i+1<book.chapters.length){
      const c=book.chapters[i+1];
      return {path:c.path,title:book.title,subtitle:"Chapter "+(c.index||i+2)+" · "+c.title,
        entry:{id:book.id,kind:"audiobook",title:book.title,subtitle:"Chapter "+(c.index||i+2)+" · "+c.title,badge:"",path:c.path}};
    }
  }
  return null;
}
function savePlayerProgress(force){
  if(!playerPath||playerRemote||!P.duration)return;
  const t=playerNow();
  if(!force&&Date.now()-P.lastSave<5000)return;
  P.lastSave=Date.now();
  const entry=Object.assign({},playerEntry||{},{path:playerPath,t:t,duration:P.duration});
  post("/api/progress",entry).catch(()=>{});
  const c=continueList.find(x=>x.path===playerPath);
  if(c){c.progress=Math.min(1,t/P.duration);c.t=t;c.duration=P.duration;saveContinue()}
}
function loadStream(t){
  const v=$("playerVideo");
  if(playerRemote){
    P.base=0;
    if(v.getAttribute("src")!==playerRemote){
      v.src=playerRemote;v.playbackRate=P.rate||1;
      v.play().catch(()=>{});
    }else{
      try{v.currentTime=Math.max(0,t||0)}catch(e){}
    }
    updatePlayerUI();return;
  }
  t=Math.max(0,t||0);
  startVideo(v,{path:playerPath,t,audio:P.audio,plain:P.soft,url:()=>streamURL(playerPath,t,false),set:(b,d)=>{P.base=b;P.direct=d}},()=>{
    v.playbackRate=P.rate||1;
    applySubtitleTrack();
    v.play().catch(e=>{if(e&&e.name==="AbortError")return;v.muted=true;updateVolumeUI();v.play().catch(()=>{})});
    updatePlayerUI()});
}
function seekTo(t){
  if(!playerPath)return;
  if(playerRemote){const v=$("playerVideo");
    try{v.currentTime=Math.max(0,t)}catch(e){}
    flashPlayer(fmtClock(t));updatePlayerUI();return}
  t=Math.max(0,Math.min(t,P.duration?P.duration-1:t));
  const v=$("playerVideo"),rel=t-P.base;
  if(P.direct&&v._direct===playerPath){v.currentTime=t;flashPlayer(fmtClock(t));updatePlayerUI();return}
  let buffered=false;
  try{for(let i=0;i<v.buffered.length;i++){
    if(rel>=v.buffered.start(i)-0.5&&rel<=v.buffered.end(i)-1){buffered=true;break}}}catch(e){}
  if(buffered&&rel>=0){v.currentTime=rel}
  else loadStream(t);
  flashPlayer(fmtClock(t));
  updatePlayerUI();
}
function flashPlayer(text,icon){
  const f=$("playerFlash");if(icon)f.innerHTML=IC(icon);else f.textContent=text;
  f.classList.remove("show");void f.offsetWidth;f.classList.add("show");
}
function showPlayerUI(){
  $("playerOverlay").classList.remove("hide-ui");
  clearTimeout(P.hideTimer);
  P.hideTimer=setTimeout(()=>{
    const v=$("playerVideo");
    if(!$("playerVideo").paused&&!P.scrubbing&&!document.querySelector(".pmenu.open"))
      $("playerOverlay").classList.add("hide-ui");
  },2800);
}
// The language you like: picked once in any audio menu (or in Settings),
// used by every show, film and channel that has it.
const LANGS={eng:"English",jpn:"Japanese",spa:"Spanish",por:"Portuguese",fre:"French",ger:"German",ita:"Italian",kor:"Korean",chi:"Chinese",hin:"Hindi",rus:"Russian",tam:"Tamil",tel:"Telugu",tha:"Thai",ara:"Arabic",pol:"Polish",dut:"Dutch",tur:"Turkish",vie:"Vietnamese",ind:"Indonesian",may:"Malay",fil:"Filipino"};
const LANG_SAME={en:"eng",ja:"jpn",jp:"jpn",es:"spa",pt:"por",fr:"fre",fra:"fre",de:"ger",deu:"ger",it:"ita",ko:"kor",zh:"chi",zho:"chi",hi:"hin",ru:"rus",nl:"dut",nld:"dut"};
const langCode=x=>{const c=String(x||"").trim().toLowerCase().split(/[-_]/)[0];return /^(und|unk|mis|zxx)$/.test(c)?"":LANG_SAME[c]||c};
const langName=x=>{const c=langCode(x);return LANGS[c]||(c?c.toUpperCase():"")};
function langLike(){try{return JSON.parse(localStorage.getItem("tf-audio-lang")||"null")||{}}catch(e){return {}}}
function langKeep(track){const l=langCode(track&&track.language);if(l)localStorage.setItem("tf-audio-lang",JSON.stringify({l,t:track.title||""}))}
const langAsk=()=>{const k=langLike();return k.l?"&lang="+encodeURIComponent(k.l)+(k.t?"&ltitle="+encodeURIComponent(k.t):""):""};
function audioItemsFor(info,first){
  const a=info.audio||[];
  const items=a.map((x,i)=>({value:x.index,label:[langName(x.language)||"Track "+(i+1),x.title&&x.title.toLowerCase()!==langName(x.language).toLowerCase()?x.title:""].filter(Boolean).join(" · ")+(x.default&&a.length>1?" · file's own":"")}));
  if(!items.length)items.push({value:-1,label:"Default audio"});
  const o=info.other_copy;
  if(o&&o.languages.length)items.push({value:"copy",label:o.languages.map(langName).join(", ")+" · from your other copy"});
  else if(a.length===1)items.push({value:"none",disabled:true,label:langName(a[0].language)?"Only "+langName(a[0].language)+" is in this file":"This file has only one language"});
  return items;
}
function menuHTML(id,items,current){
  return `<div class="pmenu" id="${id}">`+items.map(it=>
    `<button data-val="${esc(it.value)}" ${it.disabled?"disabled":""} class="${String(it.value)===String(current)?"active":""}">${esc(it.label)}</button>`).join("")+"</div>";
}
let genSubPoll=null;
async function generateSubtitles(path,onReady){
  try{
    const r=await (await fetch("/api/subtitles/generate",{method:"POST",
      headers:{"Content-Type":"application/json","X-TF-Token":TF_TOKEN},
      body:JSON.stringify({path})})).json();
    if(!r.ok){toast(r.error||"Generate failed");return}
  }catch(e){toast("Generate failed");return}
  toast("Generating subtitles with local Whisper…");
  clearInterval(genSubPoll);
  genSubPoll=setInterval(async()=>{
    try{
      const st=await (await fetch(
        "/api/subtitles/generate/status?path="+
        encodeURIComponent(path))).json();
      if(st.state==="ready"){
        clearInterval(genSubPoll);
        toast("Generated subtitles ready");
        if(onReady)onReady();
      }else if(st.state==="error"){
        clearInterval(genSubPoll);
        toast("Subtitle generation failed: "+(st.stage||"error"));
      }else if(st.stage){
        toast(st.stage+" "+(st.progress||0)+"%");
      }
    }catch(e){}
  },3000);
}
function defaultSubtitle(info){
  const subs=(info.subtitles||[]).filter(x=>x.text);
  const eng=subs.find(x=>/\beng\b|english/i.test(x.label||"")&&!x.forced)
    ||subs.find(x=>!x.forced)||subs[0];
  if(eng)return eng.index;
  const side=(info.sidecar_subtitles||[])[0];
  if(side)return "side:"+side.path;
  if(info.generated_subtitles)return "generated";
  return -1;
}
function subMenuItems(info){
  const embedded=(info.subtitles||[]).filter(x=>x.text).map((x,i)=>(
      {value:x.index,label:(x.label||("Subtitle "+(i+1)))+(x.hi?" · SDH/HI":"")+(x.forced?" · forced":"")}));
  const sidecars=(info.sidecar_subtitles||[]).map(x=>(
      {value:"side:"+x.path,label:x.label+(x.hi?" · SDH/HI":"")+(x.forced?" · forced":"")}));
  const items=[{value:-1,label:"Subtitles off"}].concat(embedded,sidecars);
  if(info.generated_subtitles)
    items.push({value:"generated",label:"Generated · English (Whisper)"});
  if(!embedded.length&&!sidecars.length&&!info.generated_subtitles)
    items.push({value:"none",label:"No subtitles in this file",disabled:true});
  items.push({value:"generate",
    label:info.generated_subtitles?"Regenerate subtitles (Whisper)"
                                  :"Generate subtitles (Whisper)"});
  return items;
}
function buildPlayerMenus(){
  const info=P.info||{audio:[],subtitles:[]};
  const audioItems=audioItemsFor(info);
  $("audioMenuWrap").innerHTML=menuHTML("audioMenu",audioItems,P.audio);
  $("subMenuWrap").innerHTML=menuHTML("subMenu",subMenuItems(info),P.sub);
  $("speedMenuWrap").innerHTML=menuHTML("speedMenu",
    [0.5,0.75,1,1.25,1.5,2].map(r=>({value:r,label:r+"x"})),P.rate||1);
  document.querySelectorAll("#audioMenu button").forEach(b=>b.onclick=()=>{
    if(b.disabled)return;
    if(b.dataset.val==="copy"){
      // the same episode, from the file that has this language
      const o=info.other_copy;let t=playerNow();if(t>100&&P.duration&&o.duration>P.duration+60)t+=(o.duration-P.duration)*.42; // that copy has its opening song
      closeMenus();langKeep({language:o.languages[0]});
      playInWindow(o.path,$("playerTitle").textContent,Math.max(1,t),Object.assign({},playerEntry,{path:o.path}));toast("Now in "+langName(o.languages[0]));return}
    P.audio=+b.dataset.val;const x=(info.audio||[]).find(a=>a.index===P.audio);langKeep(x);closeMenus();buildPlayerMenus();
    toast(x&&langName(x.language)?"Now in "+langName(x.language):"Audio track changed");loadStream(playerNow())});
  document.querySelectorAll("#subMenu button").forEach(b=>b.onclick=()=>{
    if(b.dataset.val==="none")return;
    closeMenus();
    if(b.dataset.val==="generate"){
      generateSubtitles(playerPath,()=>{
        if(P.info)P.info.generated_subtitles=true;
        P.sub="generated";buildPlayerMenus();applySubtitleTrack()});
      return;
    }
    P.sub=(b.dataset.val.startsWith("side:")||b.dataset.val==="generated")
      ?b.dataset.val:+b.dataset.val;
    closeMenus();buildPlayerMenus();applySubtitleTrack();
    toast(P.sub===-1||P.sub==="-1"?"Subtitles off":"Subtitles on")});
  document.querySelectorAll("#speedMenu button").forEach(b=>b.onclick=()=>{
    P.rate=+b.dataset.val;$("playerVideo").playbackRate=P.rate;
    closeMenus();buildPlayerMenus();toast("Speed "+P.rate+"x")});
  $("playerSubBtn").classList.toggle("on",P.sub!==-1&&P.sub!=="-1");
  $("playerAudioBtn").style.display=audioItems.length>1?"":"none";
  $("playerSubBtn").style.display="";
  const subSize=localStorage.getItem("tf-sub-size")||"medium";
  $("settingsMenuWrap").innerHTML=menuHTML("settingsMenu",[
    {value:"autoplay",label:(P.autoplay?"✓ ":"")+"Autoplay next episode"},
    {value:"subsize:small",label:(subSize==="small"?"✓ ":"")+"Subtitle size · Small"},
    {value:"subsize:medium",label:(subSize==="medium"?"✓ ":"")+"Subtitle size · Medium"},
    {value:"subsize:large",label:(subSize==="large"?"✓ ":"")+"Subtitle size · Large"},
    {value:"fullsettings",label:"Open full Settings…"}],P.autoplay?"autoplay":"");
  document.querySelectorAll("#settingsMenu button").forEach(b=>b.onclick=async()=>{
    const v=b.dataset.val;closeMenus();
    if(v==="autoplay"){P.autoplay=!P.autoplay;
      await post("/api/config",{player:{autoplay_next:P.autoplay}});
      toast("Autoplay next episode "+(P.autoplay?"on":"off"));buildPlayerMenus()}
    else if(v.indexOf("subsize:")===0){const s=v.split(":")[1];
      localStorage.setItem("tf-sub-size",s);document.body.dataset.subsize=s;
      toast("Subtitle size: "+s);buildPlayerMenus()}
    else if(v==="fullsettings"){closePlayer();go("settings")}
  });
}
function closeMenus(){document.querySelectorAll(".pmenu.open").forEach(m=>m.classList.remove("open"))}
document.addEventListener("pointerdown",e=>{
  const m=$("tvVolMenu");if(m&&m.classList.contains("open")&&!e.target.closest("#tvVolMenu,#tvMute2"))m.classList.remove("open")});
function toggleMenu(id){
  const m=$(id),was=m.classList.contains("open");closeMenus();
  if(!was)m.classList.add("open");showPlayerUI();
}

function clearSubtitleTracks(v,outId){
  // Removing a <track> element does NOT stop its TextTrack in
  // WebView2/Chromium: the old track keeps mode="showing" and its
  // cues render over the next video (Dragon Ball lyrics showed up
  // over The Animatrix). Disable every track first.
  try{for(let i=0;i<v.textTracks.length;i++)v.textTracks[i].mode="disabled"}catch(e){}
  v.querySelectorAll("track").forEach(t=>t.remove());
  const out=outId?$(outId):null;if(out)out.innerHTML="";
  if(outId&&subCueStore[outId])subCueStore[outId]=[];
}
const subCueStore={playerSubs:[],tvSubs:[]};
function parseVTT(text){
  const cues=[];const blocks=String(text||"").replace(/\r/g,"").split(/\n\n+/);
  const ts=t=>{const m=t.trim().match(/(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)/);
    return m?(+(m[1]||0))*3600+(+m[2])*60+(+m[3]):0};
  for(const b of blocks){
    const lines=b.split("\n").filter(l=>l.trim());
    const ti=lines.findIndex(l=>l.includes("-->"));
    if(ti<0)continue;
    const parts=lines[ti].split("-->");
    const raw=lines.slice(ti+1).join("\n");
    let txt=raw.replace(/<[^>]+>/g,"").replace(/\{\\[^}]*\}/g,"").replace(/\\h/g," ");
    if(txt.includes("&")){const d=document.createElement("textarea");d.innerHTML=txt;txt=d.value}
    txt=txt.replace(/[\u200e\u200f\u202a-\u202e]/g,"").trim();
    if(txt)cues.push({start:ts(parts[0]),end:ts(parts[1]),text:txt,it:/^\s*(<b>\s*)?<i>/.test(raw)});
  }
  return cues;
}
async function loadSubtitleCues(src,outId){
  subCueStore[outId]=[];
  try{
    const r=await fetch(src);if(!r.ok)return;
    subCueStore[outId]=parseVTT(await r.text());
  }catch(e){}
}
function renderSubtitles(outId,now){
  const out=$(outId);if(!out)return;
  const lines=[],seen=new Set();
  for(const c of (subCueStore[outId]||[])){
    if(now>=c.start&&now<c.end)
      c.text.split(/\n+/).forEach(l=>{l=l.trim();
        if(l&&!seen.has(l)){seen.add(l);lines.push([l,c.it])}});
  }
  const html=lines.slice(-3).map(([l,it])=>`<span${it?' class="it"':""}>${esc(l)}</span>`).join("");
  if(out._subs!==html||!out.innerHTML!==!html){out._subs=html;out.innerHTML=html}
}
// Ten looks a second, so words appear when they are said.
setInterval(()=>{
  if(document.hidden)return;
  if(subCueStore.playerSubs.length&&$("playerOverlay").classList.contains("open"))renderSubtitles("playerSubs",playerNow());
  if(subCueStore.tvSubs.length&&view==="tv"&&$("tvVideo"))renderSubtitles("tvSubs",tvNow());
},100);
function applySubtitleTrack(){
  const v=$("playerVideo");
  clearSubtitleTracks(v,"playerSubs");
  if(P.sub===-1||P.sub==="-1"||!playerPath)return;
  loadSubtitleCues("/subtitles?path="+encodeURIComponent(playerPath)+
    (P.sub==="generated"?"&generated=1"
      :String(P.sub).startsWith("side:")
      ?"&sidecar="+encodeURIComponent(String(P.sub).slice(5))
      :"&index="+P.sub),"playerSubs");
}
function updateVolumeUI(){
  const v=$("playerVideo");
  $("playerVol").value=v.muted?0:v.volume;
  setIcon("playerMute",(v.muted||v.volume===0)?"mute":"vol");fillVol("playerVol");
}
function updatePlayerUI(){
  const v=$("playerVideo"),t=playerNow(),d=P.duration||(playerRemote&&isFinite(v.duration)?v.duration:0);
  renderSubtitles("playerSubs",t);
  setIcon("playerPlay",v.paused?"play":"pause");
  $("playerTime").textContent=fmtClock(t)+" / "+fmtClock(d);
  const pct=d?Math.min(100,t/d*100):0;
  $("seekPlayed").style.width=pct+"%";
  $("seekKnob").style.left=pct+"%";
  let bufEnd=P.base;
  try{if(v.buffered.length)bufEnd=P.base+v.buffered.end(v.buffered.length-1)}catch(e){}
  $("seekBuffered").style.width=(d?Math.min(100,bufEnd/d*100):0)+"%";
  $("playerNextBtn").style.display=P.next?"":"none";
  $("playerRestartBtn").style.display=P.resumedFrom>20?"":"none";
  updateVolumeUI();
}
function playNextEpisode(){
  if(!P.next)return;
  const n=P.next;hideUpNext();
  playInWindow(n.path,n.title,0,n.entry);
}
function hideUpNext(){
  $("upNext").classList.remove("show");
  if(P.upNextTimer){clearInterval(P.upNextTimer);P.upNextTimer=null}
}
function showUpNext(countdown){
  if(!P.next)return;
  $("upNextTitle").textContent=P.next.title;
  $("upNextSub").textContent=P.next.subtitle;
  $("upNext").classList.add("show");showPlayerUI();
  if(P.upNextTimer)clearInterval(P.upNextTimer);
  let left=countdown;
  $("upNextCount").textContent=P.autoplay?("Playing in "+left+"s"):"";
  if(P.autoplay&&countdown>0){
    P.upNextTimer=setInterval(()=>{
      left--;$("upNextCount").textContent="Playing in "+left+"s";
      if(left<=0)playNextEpisode();
    },1000);
  }
}
async function playInWindow(path,title,t,entry){
  stopDetailPreview();stopPreview();
  savePlayerProgress(true);
  playerPath=path;playerRemote=null;P.retried=0;P.soft=false;P.audio=-1;P.sub=-1;
  clearSubtitleTracks($("playerVideo"),"playerSubs");
  P.info=null;P.duration=0;P.resumedFrom=0;hideUpNext();closeMenus();
  playerEntry=entry||{id:(detailItem&&detailItem.path===path)?detailItem.id:"",
    kind:detailItem?detailItem.kind:"movie",title:title||"Now playing",
    subtitle:detailItem?[detailItem.year,detailItem.studio||detailItem.network].filter(Boolean).join(" · "):"",
    badge:detailItem?(detailItem.network||detailItem.studio||""):"",path:path};
  recordContinue(playerEntry);
  $("playerTitle").textContent=title||"Now playing";
  $("playerSub").textContent=playerEntry.subtitle||"";
  $("playerOverlay").classList.add("open");
  showPlayerUI();
  let start=t||0;
  try{
    const info=await (await fetch("/api/media-info?path="+encodeURIComponent(path)+langAsk())).json();
    if(playerPath!==path)return;
    P.info=info;P.duration=info.duration||0;
    P.autoplay=info.autoplay_next!==false;
    const defAudio=(info.audio||[]).find(a=>a.index===info.picked)||(info.audio||[]).find(a=>a.default)||(info.audio||[])[0];
    if(defAudio)P.audio=defAudio.index;
    P.sub=defaultSubtitle(info);
    if(!start&&info.resume_t>20&&(!P.duration||info.resume_t<P.duration-30)){
      start=info.resume_t;P.resumedFrom=start;
      toast("Resumed at "+fmtClock(start));
    }
  }catch(e){}
  P.next=findNextEpisode(path);
  buildPlayerMenus();
  loadStream(start);
}
function closePlayer(){
  savePlayerProgress(true);hideUpNext();closeMenus();playerRemote=null;
  const v=$("playerVideo");clearSubtitleTracks(v,"playerSubs");stopVideo(v);
  leaveFull();
  $("playerOverlay").classList.remove("open","hide-ui");
  playerPath=null;
  if(view==="detail"&&detailItem)
    startDetailPreview(detailItem,detailItem.kind==="show"?(detailItem.episodes[0]||{}).path:detailItem.path);
}
drawIcons($("playerOverlay"));
$("playerClose").onclick=closePlayer;
$("playerPlay").onclick=()=>{const v=$("playerVideo");
  if(v.paused){v.play();flashPlayer("","play")}else{v.pause();flashPlayer("","pause");savePlayerProgress(true)}
  showPlayerUI();updatePlayerUI()};
$("playerBack10").onclick=()=>seekTo(playerNow()-10);
$("playerFwd10").onclick=()=>seekTo(playerNow()+10);
$("playerFwd30").onclick=()=>seekTo(playerNow()+30);
$("playerSkipIntro").onclick=()=>{seekTo(playerNow()+85);toast("Skipped intro (+85s)")};
$("playerNextBtn").onclick=playNextEpisode;
$("playerRestartBtn").onclick=()=>{P.resumedFrom=0;seekTo(0);toast("Restarted from the beginning")};
$("playerMute").onclick=()=>{const v=$("playerVideo");v.muted=!v.muted;updateVolumeUI();showPlayerUI()};
$("playerVol").addEventListener("input",e=>{
  const v=$("playerVideo");v.volume=+e.target.value;v.muted=v.volume===0;updateVolumeUI()});
$("playerFull").onclick=async()=>{
  if(document.fullscreenElement){leaveFull();showPlayerUI();return}
  const on=!winFull;
  try{const j=await post("/api/window/fullscreen",{on:on});
    if(j.ok){winFull=on;
      if(on&&!$("playerOverlay").classList.contains("open"))leaveFull();   // closed meanwhile
      showPlayerUI();return}}catch(e){}
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else $("playerOverlay").requestFullscreen().catch(()=>toast("Fullscreen unavailable"))};
$("playerSettingsBtn").onclick=e=>{e.stopPropagation();toggleMenu("settingsMenu")};
$("playerPopout").onclick=async()=>{
  if(!playerPath)return;
  const t=playerNow();savePlayerProgress(true);
  const j=await post("/api/popout",{path:playerPath,t:t,audio:P.audio});
  if(j.ok){toast("Popped out — the video is playing in its own window");closePlayer()}
  else toast("Pop-out could not open that video")};
$("playerAudioBtn").onclick=e=>{e.stopPropagation();toggleMenu("audioMenu")};
$("playerSubBtn").onclick=e=>{e.stopPropagation();toggleMenu("subMenu")};
$("playerSpeedBtn").onclick=e=>{e.stopPropagation();toggleMenu("speedMenu")};
$("upNextPlay").onclick=playNextEpisode;
$("upNextCancel").onclick=hideUpNext;
$("playerExternal").onclick=async()=>{
  if(!playerPath)return;
  const j=await post("/api/play",{path:playerPath});
  toast(j.ok?"Playing in your external player":"Could not play that file");
  if(j.ok)closePlayer();
};
$("playerOverlay").addEventListener("mousemove",showPlayerUI);
$("playerOverlay").addEventListener("click",e=>{
  if(e.target.id==="playerVideo"){$("playerPlay").onclick()}
  else if(!e.target.closest(".pmenu")&&!e.target.closest("button"))closeMenus();
});
$("playerVideo").addEventListener("dblclick",()=>$("playerFull").onclick());
(function bindSeek(){
  const bar=$("seekBar"),tip=$("seekTip");
  function posToTime(e){
    const r=bar.getBoundingClientRect();
    const frac=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
    return {frac:frac,t:frac*(P.duration||0)};
  }
  bar.addEventListener("mousemove",e=>{
    const p=posToTime(e);
    tip.style.left=(p.frac*100)+"%";tip.textContent=fmtClock(p.t);
    tip.classList.add("show");
    if(P.scrubbing){
      $("seekPlayed").style.width=(p.frac*100)+"%";
      $("seekKnob").style.left=(p.frac*100)+"%";
      $("playerTime").textContent=fmtClock(p.t)+" / "+fmtClock(P.duration);
    }
  });
  bar.addEventListener("mouseleave",()=>tip.classList.remove("show"));
  bar.addEventListener("mousedown",e=>{P.scrubbing=true;showPlayerUI();
    const p=posToTime(e);bar.dataset.t=p.t});
  window.addEventListener("mousemove",e=>{
    if(P.scrubbing)bar.dataset.t=posToTime(e).t});
  window.addEventListener("mouseup",()=>{
    if(P.scrubbing){P.scrubbing=false;seekTo(+bar.dataset.t||0)}});
})();
["timeupdate","progress","play","pause","volumechange","loadedmetadata"].forEach(ev=>
  $("playerVideo").addEventListener(ev,()=>{
    updatePlayerUI();
    if(ev==="timeupdate"){savePlayerProgress(false);
      if(P.next&&P.duration&&P.duration-playerNow()<=15&&playerNow()>30&&
         !$("upNext").classList.contains("show"))showUpNext(15);}
  }));
["waiting","stalled","seeking"].forEach(ev=>
  $("playerVideo").addEventListener(ev,()=>$("playerSpinner").classList.add("show")));
["playing","canplay","seeked"].forEach(ev=>
  $("playerVideo").addEventListener(ev,()=>$("playerSpinner").classList.remove("show")));
$("playerVideo").addEventListener("ended",()=>{
  savePlayerProgress(true);
  if(P.next)showUpNext(P.autoplay?8:0);
  else{toast("Finished");updatePlayerUI()}
});
$("playerVideo").addEventListener("error",()=>{
  if(!$("playerOverlay").classList.contains("open")||!playerPath)return;
  if(playerRemote){toast("That stream could not be played \u2014 try another file from the list");return}
  if(notDirect($("playerVideo"))){loadStream(playerNow());return}
  if(P.retried===0){P.retried=1;P.soft=true;loadStream(playerNow());return}
  if(P.retried===1){P.retried=2;
    const v=$("playerVideo");P.base=playerNow();
    v.src=streamURL(playerPath,P.base,true);applySubtitleTrack();v.play().catch(()=>{});return}
  toast("This file's codec won't play in the window — use Open in external player");
});
document.addEventListener("keydown",e=>{
  if(!$("playerOverlay").classList.contains("open"))return;
  if(e.key===" "||e.key.toLowerCase()==="k"){e.preventDefault();$("playerPlay").onclick()}
  else if(e.key==="ArrowRight")seekTo(playerNow()+10);
  else if(e.key==="ArrowLeft")seekTo(playerNow()-10);
  else if(e.key.toLowerCase()==="f")$("playerFull").onclick();
  else if(e.key.toLowerCase()==="m")$("playerMute").onclick();
  else if(e.key.toLowerCase()==="n"&&P.next)playNextEpisode();
  showPlayerUI();
});
function toggleWatchlist(id){
  const i=watchlist.indexOf(id);
  if(i>=0){watchlist.splice(i,1);toast("Removed from watchlist")}
  else{watchlist.push(id);toast("Added to watchlist")}
  localStorage.setItem("tf-watchlist",JSON.stringify(watchlist));
  post("/api/watchlist",{watchlist:watchlist}).catch(()=>{});
  renderNav();
}
async function loadMetaInfo(item){
  const box=$("metaInfo");if(!box)return;
  let d=null;
  try{d=await (await fetch("/api/meta?id="+encodeURIComponent(item.id))).json()}catch(e){}
  if(!d||!d.ok){box.remove();return}
  const facts=[];
  if(d.rating)facts.push(`<span class="mfact">★ ${esc(String(d.rating))} <em>${esc(d.rating_src||"")}</em></span>`);
  if(d.runtime)facts.push(`<span class="mfact">${esc(String(d.runtime))}</span>`);
  if(d.director)facts.push(`<span class="mfact">Director · ${esc(d.director)}</span>`);
  if(d.cast&&d.cast.length)facts.push(`<span class="mfact">Cast · ${esc(d.cast.slice(0,6).join(", "))}</span>`);
  box.innerHTML=`<h2>About this ${item.kind==="show"?"show":"movie"}</h2>`+
    (d.synopsis?`<p class="about">${esc(d.synopsis)}</p>`:"")+
    (facts.length?`<div class="mfacts">${facts.join("")}</div>`:"")+
    (d.provider?`<p class="msrc">Details from ${esc(d.provider)} · downloaded once and cached on this PC</p>`:"");
  box.style.display="";
}
// ---- pictures, as big as the screen: box art, back cover, label, screenshots
function picsOf(item){
  const shots=[...document.querySelectorAll("#gameInfo .shot img")].filter(i=>i.isConnected).map(i=>[i.src,i.alt||"Screenshot",1]);
  const L=[];
  if(item.kind!=="game")L.push(["/cover/"+item.id,"Cover"]);
  else if(CABINETS.has(item.system)){if(item.sign)L.push(["/arcade/sign/"+item.id,"Cabinet sign"]);if(item.scr)L.push(["/arcade/screen/"+item.id,"On the screen",1])}
  else{
    const disc=!!discCase(item);
    L.push([(disc?"/jewel/front/":"/n64front/")+item.id,"Front of the box"]);
    if(disc)L.push(["/jewel/back/"+item.id,"Back of the box"]);
    if(item.label){const ds=jewelDiscs(item),w=CART_PAKS[item.system]||CASE_CARTS[item.system]||item.system==="Nintendo 64"?"Cartridge label":"Disc";
      for(const d of ds)L.push(["/labelart/"+d.id,ds.length>1?"Disc "+d.n:w])}
  }
  // the box can be among the screenshots too: once is enough
  return L.concat(shots.filter(s=>!L.length||CABINETS.has(item.system)||!/\b(box|cover|front)\b/i.test(s[1])));
}
function bigPics(item,from){
  if($("bigPic"))return;
  const back=document.activeElement,el=document.createElement("div"),abs=u=>new URL(u,location.href).href;
  let L=picsOf(item),i=Math.max(0,L.findIndex(p=>abs(p[0])===(from?abs(from):"")));
  if(!L.length)return;
  el.id="bigPic";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-label","Pictures of "+item.title);
  el.innerHTML=`<div class="bp-stage"><img alt=""></div><button class="bp-x" aria-label="Close">\u2715</button><button class="bp-a l" aria-label="Previous picture">\u2039</button><button class="bp-a r" aria-label="Next picture">\u203a</button><div class="bp-foot"><p aria-live="polite"></p><div class="bp-row"></div></div>`;
  document.body.appendChild(el);
  const img=el.querySelector(".bp-stage img"),stage=el.querySelector(".bp-stage"),row=el.querySelector(".bp-row");
  let near=false,turn=0;
  const fit=()=>{if(!img.naturalWidth)return;const k=Math.min(stage.clientWidth/img.naturalWidth,stage.clientHeight/img.naturalHeight);img.style.width=Math.round(img.naturalWidth*k)+"px";img.style.height=Math.round(img.naturalHeight*k)+"px"};
  const far=()=>{near=false;el.classList.remove("near");img.style.transform=""};
  const aim=e=>{if(!near)return;const r=stage.getBoundingClientRect(),z=2.4,w=img.offsetWidth*z,h=img.offsetHeight*z,fx=(e.clientX-r.left)/r.width-.5,fy=(e.clientY-r.top)/r.height-.5;
    img.style.transform=`translate(${-fx*Math.max(0,w-r.width*.92)}px,${-fy*Math.max(0,h-r.height*.92)}px) scale(${z})`};
  const draw=()=>{
    const me=++turn,p=L[i];far();
    const n=new Image();n.onload=()=>{if(me!==turn)return;img.src=n.src;img.alt=p[1];img.classList.toggle("dots",!!p[2]&&n.naturalWidth<=420);requestAnimationFrame(fit);img.onload=fit;fit()};
    n.onerror=()=>{if(me===turn)drop(p)};n.src=p[0];
    el.querySelector(".bp-foot p").innerHTML=`<b>${esc(p[1])}</b>${L.length>1?` <span>${i+1} of ${L.length}</span>`:""}`;
    el.classList.toggle("one",L.length<2);
    row.innerHTML=L.length>1?L.map((q,k)=>`<button data-k="${k}" class="${k===i?"on":""}" aria-label="${esc(q[1])}"><img src="${esc(q[0])}" alt=""></button>`).join(""):"";
    row.querySelectorAll("button").forEach(b=>{b.onclick=()=>{i=+b.dataset.k;draw()};b.querySelector("img").onerror=()=>drop(L[+b.dataset.k])});
    const on=row.querySelector(".on");if(on)on.scrollIntoView({block:"nearest",inline:"center"});
  };
  // a picture that isn't there is quietly left out
  const drop=p=>{const k=L.indexOf(p);if(k<0||!el.isConnected)return;L=L.filter(q=>q!==p);if(!L.length)return shut();if(k<i||i>=L.length)i=Math.max(0,i-1);draw()};
  const step=d=>{if(L.length>1){i=(i+d+L.length)%L.length;draw()}};
  const shut=()=>{document.removeEventListener("keydown",keys,true);removeEventListener("resize",fit);el.classList.add("bye");setTimeout(()=>el.remove(),180);if(back&&back.isConnected&&back!==document.body)back.focus({preventScroll:true})};
  const keys=e=>{
    if(el.classList.contains("bye"))return;
    const k={ArrowLeft:-1,ArrowRight:1}[e.key];
    if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();near?far():shut();return}
    if(k){e.preventDefault();step(k)}
    if(e.key==="Tab"){const f=[...el.querySelectorAll("button")].filter(b=>b.offsetWidth),n=f.indexOf(document.activeElement);e.preventDefault();f[(n+(e.shiftKey?-1:1)+f.length)%f.length].focus()}
    e.stopPropagation()};
  document.addEventListener("keydown",keys,true);addEventListener("resize",fit);
  stage.onmousemove=aim;
  stage.onclick=e=>{if(e.target!==img){shut();return}near=!near;el.classList.toggle("near",near);near?aim(e):far()};
  let x0=null;stage.addEventListener("touchstart",e=>{x0=e.touches.length===1&&!near?e.touches[0].clientX:null},{passive:true});
  stage.addEventListener("touchend",e=>{if(x0===null)return;const d=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(d)>50){step(d<0?1:-1);e.preventDefault()}});
  el.querySelector(".l").onclick=()=>step(-1);el.querySelector(".r").onclick=()=>step(1);el.querySelector(".bp-x").onclick=shut;
  draw();el.querySelector(".bp-x").focus({preventScroll:true});
}
async function loadGameInfo(item){
  const host=$("gameInfo");if(!host)return;
  let d=null;
  try{d=await (await fetch("/api/game-info?id="+encodeURIComponent(item.id))).json()}catch(e){}
  if(view!=="detail"||detailItem!==item||!host.isConnected)return;
  if(!d||!d.ok){host.innerHTML=`<h2>About this game</h2><p class="about">${esc(item.title)} for ${esc(item.system||"")}.</p>`;return}
  const facts=(d.facts||[]).map(f=>`<div class="fact"><span>${esc(f.label)}</span><b>${esc(f.value)}</b></div>`).join("");
  const shots=(d.images||[]).map(im=>`<button class="shot" aria-label="See it big: ${esc(im.label)}"><img loading="lazy" src="${im.url}" alt="${esc(im.label)}" onerror="this.parentElement.remove()"><span>${esc(im.label)}</span></button>`).join("");
  host.innerHTML=`<h2>About this game</h2>
    <p class="about">${esc(d.about||"")}${d.wiki_url?` <a href="${esc(d.wiki_url)}" target="_blank" rel="noreferrer">More on Wikipedia</a>`:""}</p>
    ${facts?`<div class="factgrid">${facts}</div>`:""}
    ${shots?`<div class="shotrow">${shots}</div>`:""}`;
  host.querySelectorAll(".shot").forEach(b=>b.onclick=()=>bigPics(item,b.querySelector("img").src));
  if(d.year){
    const meta=document.querySelector(".detail-meta");
    if(meta&&!meta.textContent.includes(String(d.year)))
      meta.textContent=[d.year,item.system,"game"].filter(Boolean).join(" · ");
  }
}

function openDetail(id){
  const item=findItem(id);if(!item)return;
  // a season, a cover or the watchlist: same page, so stay where you are
  const stay=view==="detail"&&detailItem&&detailItem.id===id?window.scrollY:0;
  leaveFull();
  if(view!=="detail"){detailFrom=placeNow?placeNow.state:null;leavePlace(id)}
  detailItem=item;
  const seasons=item.kind==="show"?[...new Map(item.episodes.map(e=>[e.season,e.season_label||("Season "+e.season)])).entries()].sort((a,b)=>a[0]-b[0]):[];
  if(detailSeason===null||!seasons.some(x=>x[0]===detailSeason))detailSeason=seasons.length?seasons[0][0]:null;
  const playPath=item.kind==="show"?(item.episodes[0]||{}).path:item.path;
  const inList=watchlist.includes(item.id);
  let eps="";
  if(item.kind==="show"){
    eps=`<div class="seasonpills">${seasons.map(([s,label])=>{
      const n=item.episodes.filter(e=>e.season===s).length;
      return `<button data-season="${s}" class="${s===detailSeason?"active":""}">${esc(label)} · ${n}</button>`}).join("")}</div>`+
      item.episodes.filter(e=>e.season===detailSeason).slice(0,400).map(e=>
      `<div class="ep"><span class="n">${e.episode!=null?("E"+String(e.episode).padStart(2,"0")):"•"}</span>
       <span class="t">${esc(e.title)}</span>
       <button data-epplay="${esc(e.path)}" data-eptitle="${esc(item.title+" · "+e.title)}">${IC("play")}Play</button>
       <button data-epexternal="${esc(e.path)}" title="External player" aria-label="External player">${IC("external")}</button></div>`).join("");
  }
  go("detail");
  $("view-detail").innerHTML=`
   <div class="detail-hero${item.kind==="game"?" open":""}">${item.kind==="game"?"":`<img class="bg" src="/poster/${item.id}" alt="" onerror="this.remove()">
    <div class="shade"></div>`}<div class="detail-inner">
     <button class="backbtn" id="detailBack">${IC("back")}Back</button>
     <div class="detail-flex"><div class="detail-poster">${posterHTML(item,false)}</div>
      <div><h1>${esc(item.title)}</h1>
       <div class="detail-meta">${[item.year,item.meta,item.kind==="game"?item.kind:""].filter(Boolean).join(" · ")}</div>
       <div class="detail-badges">
         ${item.collection?`<button class="chip" data-dcollection="${esc(item.collection)}">${esc(item.collection)}</button>`:""}
         ${(item.genres||[]).map(g=>`<button class="chip" data-dgenre="${esc(g)}">${esc(g)}</button>`).join("")}
         ${item.studio&&item.kind!=="game"?`<button class="chip" data-dstudio="${esc(item.studio)}">Studio · <span class="${brandCls(item.studio)}">${esc(item.studio)}</span></button>`:""}
         ${item.network&&item.network!==item.studio&&item.kind!=="game"?`<button class="chip" data-dnetwork="${esc(item.network)}">Network · <span class="${brandCls(item.network)}">${esc(item.network)}</span></button>`:""}
         ${item.kind==="game"?`<button class="chip" data-dsystem="${esc(item.system||"")}">${esc(item.system||"")}</button>
           <span class="chip">${item.emulator?"Emulator · "+esc(item.emulator):"No emulator found for this system"}</span>`:""}
       </div>
       <div class="detail-acts">${item.kind==="game"&&item.is_dir?"":`<button class="pillbtn" id="detailPlay">${IC("play")}${item.kind==="show"?"Play S1 E1":item.kind==="game"?"Play":"Play"}</button>`}
        <button class="circlebtn" id="detailWatch" title="${inList?"On your watchlist":"Add to watchlist"}" aria-label="Watchlist">${IC(inList?"check":"plus")}</button>
        <button class="circlebtn" id="detailFolder" title="Open folder" aria-label="Open folder">${IC("folder")}</button>
        ${item.kind==="game"&&item.emulator?`<button class="pillbtn" id="detailEmu">Settings</button>`:""}${item.kind==="game"?`<button class="pillbtn" id="detailArt">Find art</button>`:""}
        ${item.kind==="game"?"":`<button class="circlebtn" id="detailExternal" title="External player" aria-label="External player">${IC("external")}</button>`}
       </div>${item.kind==="game"&&item.disc_items&&item.disc_items.length>1?`<div class="disc-row"><span>${item.discs} discs — launch:</span>${item.disc_items.map(d=>`<button class="pillbtn" data-discn="${d.n}">Disc ${d.n}</button>`).join("")}</div>`:""}</div></div></div></div>
   ${item.kind==="game"?`<div id="artPick"></div>`+copiesHTML(item):""}
   ${item.kind==="game"&&discCase(item)?jewelViewHTML(item):""}
   ${item.kind==="game"?`<div class="gameinfo" id="gameInfo"><h2>About this game</h2><div class="loading">Loading game info…</div></div>`:`<div class="gameinfo" id="metaInfo" style="display:none"></div><div class="detail-path">${esc(item.path)}</div>`}${eps}`;
  if(stay)window.scrollTo({top:stay,behavior:"instant"});
  bindJewel(item);if(item.kind==="game")gameTop(item);else gameTopOff();
  startDetailPreview(item,playPath);
  if(item.kind==="game")loadGameInfo(item);
  else loadMetaInfo(item);
  $("detailBack").onclick=()=>leaveDetail(item);
  const libView=item.kind==="movie"?"movies":"shows";
  document.querySelectorAll("[data-dcollection]").forEach(b=>b.onclick=()=>setFilter("collection",b.dataset.dcollection,"movies"));
  document.querySelectorAll("[data-dgenre]").forEach(b=>b.onclick=()=>setFilter("genre",b.dataset.dgenre,libView));
  document.querySelectorAll("[data-dstudio]").forEach(b=>b.onclick=()=>setFilter("studio",b.dataset.dstudio,libView));
  document.querySelectorAll("[data-dnetwork]").forEach(b=>b.onclick=()=>setFilter("network",b.dataset.dnetwork,libView));
  document.querySelectorAll("[data-dsystem]").forEach(b=>b.onclick=()=>setFilter("system",b.dataset.dsystem,"games"));
  if($("detailArt"))$("detailArt").onclick=()=>openArtPicker(item);
  const box=document.querySelector("#view-detail .detail-poster");
  if(box){box.tabIndex=0;box.setAttribute("role","button");box.setAttribute("aria-label","See the box art big");box.onclick=()=>bigPics(item);
    box.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();bigPics(item)}}}
  const dp=$("detailPlay");
  if(dp&&item.kind==="game")dp.onclick=()=>playGame(item);
  else if(dp)dp.onclick=()=>watch(item,()=>playInWindow(playPath,item.title,0,
    {id:item.id,kind:item.kind,title:item.title,
     subtitle:item.kind==="show"?"Series · S1 E1":[item.year,item.collection].filter(Boolean).join(" · "),
     badge:item.network||item.studio||"",path:playPath}));
  if($("detailEmu"))$("detailEmu").onclick=()=>esGame(item,true);
  document.querySelectorAll("[data-copy]").forEach(b=>b.onclick=()=>openDetail(b.dataset.copy));
  document.querySelectorAll("[data-discn]").forEach(b=>b.onclick=async()=>{
    const di=(item.disc_items||[]).find(d=>d.n===+b.dataset.discn);
    if(!di)return;
    playGame(item,di.path,item.title+" — Disc "+di.n);
  });
  $("detailWatch").onclick=()=>{toggleWatchlist(item.id);openDetail(item.id)};
  $("detailFolder").onclick=async()=>{
    const j=await post("/api/open-folder",{path:item.folder});
    toast(j.ok?"Folder opened":"Could not open folder")};
  const de=$("detailExternal");
  if(de)de.onclick=async()=>{
    const j=await post("/api/play",{path:playPath});
    toast(j.ok?"Playing in your external player":"Could not play that file")};
  document.querySelectorAll("[data-season]").forEach(b=>b.onclick=()=>{
    detailSeason=+b.dataset.season;openDetail(item.id)});
  document.querySelectorAll("[data-epplay]").forEach(b=>b.onclick=()=>
    watch(item,()=>playInWindow(b.dataset.epplay,item.title,0,
      {id:item.id,kind:"show",title:item.title,subtitle:"Series · "+b.dataset.eptitle.split("·").slice(1).join("·").trim(),
       badge:item.network||item.studio||"",path:b.dataset.epplay})));
  document.querySelectorAll("[data-epexternal]").forEach(b=>b.onclick=async()=>{
    const j=await post("/api/play",{path:b.dataset.epexternal});
    toast(j.ok?"Playing in your external player":"Could not play that file")});
}
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){
    // first Esc leaves full screen, the next one closes the video
    if(winFull){leaveFull();showPlayerUI()}
    else if($("playerOverlay").classList.contains("open"))closePlayer();
    else if(view==="detail"&&detailItem)leaveDetail(detailItem);
  }
});

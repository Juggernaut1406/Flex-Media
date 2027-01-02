// ---------------------------------------------------------- TV mode
let tvGuide=null,tvIdx=0,tvLastIdx=null,pendingChannel=null,tvProgram=null,
    tvNext=null,tvStartedOver=false,tvRetried=false,tvTimers=[];
let tvDirect=false,tvBase=0,tvAudio=-1,tvSub=-1,tvRate=1,tvInfo=null,tvBarTimer=null;
function tvNow(){const v=$("tvVideo");return tvBase+(v&&isFinite(v.currentTime)?v.currentTime:0)}
function tvStreamURL(path,t,transcode){
  let u="/stream?path="+encodeURIComponent(path)+"&t="+(t||0);
  if(transcode)u+="&transcode=1";
  u+=tvAudio>=0?"&audio="+tvAudio:langAsk();
  return u;
}
function showTVBar(){
  const bar=$("tvPlayerBar");if(!bar)return;
  bar.classList.add("show");
  clearTimeout(tvBarTimer);
  tvBarTimer=setTimeout(()=>{if(!document.querySelector(".pmenu.open"))bar.classList.remove("show")},3200);
}
// starts what is on at t seconds; then: what to do once it has its file
function tvLoad(t,then){const v=$("tvVideo"),path=tvProgram.path;
  startVideo(v,{path,t,audio:tvAudio,url:()=>tvStreamURL(path,t,false),set:(b,d)=>{tvBase=b;tvDirect=d}},then||(()=>{v.playbackRate=tvRate;applyTVSubtitles();v.play().catch(()=>{})}))}
function tvSeekTo(t){
  if(!tvProgram||tvProgram.kind==="break")return;
  const d=tvProgram.duration||0;
  t=Math.max(0,d?Math.min(t,d-1):t);
  tvStartedOver=true;
  const v=$("tvVideo"),rel=t-tvBase;
  let buffered=false;
  try{for(let i=0;i<v.buffered.length;i++){
    if(rel>=v.buffered.start(i)-0.5&&rel<=v.buffered.end(i)-1){buffered=true;break}}}catch(e){}
  if(tvDirect&&v._direct===tvProgram.path)v.currentTime=t;
  else if(buffered&&rel>=0)v.currentTime=rel;
  else tvLoad(t);
  updateTVBar();showTVBar();
}
function applyTVSubtitles(){
  const v=$("tvVideo");if(!v)return;
  clearSubtitleTracks(v,"tvSubs");
  if(tvSub===-1||tvSub==="-1"||!tvProgram)return;
  loadSubtitleCues("/subtitles?path="+encodeURIComponent(tvProgram.path)+
    (tvSub==="generated"?"&generated=1"
      :String(tvSub).startsWith("side:")
      ?"&sidecar="+encodeURIComponent(String(tvSub).slice(5))
      :"&index="+tvSub),"tvSubs");
}
async function loadTVInfo(){
  tvInfo=null;
  if(!tvProgram)return;
  const on=tvProgram.path;let got=null;
  try{got=await (await fetch("/api/media-info?path="+
    encodeURIComponent(on)+langAsk())).json()}catch(e){}
  // changed the channel while waiting: that answer is for the old show
  if(!tvProgram||tvProgram.path!==on)return;
  tvInfo=got;
  // show in the menu what is really playing
  if(tvInfo&&tvAudio<0&&(tvInfo.audio||[]).length)
    tvAudio=tvInfo.picked!==null&&tvInfo.picked!==undefined?tvInfo.picked:tvInfo.audio[0].index;
  if(tvInfo&&(tvSub===-1||tvSub==="-1")){
    tvSub=defaultSubtitle(tvInfo);applyTVSubtitles();
  }
  buildTVMenus();
}
function buildTVMenus(){
  if(!$("tvAudioMenuWrap"))return;
  const info=tvInfo||{audio:[],subtitles:[]};
  const audioItems=audioItemsFor(info);
  $("tvAudioMenuWrap").innerHTML=menuHTML("tvAudioMenu",audioItems,tvAudio);
  $("tvSubMenuWrap").innerHTML=menuHTML("tvSubMenu",subMenuItems(info),tvSub);
  $("tvSpeedMenuWrap").innerHTML=menuHTML("tvSpeedMenu",
    [0.5,0.75,1,1.25,1.5,2].map(r=>({value:r,label:r+"x"})),tvRate);
  document.querySelectorAll("#tvAudioMenu button").forEach(b=>b.onclick=()=>{
    if(b.disabled)return;
    if(b.dataset.val==="copy"){const o=info.other_copy;langKeep({language:o.languages[0]});tvAudio=-1;tvProgram=Object.assign({},tvProgram,{path:o.path});toast("Now in "+langName(o.languages[0]))}
    else{tvAudio=+b.dataset.val;const x=(info.audio||[]).find(a=>a.index===tvAudio);langKeep(x);toast(x&&langName(x.language)?"Now in "+langName(x.language):"Audio track changed")}
    closeMenus();buildTVMenus();if(tvAudio<0)setTimeout(loadTVInfo,0);
    tvLoad(tvNow())});
  document.querySelectorAll("#tvSubMenu button").forEach(b=>b.onclick=()=>{
    if(b.dataset.val==="none")return;
    closeMenus();
    if(b.dataset.val==="generate"){
      const prog=tvProgram;
      generateSubtitles(prog.path,()=>{
        if(tvInfo)tvInfo.generated_subtitles=true;
        tvSub="generated";buildTVMenus();applyTVSubtitles()});
      return;
    }
    tvSub=(b.dataset.val.startsWith("side:")||b.dataset.val==="generated")
      ?b.dataset.val:+b.dataset.val;
    buildTVMenus();applyTVSubtitles();
    toast(tvSub===-1||tvSub==="-1"?"Subtitles off":"Subtitles on")});
  document.querySelectorAll("#tvSpeedMenu button").forEach(b=>b.onclick=()=>{
    tvRate=+b.dataset.val;$("tvVideo").playbackRate=tvRate;
    closeMenus();buildTVMenus();toast("Speed "+tvRate+"x")});
  $("tvSubBtn").classList.toggle("on",tvSub!==-1&&tvSub!=="-1");
  $("tvAudioBtn").style.display=audioItems.length>1?"":"none";
  if($("tvSettingsMenuWrap")){
    const subSize=localStorage.getItem("tf-sub-size")||"medium";
    const startMuted=localStorage.getItem("tf-tv-muted")==="1";
    $("tvSettingsMenuWrap").innerHTML=menuHTML("tvSettingsMenu",[
      {value:"startmuted",label:(startMuted?"✓ ":"")+"Start TV muted"},
      {value:"subsize:small",label:(subSize==="small"?"✓ ":"")+"Subtitle size · Small"},
      {value:"subsize:medium",label:(subSize==="medium"?"✓ ":"")+"Subtitle size · Medium"},
      {value:"subsize:large",label:(subSize==="large"?"✓ ":"")+"Subtitle size · Large"},
      {value:"fullsettings",label:"Open full Settings…"}],"");
    document.querySelectorAll("#tvSettingsMenu button").forEach(b=>b.onclick=async()=>{
      const v=b.dataset.val;closeMenus();
      if(v==="startmuted"){const on=localStorage.getItem("tf-tv-muted")!=="1";
        localStorage.setItem("tf-tv-muted",on?"1":"0");
        await post("/api/config",{tv_muted:on});
        toast("Start TV muted "+(on?"on":"off"));buildTVMenus()}
      else if(v.indexOf("subsize:")===0){const s=v.split(":")[1];
        localStorage.setItem("tf-sub-size",s);document.body.dataset.subsize=s;
        toast("Subtitle size: "+s);buildTVMenus()}
      else if(v==="fullsettings"){stopTV();go("settings")}
    });
  }
}
function updateTVBar(){
  const v=$("tvVideo");if(!v||!$("tvPlay"))return;
  const t=tvNow(),d=(tvProgram&&tvProgram.duration)||0;
  renderSubtitles("tvSubs",t);
  setIcon("tvPlay",v.paused?"play":"pause");
  $("tvTime").textContent=fmtClock(t)+" / "+fmtClock(d);
  $("tvSeekPlayed").style.width=(d?Math.min(100,t/d*100):0)+"%";
  const lv=v.muted?0:v.volume;$("tvVol").value=lv;for(const id of ["tvVolSide","tvVolPop"]){$(id).value=lv;fillVol(id)}
  $("tvVolPct").textContent=$("tvVolPopPct").textContent=Math.round(lv*100)+"%";
  $("tvMuteBtn").textContent=v.muted?"Unmute":"Mute";
  const mu=(v.muted||v.volume===0)?"mute":"vol";setIcon("tvMute2",mu);fillVol("tvVol");
}
function fmtTime(epoch){
  return new Date(epoch*1000).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
}
let tvBreakTimer=null;
const chNum=c=>c.number;
function tvLen(s){s=Math.round(s/60);return s<60?`${s} min`:`${Math.floor(s/60)} hr${s%60?` ${s%60} min`:""}`}
function tvBreak(prog){
  clearTimeout(tvBreakTimer);clearInterval(tvBreak.tick);
  const box=$("tvBreak");if(!box)return;
  clearTimeout(tvBreak.wait);tvBreakTimer=null;box.classList.remove("tuning");
  box.classList.toggle("show",!!prog);
  if(!prog)return;
  const next=prog.title.replace(/^Up next: /,"");
  const draw=()=>{const left=Math.max(0,Math.ceil(prog.end-Date.now()/1000));
    box.innerHTML=`<small>Up next</small><b>${esc(next)}</b><span>${left?`Starts in ${left} second${left===1?"":"s"}`:"Starting"}</span>`};
  draw();tvBreak.tick=setInterval(draw,1000);
  tvBreakTimer=setTimeout(async()=>{const still=()=>view==="tv"&&$("tvBreak")===box&&box.classList.contains("show");
    if(!still())return;
    await fetchGuide();if(still())tune(tvIdx,true)},Math.max(300,(prog.end-Date.now()/1000)*1000+250));
}
async function tvAbout(){
  const p=tvProgram,box=$("tvAbout");if(!box)return;
  box.textContent="";
  if(!p||p.kind==="break")return;
  if(p.poster_id)try{const d=await (await fetch("/api/meta?id="+encodeURIComponent(p.poster_id))).json();
    if(tvProgram&&tvProgram.path===p.path&&d.ok)box.textContent=d.synopsis||""}catch(e){}
}
// The picture never moves: it is held right under the search bar, and the
// strip and the channels scroll beneath it.
const tvSide=()=>innerWidth>=1100&&localStorage.getItem("tf-tvlook")!=="big";
function tvHold(){
  const a=$("tvStick"),h=$("tvHead"),bar=document.querySelector(".topbar"),pg=$("view-tv");if(!a||view!=="tv"||document.fullscreenElement)return;
  const side=tvSide(),st=side?h:a;pg.classList.toggle("tvside",side);if($("tvAmb"))$("tvAmb").style.display=side?"":"none";
  const y=(bar?(parseFloat(getComputedStyle(bar).top)||0)+bar.offsetHeight:0)+12;
  for(const e of [a,h]){e.style.marginTop="";e.style.paddingTop=""}
  st.style.marginTop="0px";st.style.paddingTop="0px";
  let at=0;for(let e=pg;e;e=e.offsetParent)at+=e.offsetTop; // where it stands, not where the page animation has it
  st.style.marginTop=-at+"px";st.style.paddingTop=y+"px";
  document.documentElement.style.scrollPaddingTop=st.offsetHeight+16+"px";
}
addEventListener("scroll",()=>{const h=$("tvHead");if(h&&view==="tv")h.classList.toggle("stuck",scrollY>8)},{passive:true});
// the light of the page comes from what is on
function tvGlow(id){
  let a=$("tvAmb");if(!id||view!=="tv"){if(a)a.remove();return}
  if(!a){a=document.createElement("div");a.id="tvAmb";a.setAttribute("aria-hidden","true");a.style.display=tvSide()?"":"none";document.body.appendChild(a)}
  if(a.dataset.id===id)return;a.dataset.id=id;
  const im=new Image();im.onload=()=>{if(a.dataset.id!==id||!a.isConnected)return;const l=document.createElement("div"),c=document.createElement("canvas");l.className="al";c.width=26;c.height=16;c.getContext("2d").drawImage(im,0,0,26,16);l.appendChild(c);a.appendChild(l);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{l.classList.add("on");a.classList.add("on")}));[...a.children].forEach(o=>{if(o!==l){o.classList.remove("on");setTimeout(()=>o.remove(),1300)}})};
  im.src="/poster/"+id;
}
addEventListener("resize",tvHold);
document.addEventListener("fullscreenchange",()=>setTimeout(tvHold,60));
function clearTVTimers(){document.documentElement.style.scrollPaddingTop="";tvBreak(null);tvTimers.forEach(clearInterval);tvTimers=[]}
function stopTV(){
  if($("tvAmb"))$("tvAmb").remove();
  clearTVTimers();
  const v=$("tvVideo");
  if(v)stopVideo(v);
}
function tvShell(){
  $("view-tv").innerHTML=`
   <div id="tvHead"><div id="tvStick">
    <div class="tv-screen" id="tvScreen">
      <video id="tvVideo" aria-label="TV player" playsinline></video>
      <div class="suboverlay" id="tvSubs"></div>
      <div class="banner" id="tvBanner"></div>
      <div class="tv-playerbar" id="tvPlayerBar">
        <div class="tv-seek" id="tvSeek" title="Seek"><div class="track"><div class="played" id="tvSeekPlayed"></div></div></div>
        <div class="tv-pcontrols">
          <button class="pbtn main" id="tvPlay" title="Play / pause" aria-label="Play or pause" data-icon="pause"></button>
          <button class="pbtn" id="tvBack10" title="Back 10 seconds" aria-label="Back 10 seconds" data-icon="back10"></button>
          <button class="pbtn" id="tvFwd10" title="Forward 10 seconds" aria-label="Forward 10 seconds" data-icon="fwd10"></button>
          <button class="pbtn" id="tvFwd30" title="Forward 30 seconds" aria-label="Forward 30 seconds" data-icon="fwd30"></button>
          <button class="pbtn" id="tvSkipIntro" title="Skip intro (+85 seconds)">Skip intro</button>
          <button class="pbtn" id="tvNextBtn" title="Next program" aria-label="Next program" data-icon="next"></button>
          <span class="ptime" id="tvTime">0:00 / 0:00</span>
          <span style="flex:1"></span>
          <span class="pwrap"><button class="pbtn" id="tvMute2" title="Volume" aria-label="Volume" aria-haspopup="true" data-icon="vol"></button>
            <div class="pmenu volpop" id="tvVolMenu">
              <b id="tvVolPopPct">100%</b>
              <button data-vol="1" title="Volume up" aria-label="Volume up" data-icon="plus"></button>
              <input type="range" id="tvVolPop" min="0" max="1" step="0.01" value="1" aria-label="Volume">
              <button data-vol="-1" title="Volume down" aria-label="Volume down" data-icon="minus"></button>
              <button id="tvMuteBtn">Mute</button>
            </div></span>
          <input type="range" id="tvVol" min="0" max="1" step="0.02" value="1" title="Volume">
          <span class="pwrap"><button class="pbtn" id="tvAudioBtn" title="Audio language / track" aria-label="Audio track" data-icon="audio"></button><span id="tvAudioMenuWrap"></span></span>
          <span class="pwrap"><button class="pbtn" id="tvSubBtn" title="Subtitles" aria-label="Subtitles" data-icon="cc"></button><span id="tvSubMenuWrap"></span></span>
          <span class="pwrap"><button class="pbtn" id="tvSpeedBtn" title="Playback speed" aria-label="Playback speed" data-icon="speed"></button><span id="tvSpeedMenuWrap"></span></span>
          <span class="pwrap"><button class="pbtn" id="tvSettingsBtn" title="TV player settings" aria-label="TV player settings" data-icon="settings"></button><span id="tvSettingsMenuWrap"></span></span>
          <button class="pbtn" id="tvPopout" title="Pop out: only the video, in its own small window" aria-label="Pop out" data-icon="popout"></button>
          <button class="pbtn" id="tvFull2" title="Fullscreen" aria-label="Fullscreen" data-icon="full"></button>
          <button class="pbtn" id="tvExit" title="Exit TV player" aria-label="Exit TV player" data-icon="close"></button>
        </div>
      </div>
      <div class="tv-break" id="tvBreak"></div>
      <div class="tv-fallback" id="tvFallback">
        <div style="font-size:20px;font-weight:800">This channel's file won't play in the window</div>
        <div style="color:#cfd2da" id="tvFallbackWhy"></div>
        <button class="pillbtn" id="tvExternal" data-icon="external">Open in external player</button>
      </div>
    </div>
   </div>
   <div id="tvDock"><div class="tv-top">
    <div class="tv-side">
      <div class="tv-chan" id="tvChan">Flex TV</div>
      <div class="tv-title" id="tvTitle">Loading guide…</div>
      <div class="tv-sub" id="tvSub"></div>
      <div class="tv-times"><span id="tvStart"></span>
        <div class="progress"><i id="tvProgress" style="width:0%"></i></div>
        <span id="tvEnd"></span><span id="tvLeft"></span></div>
      <div class="tv-next" id="tvNext"></div>
      <div class="tv-vol">
        <button class="circlebtn" data-vol="-1" title="Volume down" aria-label="Volume down" data-icon="minus"></button>
        <input type="range" id="tvVolSide" min="0" max="1" step="0.01" value="1" aria-label="Volume">
        <button class="circlebtn" data-vol="1" title="Volume up" aria-label="Volume up" data-icon="plus"></button>
        <span id="tvVolPct">100%</span>
      </div>
      <div class="tv-controls">
        <button class="pillbtn" id="tvStartOver" data-icon="restart">Start over</button>
        <button class="chanbtn" id="tvDown" title="Channel down" aria-label="Channel down" data-icon="down">Channel</button>
        <button class="chanbtn" id="tvUp" title="Channel up" aria-label="Channel up" data-icon="up">Channel</button>
        <button class="circlebtn" id="tvInfo" title="Show what's on, over the picture (full screen)" aria-label="Info" data-icon="info"></button>
        <button class="circlebtn" id="tvLast" title="Last channel" aria-label="Last channel" data-icon="swap"></button>
        <button class="circlebtn" id="tvLook" title="Change the layout" aria-label="Change the layout"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M11 5v14"/></svg></button>
        <button class="circlebtn" id="tvFull" title="Fullscreen" aria-label="Fullscreen" data-icon="full"></button>
      </div>
    </div>
    <p class="tv-hint"><kbd>↑</kbd><kbd>↓</kbd> change channel <kbd>M</kbd> mute <kbd>F</kbd> full screen <kbd>I</kbd> info in full screen</p>
   </div>
   </div></div><p class="tv-about" id="tvAbout"></p>
   <div class="guide-head"><h2>Guide</h2><span class="clock" id="guideClock"></span>
     <span style="color:var(--muted);font-size:13px" id="guideNote"></span></div>
   <div class="guide-tools"><form id="guideForm" role="search"><input type="search" id="guideQ" placeholder="Search the next 24 hours" aria-label="Search the next 24 hours"><button class="glassbtn">Search</button></form>
     <button class="glassbtn" id="guideDay">This channel\u2019s next 24 hours</button>
     <span class="guide-show" id="guideTime" role="group" aria-label="Hours to show"></span></div>
   <div id="guideFound"></div>
   <div class="guide" id="guide"></div>`;
  wireServiceBar($("view-tv"));
  tvHold();requestAnimationFrame(tvHold);
  tvFindRows=null;tvPage=0;
  $("guideForm").onsubmit=e=>{e.preventDefault();const q=$("guideQ").value.trim();if(q)tvFind(q);else{tvFindRows=null;drawFind()}};
  $("guideDay").onclick=()=>{const c=tvGuide&&tvGuide.channels[tvIdx];if(c)tvFind("",c.number)};
  drawIcons($("view-tv"));
  $("tvLook").onclick=()=>{localStorage.setItem("tf-tvlook",tvSide()?"big":"side");tvHold();if(innerWidth<1100)toast("Make the window wider to put them side by side")};
  $("tvUp").onclick=()=>channelStep(1);
  $("tvDown").onclick=()=>channelStep(-1);
  $("tvInfo").onclick=()=>showBanner(6000);
  $("tvLast").onclick=()=>{if(tvLastIdx!==null&&tvLastIdx!==tvIdx)tune(tvLastIdx)};
  $("tvStartOver").onclick=()=>{if(tvProgram)startProgram(tvProgram,0,true)};
  $("tvFull").onclick=()=>{
    const s=$("tvScreen");
    if(document.fullscreenElement)document.exitFullscreen();
    else if(s.requestFullscreen)s.requestFullscreen();
  };
  $("tvExternal").onclick=async()=>{
    if(!tvProgram)return;
    const j=await post("/api/play",{path:tvProgram.path});
    toast(j.ok?"Playing in your external player":"Could not play that file");
  };
  const v=$("tvVideo");
  v.addEventListener("ended",async()=>{if(view!=="tv")return;await fetchGuide();if(view==="tv")tune(tvIdx,true)});
  v.addEventListener("error",()=>{
    if(view!=="tv"||!tvProgram||!v.getAttribute("src"))return;
    if(notDirect(v)){tvLoad(tvNow());return}
    if(!tvRetried){
      tvRetried=true;
      const t=tvNow();
      tvBase=t;
      v.src=tvStreamURL(tvProgram.path,t,true);
      applyTVSubtitles();v.play().catch(()=>{});
      return;
    }
    $("tvFallbackWhy").textContent=
      `${tvProgram.title} (${tvProgram.vcodec||"unknown video"} / ${tvProgram.acodec||"unknown audio"}) `+
      "couldn't be remuxed or transcoded for the in-window player.";
    $("tvFallback").classList.add("show");
    showBanner(8000);
  });
  v.addEventListener("click",()=>{showBanner((+localStorage.getItem("tf-tv-banner")||5)*1000);showTVBar()});
  $("tvScreen").addEventListener("mousemove",showTVBar);
  v.addEventListener("playing",()=>{clearTimeout(tvBreak.wait);const b=$("tvBreak");if(b.classList.contains("tuning"))b.classList.remove("show","tuning")});
  $("tvPlay").onclick=()=>{const v=$("tvVideo");
    if(v.paused)v.play().catch(()=>{});else v.pause();updateTVBar();showTVBar()};
  $("tvBack10").onclick=()=>tvSeekTo(tvNow()-10);
  $("tvFwd10").onclick=()=>tvSeekTo(tvNow()+10);
  $("tvFwd30").onclick=()=>tvSeekTo(tvNow()+30);
  $("tvSkipIntro").onclick=()=>{tvSeekTo(tvNow()+85);toast("Skipped intro (+85s)")};
  $("tvNextBtn").onclick=()=>{if(tvNext){tvProgram=tvNext;startProgram(tvNext,0,true);
    fetchGuide().then(()=>{const ch=tvGuide.channels[tvIdx];tvNext=ch?ch.next:null;renderGuide()})}};
  // The speaker opens the volume control; muting is its own button in there.
  $("tvMute2").onclick=e=>{e.stopPropagation();toggleMenu("tvVolMenu");updateTVBar();showTVBar()};
  $("tvVolMenu").onclick=e=>e.stopPropagation();
  $("tvMuteBtn").onclick=toggleMute;
  document.querySelectorAll("#tvVolMenu [data-vol],.tv-vol [data-vol]").forEach(b=>b.addEventListener("click",()=>{
    const v=$("tvVideo"),c=v.muted?0:v.volume;
    setTVVolume(Math.max(0,Math.min(1,Math.round((c+.1*+b.dataset.vol)*20)/20)))}));
  for(const id of ["tvVol","tvVolSide","tvVolPop"]){$(id).addEventListener("input",e=>setTVVolume(+e.target.value));$(id).addEventListener("pointerup",e=>e.target.blur())}
  const keep=parseFloat(localStorage.getItem("tf-tv-volume"));
  v.volume=keep>0&&keep<=1?keep:1;tvSoundSet=false;
  $("tvAudioBtn").onclick=e=>{e.stopPropagation();toggleMenu("tvAudioMenu");showTVBar()};
  $("tvSubBtn").onclick=e=>{e.stopPropagation();toggleMenu("tvSubMenu");showTVBar()};
  $("tvSpeedBtn").onclick=e=>{e.stopPropagation();toggleMenu("tvSpeedMenu");showTVBar()};
  $("tvFull2").onclick=()=>$("tvFull").click();
  $("tvSettingsBtn").onclick=e=>{e.stopPropagation();toggleMenu("tvSettingsMenu");showTVBar()};
  $("tvPopout").onclick=async()=>{
    if(!tvProgram)return;
    const j=await post("/api/popout",{path:tvProgram.path,t:tvNow(),audio:tvAudio});
    if(j.ok){const v=$("tvVideo");if(v)v.pause();
      toast("Popped out — the video is playing in its own window")}
    else toast("Pop-out could not open that video")};
  $("tvExit").onclick=()=>go("home");
  $("tvSeek").onclick=e=>{
    const r=$("tvSeek").getBoundingClientRect();
    const d=(tvProgram&&tvProgram.duration)||0;
    if(d)tvSeekTo((e.clientX-r.left)/r.width*d)};
  buildTVMenus();updateTVBar();showTVBar();
}
// The volume you pick is kept for the next channel and the next visit.
let tvSoundSet=false;
function setTVVolume(x){
  const v=$("tvVideo");if(!v)return;
  tvSoundSet=true;v.muted=x<=0;
  if(x>0){v.volume=x;localStorage.setItem("tf-tv-volume",x)}
  updateTVBar();
}
function toggleMute(){
  const v=$("tvVideo");if(!v)return;
  tvSoundSet=true;v.muted=!v.muted;updateTVBar();
  setIcon("tvMute2",v.muted?"mute":"vol");
  if(!v.muted)v.play().catch(()=>{});
}
async function fetchGuide(){
  tvGuide=await (await fetch(`/api/tv/guide?hours=${tvHours}&from=${tvFrom()}`)).json();
  return tvGuide;
}
async function enterTV(){
  tvShell();
  const shell=$("tvScreen");
  await fetchGuide();
  if(view!=="tv"||$("tvScreen")!==shell)return;
  let idx=0;
  const wanted=pendingChannel||+localStorage.getItem("tf-tv-channel")||2;
  pendingChannel=null;
  const found=tvGuide.channels.findIndex(c=>c.number===wanted);
  if(found>=0)idx=found;
  await tune(idx,true);
  clearTVTimers();
  tvTimers.push(setInterval(async()=>{
    if(view!=="tv")return;
    await fetchGuide();if(view!=="tv")return;renderGuide();updateTVHeader();
    const ch=tvGuide.channels[tvIdx];
    if(ch&&tvProgram&&ch.now&&ch.now.path!==tvProgram.path&&!tvStartedOver)
      tune(tvIdx,true);
  },45000));
  tvTimers.push(setInterval(()=>{if(view==="tv"){updateTVProgress();updateTVBar()}},500));
}
async function tune(idx,keepLast){
  if(!tvGuide)await fetchGuide();
  const channels=tvGuide.channels;
  if(!channels.length){$("tvTitle").textContent="No channels yet — library still scanning";return}
  idx=((idx%channels.length)+channels.length)%channels.length;
  if(!keepLast&&idx!==tvIdx)tvLastIdx=tvIdx;
  const prevIdx=tvIdx;
  tvIdx=idx;
  const ch=channels[idx];
  localStorage.setItem("tf-tv-channel",ch.number);
  tvProgram=ch.now;tvNext=ch.next;
  renderGuide();updateTVHeader();
  if(tvProgram)startProgram(tvProgram,tvProgram.offset||0,false);
  if(prevIdx!==idx&&window.__tvBooted)tvStaticBurst();
  window.__tvBooted=true;
  showBanner((+localStorage.getItem("tf-tv-banner")||5)*1000);
}
async function channelStep(delta){
  await fetchGuide();
  if(view!=="tv")return;
  tune(tvIdx+delta);
}
function tvStaticBurst(){
  try{
    if(window.APP_CONFIG&&APP_CONFIG.tv_static===false)return;
    const v=$("tvVideo");if(!v||!v.parentElement)return;
    let c=$("tvStatic");
    if(!c){c=document.createElement("canvas");c.id="tvStatic";c.width=160;c.height=120;
      const par=v.parentElement;
      if(getComputedStyle(par).position==="static")par.style.position="relative";
      par.appendChild(c);}
    const ctx=c.getContext("2d");if(!ctx)return;
    c.style.opacity="1";
    const t0=Date.now();
    const iv=setInterval(()=>{
      const img=ctx.createImageData(160,120);const d=img.data;
      for(let i=0;i<d.length;i+=4){const g=(Math.random()*255)|0;d[i]=d[i+1]=d[i+2]=g;d[i+3]=255}
      ctx.putImageData(img,0,0);
      if(Date.now()-t0>300){clearInterval(iv);c.style.opacity="0"}
    },40);
  }catch(e){}
}
function startProgram(prog,offset,startedOver){
  tvBreak(prog.kind==="break"?prog:null);tvAbout();
  if(prog.kind==="break"){
    tvStartedOver=false;tvBase=0;tvInfo=null;$("tvFallback").classList.remove("show");
    const v=$("tvVideo");stopVideo(v);
    clearSubtitleTracks(v,"tvSubs");updateTVHeader();return}
  tvStartedOver=startedOver;tvRetried=false;
  tvBase=Math.max(0,offset||0);tvAudio=-1;tvSub=-1;tvRate=1;
  $("tvFallback").classList.remove("show");
  const v=$("tvVideo");
  clearTimeout(tvBreak.wait);
  if(/^https:/.test(prog.path))tvBreak.wait=setTimeout(()=>{
    const b=$("tvBreak");if(!b||tvBreakTimer&&b.classList.contains("show")||!v.paused&&v.currentTime>.1&&v.readyState>2)return;
    b.innerHTML=`<small>Tuning in</small><b>${esc(prog.title)}</b><span>Internet Archive videos can take a few seconds to start</span>`;b.classList.add("show","tuning")},1300);
  loadTVInfo();
  startVideo(v,{path:prog.path,t:tvBase,audio:-1,url:()=>tvStreamURL(prog.path,Math.max(0,offset||0),false),set:(b,d)=>{tvBase=b;tvDirect=d}},()=>{
  v.playbackRate=1;applyTVSubtitles();
  if(localStorage.getItem("tf-tv-muted")==="1"&&!tvSoundSet){v.muted=true;setIcon("tvMute2","mute")}
  const p=v.play();
  if(p)p.catch(e=>{if(!e||e.name!=="NotAllowedError")return;
    v.muted=true;setIcon("tvMute2","mute");
    v.play().catch(()=>{});toast("TV is muted. Press M or the speaker button for sound")})});
  updateTVHeader();showBanner((+localStorage.getItem("tf-tv-banner")||5)*1000);
}
function updateTVHeader(){
  if(!tvGuide||!tvGuide.channels[tvIdx])return;
  const ch=tvGuide.channels[tvIdx];
  if(!tvStartedOver){tvProgram=ch.now;tvNext=ch.next}
  $("tvChan").innerHTML=`<span class="num">${chNum(ch)}</span><span class="cname">${esc(ch.name)}</span>${ch.saved?`<em class="gark">Archive</em>`:""}<span class="live${tvStartedOver?" off":""}">${tvStartedOver?"From the start":"LIVE"}</span>`;
  if(tvProgram){
    const tt=$("tvTitle");if(tt.dataset.t!==tvProgram.title){tt.dataset.t=tvProgram.title;tt.innerHTML=`<span class="lp">${esc(tvProgram.title)}</span><span class="lg">${logoHTML(tvProgram.title)}</span>`}tvGlow(tvProgram.poster_id);
    $("tvSub").textContent=tvProgram.subtitle||"";
    $("tvStart").textContent=fmtTime(tvProgram.start);
    $("tvEnd").textContent=fmtTime(tvProgram.end);
  }
  $("tvNext").innerHTML=tvNext?`<small>Next at ${fmtTime(tvNext.start)}</small><b>${esc(tvNext.title)}</b>`:"";
  updateTVProgress();
}
function updateTVProgress(){
  if(!tvProgram||!$("tvProgress"))return;
  const now=Date.now()/1000;
  let frac,left;
  if(tvStartedOver){
    const v=$("tvVideo");
    frac=tvProgram.duration?Math.min(1,(v?v.currentTime:0)/tvProgram.duration):0;
    left=Math.max(0,tvProgram.duration-(v?v.currentTime:0));
  }else{
    frac=Math.min(1,Math.max(0,(now-tvProgram.start)/(tvProgram.end-tvProgram.start)));
    left=Math.max(0,tvProgram.end-now);
  }
  $("tvProgress").style.width=(frac*100).toFixed(1)+"%";
  $("tvLeft").textContent=Math.ceil(left/60)+" min left";
  const b=$("bannerProgress");
  if(b)b.style.width=(frac*100).toFixed(1)+"%";
}
function showBanner(ms){
  const banner=$("tvBanner");if(!banner||!tvGuide)return;
  const ch=tvGuide.channels[tvIdx];
  if(ch&&tvProgram){
    banner.innerHTML=`<div class="bchan">CH ${chNum(ch)} · ${esc(ch.name)}</div>
      <div class="btitle">${esc(tvProgram.title)}</div>
      <div class="bsub">${esc(tvProgram.subtitle||"")} · ${fmtTime(tvProgram.start)} to ${fmtTime(tvProgram.end)}`+
      (tvNext?` · Next ${fmtTime(tvNext.start)} ${esc(tvNext.title)}`:"")+`</div>
      <div class="progress"><i id="bannerProgress" style="width:0%"></i></div>`;
    updateTVProgress();
  }
  banner.classList.add("show");
  clearTimeout(banner._h);
  banner._h=setTimeout(()=>banner.classList.remove("show"),ms||5000);
}
let tvHours=+localStorage.getItem("tf-tv-hours")||3,tvPage=0,tvFindRows=null,tvFindTitle="";
const tvFrom=()=>tvPage?Math.floor(Date.now()/1000/1800)*1800+tvPage*tvHours*3600:0;
const chBadge=c=>`<span class="num" ${c.color?`style="background:${esc(c.color)};color:${contrastFor(c.color)}"`:""}>${esc(String(chNum(c)))}</span>`;
// Runs of short shows become one block, so nothing is squashed.
function guideCells(ch,start,end,px){
  const out=[];
  for(const p of ch.programs){
    if(p.kind==="break"||p.end<=start||p.start>=end)continue;
    const last=out[out.length-1],wide=(Math.min(p.end,end)-Math.max(p.start,start))*px;
    const joins=last&&(p.block&&last.block===p.block||!p.block&&!last.block&&wide<96&&last.small);
    if(joins){last.end=p.end;last.items.push(p);last.small=last.small&&wide<96;continue}
    out.push({start:p.start,end:p.end,block:p.block||0,small:wide<96,items:[p]});
  }
  return out;
}
function renderGuide(){
  if(!tvGuide||!$("guide"))return;
  const start=tvGuide.window_start,end=tvGuide.window_end,span=end-start,now=Date.now()/1000;
  $("guideClock").textContent=new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
  $("guideNote").textContent=tvGuide.probe_total&&tvGuide.probed<tvGuide.probe_total
    ?`Reading runtimes ${tvGuide.probed.toLocaleString()}/${tvGuide.probe_total.toLocaleString()} — guide times settle as it finishes`
    :"";
  const wide=$("guide").clientWidth-GCH,step=tvHours<=1?600:tvHours<=3?1800:3600,live=now>=start&&now<end;
  let ruler="";
  for(let t=Math.ceil(start/step)*step;t<end;t+=step){
    const x=(t-start)/span*wide,nx=(now-start)/span*wide;
    if(live&&x<nx+58&&x>nx-96||x>wide-70)continue;
    ruler+=`<span style="left:${((t-start)/span*100).toFixed(2)}%">${fmtTime(t)}</span>`;
  }
  const focus=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.gkey:"";
  const chip=(key,on,label,extra="")=>`<button class="glassbtn ${on?"on":""}" data-gkey="${key}" ${on===null?"":`aria-pressed="${!!on}"`} ${extra}>${label}</button>`;
  $("guideTime").innerHTML=[1,3,6].map(h=>chip("hours:"+h,tvHours===h,h+(h>1?" hours":" hour"))).join("")+
    `<span class="gap"></span>`+chip("page:-1",null,"\u2039",`aria-label="Earlier" ${tvPage?"":"disabled"}`)+chip("page:0",null,"Now",tvPage?"":"disabled")+
    chip("page:1",null,"\u203a",`aria-label="Later" ${(tvPage+1)*tvHours>=24?"disabled":""}`);
  document.querySelectorAll("#guideTime [data-gkey]").forEach(b=>b.onclick=async()=>{
    const [k,v]=b.dataset.gkey.split(":");
    if(k==="hours"){tvHours=+v;tvPage=0;localStorage.setItem("tf-tv-hours",v)}
    else tvPage=+v?Math.max(0,tvPage+ +v):0;
    await fetchGuide();if(view==="tv")renderGuide()});
  if(focus){const f=document.querySelector(`[data-gkey="${focus}"]`);if(f&&!f.disabled)f.focus({preventScroll:true})}
  const px=wide/span;
  const rows=tvGuide.channels.map((ch,i)=>{
    const progs=guideCells(ch,start,end,px).map(c=>{
      const a=Math.max(c.start,start),b=Math.min(c.end,end),w=(b-a)*px,p=c.items[0],many=c.items.length>1;
      const on=c.items.find(x=>x.is_now),ep=/^(S\d+E\d+) · (.*)$/.exec(p.subtitle||"");
      // A show's own channel: the episode is the title. Elsewhere: the show is.
      const own=ep&&norm(p.title)===norm(ch.name),title=many?`${ch.name} Marathon`:own?(ep[2]||ep[1]):p.title;
      const extra=own?ep[1]:ep?[ep[1],ep[2]].filter(Boolean).join(" "):p.subtitle;
      const sub=many?(on?`Now: ${on.title}`:`${c.items.length} shows, until ${fmtTime(c.end)}`):[fmtTime(p.start),tvLen(p.end-p.start),extra].filter(Boolean).join(" \u00b7 ");
      const tip=many?c.items.map(x=>fmtTime(x.start)+"  "+x.title).join("\n"):`${p.title}${p.subtitle?" \u00b7 "+p.subtitle:""}\n${fmtTime(p.start)} to ${fmtTime(p.end)}`;
      return `<button class="gprog ${on?"now":""} ${w<56?"slim":w<130?"tight":""}" data-tune="${i}"
        style="left:${((a-start)/span*100).toFixed(2)}%;width:calc(${((b-a)/span*100).toFixed(2)}% - 6px)" title="${esc(tip)}" aria-label="${esc(title+", "+sub)}">
        <b>${esc(title)}</b><span>${esc(sub)}</span></button>`;
    }).join("");
    return `<div class="grow ${i===tvIdx?"current":""}">
      <button class="gchan" data-tune="${i}">${chBadge(ch)}<span class="gname">${esc(ch.name)}${ch.saved?`<em class="gark">Archive</em>`:""}</span></button>
      <div class="gtrack">${progs}</div></div>`;
  }).join("");
  $("guide").innerHTML=`<div class="ruler">${ruler}</div>${rows}`+(live?`
    <div class="nowline" style="left:calc(${GCH}px + (100% - ${GCH}px)*${((now-start)/span).toFixed(4)})"><i>${fmtTime(now)}</i></div>`:"");
  $("guide").querySelectorAll("[data-tune]").forEach(b=>b.onclick=async()=>{
    const n=tvGuide.channels[+b.dataset.tune].number;
    await fetchGuide();const i=tvGuide.channels.findIndex(c=>c.number===n);if(i>=0)tune(i)});
  drawFind();
}
const GCH=236,norm=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]/g,"");
// Search the next 24 hours, or list one channel's day.
async function tvFind(q,number){
  tvFindTitle="Looking\u2026";tvFindRows=[];drawFind();
  let j=null;
  try{j=await (await fetch("/api/tv/find?q="+encodeURIComponent(q||"")+(number!=null?"&channel="+number:""))).json()}catch(e){}
  if(!j||!j.ok){tvFindTitle="Couldn\u2019t search the guide. Try again.";tvFindRows=[]}
  else{tvFindRows=j.rows;
    tvFindTitle=number!=null?`${j.rows.length?j.rows[0].channel:"This channel"}: the next 24 hours`
      :j.total?`${j.total} showing${j.total===1?"":"s"} of \u201c${q}\u201d in the next 24 hours`:`Nothing called \u201c${q}\u201d in the next 24 hours`}
  drawFind();
}
function drawFind(){
  const box=$("guideFound");if(!box)return;
  if(tvFindRows===null){box.innerHTML="";return}
  const day=t=>new Date(t*1000).toDateString()===new Date().toDateString()?"":new Date(t*1000).toLocaleDateString([],{weekday:"short"})+" ";
  box.innerHTML=`<div class="found-head"><b role="status">${esc(tvFindTitle)}</b><button class="glassbtn" id="foundClose">Close</button></div>
    <div class="found-list">${tvFindRows.map(r=>`<button class="found ${r.is_now?"now":""}" data-num="${r.number}"><span class="t">${r.is_now?"On now":day(r.start)+fmtTime(r.start)}</span><span class="w"><b>${esc(r.title)}</b><small>${esc([r.subtitle,tvLen(r.end-r.start)].filter(Boolean).join(" \u00b7 "))}</small></span><span class="c">${chBadge({color:r.color,number:r.label||r.number})}${esc(r.channel)}</span></button>`).join("")}</div>`;
  $("foundClose").onclick=()=>{tvFindRows=null;drawFind();$("guideQ").value=""};
  box.querySelectorAll(".found").forEach(b=>b.onclick=async()=>{await fetchGuide();const i=tvGuide.channels.findIndex(c=>c.number===+b.dataset.num);if(i>=0){tune(i);window.scrollTo({top:0,behavior:"smooth"})}});
}
document.addEventListener("keydown",e=>{
  if(view!=="tv")return;
  if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))return;
  if(e.key==="ArrowUp"||e.key==="PageUp"){e.preventDefault();channelStep(1)}
  else if(e.key==="ArrowDown"||e.key==="PageDown"){e.preventDefault();channelStep(-1)}
  else if(e.key==="i"||e.key==="I")showBanner(6000);
  else if(e.key==="m"||e.key==="M")toggleMute();
  else if(e.key==="f"||e.key==="F")$("tvFull")&&$("tvFull").click();
});
// Redraw the page that is open, without moving it.
async function redrawHere(){
  if(["tv","detail","settings","archive"].includes(view)||$("playerOverlay").classList.contains("open"))return;
  const a=document.activeElement;
  if(a&&a.id==="gameSearch")return;
  const spot=placeSpot(),was=view,t0=performance.now();
  if(view==="home")await renderHome();else renderLibrary();
  if(view!==was)return;
  // moved by hand while it was being drawn: leave it there
  if(placeHand>t0)placeRows().forEach((r,i)=>{if(spot.rows[i])r.scrollLeft=spot.rows[i]});else placeScroll(spot,true);
}
async function refreshLibrary(){
  const j=await (await fetch("/api/library")).json();
  if(!j||!j.movies)return;
  LIB=j;applyDoubles();renderNav();updateStatus();
  await redrawHere();
}
load();
// Coming back to the app, or starting to use it again, has it look for new files.
let lookedAt=0;
const lookForNew=()=>{if(document.hidden||Date.now()-lookedAt<60000)return;lookedAt=Date.now();fetch("/api/look").catch(()=>{})};
["focus","pointerdown","keydown","wheel"].forEach(k=>addEventListener(k,lookForNew,{capture:true,passive:true}));
document.addEventListener("visibilitychange",lookForNew);
setInterval(async()=>{
  try{
    const st=await (await fetch("/api/status")).json();
    if(st.counts&&(st.counts.games!==(LIB.allGames||LIB.games).length||
       st.counts.movies!==LIB.movies.length||st.counts.shows!==LIB.shows.length)){
      if(!st.scanning)await refreshLibrary();
    }
    if(typeof st.real_posters==="number"){
      if(lastRealPosters>=0&&st.real_posters>lastRealPosters)await redrawHere();
      lastRealPosters=st.real_posters;
      if(st.poster_total)updateStatus(`real posters ${st.real_posters}/${st.poster_total}`);
    }
  }catch(e){}
},15000);

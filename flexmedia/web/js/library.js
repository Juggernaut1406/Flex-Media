// ------------------------------------------------------- online podcasts
let podQuery="",podResults=[],podSubs=[],podSubsLoaded=false,podFeed=null,podSearched=false;
function podIsSub(feed){return podSubs.some(x=>x.feed_url===feed)}
function podCardHTML(r,i,kind){
  return `<div class="card" data-podopen="${kind}:${i}"><div class="poster"><div class="ph"><b>${esc(initials(r.title||"Podcast"))}</b><span>${esc(r.title||"")}</span></div>`+
    (r.artwork?`<img loading="lazy" src="${esc(r.artwork)}" alt="" onerror="this.remove()">`:"")+
    `<div class="playov"><span>\u25b6</span></div></div>
    <h3>${esc(r.title||"")}</h3><p>${esc(r.artist||"Podcast")}</p></div>`;
}
async function podLoadSubs(){
  if(podSubsLoaded)return;
  try{const j=await (await fetch("/api/podcasts/subscriptions")).json();
    if(j&&j.ok){podSubs=j.subscriptions||[];podSubsLoaded=true}}catch(e){}
}
function podOnlineHTML(){
  let h=`<div class="libhead"><h2 style="margin:0">Online podcasts</h2></div>
  <p class="iap">Search podcasts, subscribe, and play episodes right here. Subscriptions are saved in the app.</p>
  <div class="gamesearch"><input type="search" id="podSearch" placeholder="Search podcasts" value="${esc(podQuery)}">
  <button class="glassbtn" id="podGo" style="background:var(--card);color:var(--text);border-color:var(--line)">Search</button></div>`;
  if(podFeed){
    const sub=podIsSub(podFeed.feed_url);
    h+=`<button class="glassbtn" id="podBack" style="background:var(--card);color:var(--text);border-color:var(--line)">\u2190 All podcasts</button>
    <div class="iadetail">${podFeed.artwork?`<img src="${esc(podFeed.artwork)}" alt="" onerror="this.style.display='none'">`:""}
    <div class="iameta"><h2 style="margin:4px 0 8px">${esc(podFeed.title||"")}</h2>
    <p>${esc(podFeed.author||"")}</p>
    <p class="iap">${esc(podFeed.description||"")}</p>
    <button class="glassbtn" id="podSubToggle" style="background:var(--card);color:var(--text);border-color:var(--line)">${sub?"Unsubscribe":"Subscribe"}</button></div></div>
    <h3 style="margin:16px 0 6px">Episodes</h3>`+
    ((podFeed.episodes||[]).length?podFeed.episodes.map((ep,i)=>
      `<div class="podep"><b>${esc(ep.title)}</b><span>${esc(ep.date||"")}</span><button class="glassbtn podPlay" data-i="${i}">\u25b6 Play</button></div>`).join("")
      :`<p class="iap">No playable episodes were listed in this feed.</p>`);
  }else{
    if(podSubs.length)h+=`<h3 style="margin:14px 0 6px">Your subscriptions</h3><div class="grid">${podSubs.map((r,i)=>podCardHTML(r,i,"sub")).join("")}</div>`;
    if(podResults.length)h+=`<h3 style="margin:14px 0 6px">Results</h3><div class="grid">${podResults.map((r,i)=>podCardHTML(r,i,"res")).join("")}</div>`;
    else if(podSearched)h+=`<p class="iap">Nothing found for \u201c${esc(podQuery)}\u201d.</p>`;
  }
  return h;
}
function renderPodOnline(){
  const host=$("podOnline");if(!host)return;
  host.innerHTML=podOnlineHTML();
  const go=$("podGo");if(go)go.onclick=podDoSearch;
  const inp=$("podSearch");
  if(inp)inp.addEventListener("keydown",e=>{if(e.key==="Enter")podDoSearch()});
  const back=$("podBack");if(back)back.onclick=()=>{podFeed=null;renderPodOnline()};
  const tog=$("podSubToggle");if(tog)tog.onclick=podToggleSub;
  host.querySelectorAll("[data-podopen]").forEach(c=>c.onclick=()=>{
    const parts=c.dataset.podopen.split(":"),kind=parts[0],i=+parts[1];
    const show=kind==="sub"?podSubs[i]:podResults[i];
    if(show)podOpenFeed(show);
  });
  host.querySelectorAll(".podPlay").forEach(b=>b.onclick=()=>{
    const ep=(podFeed.episodes||[])[+b.dataset.i];
    if(ep)playRemote(ep.url,podFeed.title,ep.title,"Podcasts","podcast");
  });
}
async function podDoSearch(){
  const inp=$("podSearch");
  podQuery=((inp&&inp.value)||"").trim();
  if(!podQuery){toast("Type something to search for");return}
  podFeed=null;podSearched=true;
  const host=$("podOnline");
  if(host)host.innerHTML=`<p class="iap">Searching podcasts\u2026</p>`;
  let j=null;
  try{j=await (await fetch("/api/podcasts/search?q="+encodeURIComponent(podQuery))).json()}catch(e){}
  if(!j||!j.ok){podResults=[];
    if(host)host.innerHTML=`<p class="iap">${esc((j&&j.error)||"Podcast search failed. Check your internet connection and try again.")}</p>`;return}
  podResults=j.results||[];
  renderPodOnline();
  const ni=$("podSearch");
  if(ni){ni.focus();try{ni.setSelectionRange(ni.value.length,ni.value.length)}catch(e){}}
}
async function podOpenFeed(show){
  const host=$("podOnline");
  if(host)host.innerHTML=`<p class="iap">Loading episodes\u2026</p>`;
  let j=null;
  try{j=await (await fetch("/api/podcasts/episodes?feed="+encodeURIComponent(show.feed_url)+"&art="+encodeURIComponent(show.artwork||""))).json()}catch(e){}
  if(!j||!j.ok){toast((j&&j.error)||"Could not load that podcast");renderPodOnline();return}
  podFeed={feed_url:show.feed_url,title:j.title||show.title,
    author:show.artist||j.author||"",artwork:j.artwork||show.artwork||"",
    description:j.description||"",episodes:j.episodes||[]};
  renderPodOnline();
}
async function podToggleSub(){
  if(!podFeed)return;
  const sub=podIsSub(podFeed.feed_url);
  let j=null;
  try{j=await post(sub?"/api/podcasts/unsubscribe":"/api/podcasts/subscribe",
    {feed_url:podFeed.feed_url,title:podFeed.title,artist:podFeed.author,
     artwork:podFeed.artwork})}catch(e){}
  if(j&&j.ok){podSubs=j.subscriptions||[];podSubsLoaded=true;
    toast(sub?"Unsubscribed":"Subscribed");renderPodOnline()}
  else toast("Could not update that subscription");
}
function renderNewLibrary(){
  const items=LIB[NEWLIBKEY[view]]||[];
  $("heading").textContent=NEWLABELS[view];
  $("filterchip").innerHTML="";$("sortpills").innerHTML="";
  const panel=$("filterpanel");panel.className="filterpanel";panel.innerHTML="";
  const sec=$("sections"),grid=$("grid"),gt=$("gridtitle");
  $("rail").innerHTML="";$("more").style.display="none";
  sec.innerHTML="";grid.innerHTML="";
  if(view==="music"&&!window.pywebview&&!MUSIC_HERE){sec.innerHTML=serviceBarHTML();wireServiceBar(sec)}
  if(view==="music"&&MUSIC_HERE){
    // our own player: one page, one set of tabs
    sec.innerHTML=musicTabsHTML()+(musicTab==="dawn"?musicPageHTML():serviceBarHTML().replace(/<button class="glassbtn" data-svc="dawnfm"[\s\S]*?<\/button>/,""));
    wireMusicTabs(sec);if(musicTab!=="dawn")wireServiceBar(sec);
    sec.querySelector('[data-mtab="files"]').onclick=()=>{musicTab="files";localStorage.setItem("tf-music-tab","files");mxStop();renderLibrary()};
    if(musicTab==="dawn"){gt.style.display="none";$("empty").style.display="none";mxStart();updateStatus();return}
  }else if(view==="music"&&window.pywebview){
    const bar=serviceBarHTML().replace(/<button class="glassbtn" data-svc="dawnfm"[\s\S]*?<\/button>/,"").replace(/<span class="svchint">[\s\S]*?<\/span>/,"").replace('<span class="svcbarlabel">Music services</span>',
      `<span class="guide-show" role="group" aria-label="Music to show" style="margin:0">${[["dawn","Dawn FM"],["files","My music files"]].map(([k,l])=>`<button class="glassbtn ${musicTab===k?"on":""}" data-mtab="${k}" aria-pressed="${musicTab===k}">${l}</button>`).join("")}</span><span class="svcbarlabel" style="margin-left:auto">Also open</span>`);
    sec.innerHTML=bar+(musicTab==="dawn"?dawnHTML():"");wireServiceBar(sec);
    sec.querySelectorAll("[data-mtab]").forEach(b=>b.onclick=()=>{musicTab=b.dataset.mtab;localStorage.setItem("tf-music-tab",musicTab);dawnStop();renderLibrary()});
    if(musicTab==="dawn"){gt.style.display="none";$("empty").style.display="none";dawnStart();updateStatus();return}
  }
  if(view==="podcasts"){sec.innerHTML=`<div id="podOnline"></div>`;renderPodOnline();podLoadSubs().then(()=>{if(view==="podcasts")renderPodOnline()})}
  if(view==="books"&&(cmKind==="online"||!items.length)){gt.style.display="none";$("empty").style.display="none";if(cmKind!=="online"){sec.innerHTML=`<div class="cmempty"><b>Your shelf is empty</b><p>Choose the folder with your comics and books, or start with a free classic.</p><button class="pillbtn" data-a="set">Add a folder</button><button class="glassbtn" data-a="free">Free classics</button></div>`;sec.querySelector("[data-a=set]").onclick=()=>{settingsTab="libraries";go("settings")};sec.querySelector("[data-a=free]").onclick=()=>{cmKind="online";renderLibrary()}}else frShelf(sec);updateStatus();return}
  if(!items.length){
    if(view==="podcasts"){
      gt.style.display="none";$("empty").style.display="none";
      sec.insertAdjacentHTML("beforeend",`<p class="iap">No local podcast folder is set \u2014 the online podcasts above work without one. You can still add a folder in Settings.</p>`);
      updateStatus();return;
    }
    gt.style.display="none";
    $("empty").style.display="block";
    $("empty").innerHTML=`No ${NEWLABELS[view]} folder is set yet.<br><br>`+
      `<button class="pillbtn" id="setupLib">Add a folder in Settings</button>`;
    $("setupLib").onclick=()=>go("settings");
    updateStatus();return;
  }
  $("empty").style.display="none";
  if(groupSel&&groupSel.view!==view)groupSel=null;
  if(view==="music"){
    const albums=new Map();
    items.forEach(t=>{const k=t.album||"Singles";
      if(!albums.has(k))albums.set(k,{name:k,artist:t.artist||"",tracks:[]});
      albums.get(k).tracks.push(t)});
    const sel=groupSel?albums.get(groupSel.name):null;
    if(sel){
      gt.style.display="block";gt.textContent=sel.name+" · "+sel.tracks.length+" tracks";
      sec.innerHTML=`<div class="grouphead"><button class="glassbtn" id="grpBack" style="background:var(--card);color:var(--text);border-color:var(--line)">← All albums</button><h2>${esc(sel.name)}</h2><span style="color:var(--muted)">${esc(sel.artist||"")}</span></div>`+
        sel.tracks.map(t=>playRowHTML(t.path,t.title,null)).join("");
      $("grpBack").onclick=()=>openGroup(null);
      wirePlayRows(sec,{id:"",kind:"music",title:sel.name},tt=>sel.name);
      return;
    }
    gt.style.display="block";gt.textContent="Albums · "+albums.size+" · "+items.length+" tracks";
    grid.innerHTML=[...albums.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(a=>
      groupCardHTML({id:a.name,title:a.name},[a.artist,a.tracks.length+" tracks"].filter(Boolean).join(" · "))).join("");
    grid.querySelectorAll("[data-group]").forEach(c=>c.onclick=()=>openGroup({view:"music",name:c.dataset.group}));
    return;
  }
  if(view==="audiobooks"||view==="podcasts"){
    const partsOf=g=>view==="audiobooks"?(g.chapters||[]):(g.episodes||[]);
    const sel=groupSel?items.find(g=>g.id===groupSel.id):null;
    if(sel){
      const parts=partsOf(sel);
      gt.style.display="block";gt.textContent=sel.title+" · "+parts.length+(view==="audiobooks"?" chapters":" episodes");
      sec.innerHTML=`<div class="grouphead"><button class="glassbtn" id="grpBack" style="background:var(--card);color:var(--text);border-color:var(--line)">← All ${NEWLABELS[view]}</button><h2>${esc(sel.title)}</h2></div>`+
        parts.map(p=>playRowHTML(p.path,p.title,p.episode||p.index)).join("");
      $("grpBack").onclick=()=>openGroup(null);
      wirePlayRows(sec,sel,tt=>tt);
      return;
    }
    gt.style.display="block";gt.textContent="All "+NEWLABELS[view]+" · "+items.length;
    grid.innerHTML=items.map(g=>groupCardHTML(g,partsOf(g).length+(view==="audiobooks"?" chapters":" episodes"))).join("");
    grid.querySelectorAll("[data-group]").forEach(c=>c.onclick=()=>openGroup({view:view,id:c.dataset.group}));
    return;
  }
  if(view==="books"){
gt.style.display="block";gt.textContent=(items.every(cmIsComic)?"Your comics":"Your comics and books")+" \u00b7 "+items.length;cmShelf(items,sec);return;
  }
  if(view==="gallery"){
    gt.style.display="block";gt.textContent="All Gallery · "+items.length+" photos & videos";
    sec.innerHTML=`<div class="galgrid">`+items.slice(0,240).map(g=>g.is_video
      ?`<div class="galitem" data-gid="${g.id}"><div class="vplay">▶</div><div class="glabel">${esc(g.title)}</div></div>`
      :`<div class="galitem" data-gid="${g.id}"><img loading="lazy" src="/api/mediafile?path=${escPath(g.path)}" alt="" onerror="this.parentElement.style.display='none'"><div class="glabel">${esc(g.title)}</div></div>`).join("")+"</div>";
    sec.querySelectorAll("[data-gid]").forEach(el=>el.onclick=()=>{
      const it=items.find(x=>x.id===el.dataset.gid);if(it)openLightbox(it)});
    return;
  }
  if(view==="verticals"){
    gt.style.display="block";gt.textContent="All Verticals · "+items.length+" · swipe-feed style, tap to play";
    grid.innerHTML=items.map(v=>`<div class="card vertcard" data-id="${v.id}"><div class="poster"><div class="ph"><b>▶</b><span>${esc(v.title)}</span></div><div class="playov"><span>▶</span></div></div><h3>${esc(v.title)}</h3><p>Vertical video</p></div>`).join("");
    bindCards(grid);return;
  }
  // musicvid
  gt.style.display="block";gt.textContent="All Music Videos · "+items.length;
  grid.innerHTML=items.map(cardHTML).join("");
  bindCards(grid);
}
// Long lists grow as you scroll: a page of cards at a time, added to the ones already there.
const PAGE=96;let moreSee=null;
function moreWatch(){
  const b=$("more");moreSee=moreSee||new IntersectionObserver(l=>{if(l.some(e=>e.isIntersecting))moreCards()},{rootMargin:"1400px"});
  moreSee.disconnect();if(b.style.display!=="none")moreSee.observe(b);
}
function moreCards(){
  if(NEWVIEWS.includes(view))return;const items=currentItems(),next=items.slice(shown,shown+PAGE);shown+=PAGE;
  if(next.length){const t=document.createElement("div");t.innerHTML=next.map(cardHTML).join("");bindCards(t);$("grid").append(...t.childNodes)}
  const left=items.length-shown,b=$("more");b.style.display=left>0?"block":"none";b.textContent=`Show more (${Math.max(0,left).toLocaleString()} left)`;moreWatch();
}
function renderLibrary(){
  const top=!libFilter&&!letter&&!filtersOpen&&(isVid(view)?(vidAll?"home":view):view==="games"&&!gamesFlat?"games":"");
  if(top)reelShow($("topReel"),top);else if(reel&&reel.host===$("topReel"))reelStop();
  if(NEWVIEWS.includes(view))return renderNewLibrary();
  const labels={movies:vidAll?"TV Shows & Movies":"Movies",shows:vidAll?"TV Shows & Movies":"TV Shows",games:"Games",watchlist:"Watchlist",search:"Search"};
  const isLib=view==="movies"||view==="shows"||view==="games";
  const catPage=isLib&&libFilter&&view!=="games";
  $("heading").textContent=view==="search"?`Results for “${$("search").value.trim()}”`:
    catPage?libFilter.value:labels[view];
  $("filterchip").innerHTML=isLib&&libFilter?
    `<button class="filterchip" id="chipClear">${esc(libFilter.value)} <i>✕</i></button>
     <button class="clearall" id="clearAll">Clear all</button>`:"";
  if($("chipClear"))$("chipClear").onclick=clearFilter;
  if($("clearAll"))$("clearAll").onclick=clearFilter;
  $("sortpills").innerHTML=(isVid(view)&&!catPage?`<span class="vidkind" role="group" aria-label="What to show">${[["all","All"],["shows","TV Shows"],["movies","Movies"]].map(([k,l])=>{const on=k==="all"?vidAll:!vidAll&&view===k;return `<button data-vid="${k}" class="${on?"active":""}" aria-pressed="${on}">${l}</button>`}).join("")}${eboxHave&&eboxHave.has("case-clamshell")?`<button id="rentBtn" class="${rentals?"active":""}" aria-pressed="${rentals}" title="Show the tapes in Blockbuster rental cases">Blockbuster tapes</button>`:""}</span>`:"")+SORTS.map(([k,label])=>
    `<button data-sort="${k}" class="${sort===k?"active":""}">${label}</button>`).join("")+
    (isLib?`<button id="filtersBtn" class="${filtersOpen?"active":""}">≡ Filters</button>`:"")+
    (view==="games"?`<span class="tilesize" title="Make every game tile bigger or smaller"><label for="tileSize">Tile size</label><input type="range" id="tileSize" min="100" max="440" step="1" value="${gameTileSize}"><span id="tileSizeVal">${Math.round(gameTileSize/1.76)}%</span></span>`:"");
  document.querySelectorAll("#sortpills button[data-sort]").forEach(b=>b.onclick=()=>{sort=b.dataset.sort;
    if(view==="games"&&!libFilter&&!gamesFlat){leavePlace();gamesFlat=true;renderLibrary();landPlace()}else{renderLibrary();listTop()}});
  document.querySelectorAll("#sortpills [data-vid]").forEach(b=>b.onclick=()=>{const k=b.dataset.vid;
    if(k==="all"){if(vidAll)return;leavePlace();vidAll=true;libFilter=null;letter="";shown=PAGE;renderLibrary();landPlace()}
    else if(vidAll||view!==k){leavePlace();vidAll=false;go(k)}});
  if($("filtersBtn"))$("filtersBtn").onclick=()=>{filtersOpen=!filtersOpen;renderLibrary()};
  if($("rentBtn"))$("rentBtn").onclick=e=>{rentals=!rentals;localStorage.setItem("tf-rentals",rentals?"1":"0");e.currentTarget.classList.toggle("active",rentals);e.currentTarget.setAttribute("aria-pressed",rentals);boxCards.cache.clear();eboxSwap(".card .poster.e3mv")};
  const ts=$("tileSize");if(ts)ts.addEventListener("input",()=>applyTileSize(+ts.value,true));
  const _g=$("grid");if(_g){_g.classList.toggle("gamesgrid",view==="games");if(view==="games")sizer.fit()}
  // Filter panel: genre + studio/network chips
  const panel=$("filterpanel");
  if(view==="games"&&filtersOpen){
    panel.className="filterpanel open";
    panel.innerHTML=`<h5>Systems</h5>`+gameSystems().map(sys=>
      `<button class="chip ${libFilter&&libFilter.type==="system"&&libFilter.value===sys.name?"active":""}" data-fsystem="${esc(sys.name)}">${esc(sys.name)} · ${sys.count.toLocaleString()}</button>`).join("");
    panel.querySelectorAll("[data-fsystem]").forEach(b=>b.onclick=()=>setFilter("system",b.dataset.fsystem));
  }else if(isLib&&filtersOpen){
    panel.className="filterpanel vidfilters open";
    const pick=(t,v)=>!!libFilter&&libFilter.type===t&&libFilter.value===v;
    const chip=(attr,v,n,on)=>`<button class="chip ${on?"active":""}" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(v)}<i>${n}</i></button>`;
    const cols=vidAll||view==="movies"?(LIB.collections||[]):[];
    panel.innerHTML=`<section><h3>Genres</h3><div>${GENRES.map(g=>[g,genreItems(view,g).length]).filter(x=>x[1]).map(([g,n])=>chip("data-fgenre",g,n,pick("genre",g))).join("")}</div></section>`+
      (cols.length?`<section><h3>Collections</h3><div>${cols.map(c=>chip("data-fcollection",c.name,c.count,pick("collection",c.name))).join("")}</div></section>`:"")+
      `<section><h3>Networks and studios</h3><div class="vidbrands">${studioEntries(view).map(e=>`<button class="studiotile ${libFilter&&libFilter.value===e.name?"active":""}" data-fstudio-type="${e.type}" data-fstudio="${esc(e.name)}" aria-label="${esc(e.name)}, ${e.count}">${brandMark(brandFor(e.name),e.name)}</button>`).join("")}</div></section>`;
    panel.querySelectorAll("[data-fgenre]").forEach(b=>b.onclick=()=>setFilter("genre",b.dataset.fgenre));
    panel.querySelectorAll("[data-fstudio]").forEach(b=>b.onclick=()=>setFilter(b.dataset.fstudioType,b.dataset.fstudio));
    panel.querySelectorAll("[data-fcollection]").forEach(b=>b.onclick=()=>setFilter("collection",b.dataset.fcollection));
  }else{panel.className="filterpanel";panel.innerHTML=""}
  // Ampchor-style sections above the full grid. Games lands on
  // systems first, never the flat 7,338-game grid.
  const sec=$("sections");
  const gamesLanding=view==="games"&&!libFilter&&!letter&&!gamesFlat;
  if(gamesLanding){sec.innerHTML=systemsHTML();bindSections(sec,view)}
  else if(view==="games"&&gamesFlat&&!libFilter){
    sec.innerHTML=`<div class="gamesearch"><button class="glassbtn" id="backSystems2" style="background:var(--card);color:var(--text);border-color:var(--line)">← Systems</button></div>`;
    $("backSystems2").onclick=clearFilter;
  }
  else if(view==="games"&&libFilter&&libFilter.type==="system"){
    sec.innerHTML=`${sysBanner(libFilter.value)}<div class="gamesearch">
      <button class="glassbtn" id="backSystems" style="background:var(--card);color:var(--text);border-color:var(--line)">← All systems</button>
      <input type="search" id="gameSearch" placeholder="Search ${esc(libFilter.value)} games" value="${esc(gameSearch)}">
      ${LIB.games.some(g=>g.system===libFilter.value&&g.emulator)?`<button class="glassbtn" id="sysEmu" style="background:var(--card);color:var(--text);border-color:var(--line)">Settings and buttons</button>`:""}</div>`;if($("sysEmu"))$("sysEmu").onclick=()=>esGame(LIB.games.find(g=>g.system===libFilter.value&&g.emulator));
    $("backSystems").onclick=clearFilter;
    const gs=$("gameSearch");
    gs.addEventListener("input",()=>{gameSearch=gs.value.trim().toLowerCase();shown=PAGE;
      const items=currentItems();
      $("grid").innerHTML=items.slice(0,shown).map(cardHTML).join("");
      bindCards($("grid"));
      $("gridtitle").textContent=`${libFilter.value} · ${items.length}`;
      $("empty").style.display=items.length?"none":"block";
      $("more").style.display=items.length>shown?"block":"none";moreWatch();});
  }
  else if(catPage){
    const typeLabel={genre:"Genre",studio:"Studio",network:"Network",collection:"Collection"}[libFilter.type]||"Category";
    const cbr=(libFilter.type==="studio"||libFilter.type==="network")?brandFor(libFilter.value):null;
    sec.innerHTML=`<div class="catbar">${cbr&&cbr.logo?`<img class="brandlogo${cbr.inv?" inv":""}" src="${cbr.logo}" alt="" onerror="this.remove()">`:""}<button class="glassbtn catback" id="catBack">← ${vidAll?"All shows and movies":"All "+labels[view]}</button>`+
      `<span>${typeLabel} · ${labels[view]}</span>${cbr?brandMark(cbr,libFilter.value):""}</div>`;
    $("catBack").onclick=clearFilter;
  }
  else if(isLib){sec.innerHTML=sectionsHTML(view);bindSections(sec,view)}
  else sec.innerHTML="";
  const base=view==="search"||view==="watchlist"?currentItems():isVid(view)?itemsFor(view):(LIB[view]||[]);
  const letters=new Set(base.map(i=>i.title.replace(/^the /i,"").charAt(0).toUpperCase()));
  $("rail").innerHTML="ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(L=>
    `<button data-letter="${L}" class="${letter===L?"active":""}" ${letters.has(L)?"":"disabled"}>${L}</button>`).join("");
  document.querySelectorAll("#rail button").forEach(b=>b.onclick=()=>{
    letter=letter===b.dataset.letter?"":b.dataset.letter;shown=PAGE;renderLibrary();listTop()});
  const items=currentItems(),page=items.slice(0,shown);
  const gt=$("gridtitle");
  renderDupBar();
  if(gamesLanding){gt.style.display="block";
    gt.textContent=`All systems · ${gameSystems().length} · ${LIB.games.length.toLocaleString()} games`;
    $("grid").innerHTML="";$("rail").innerHTML="";
    const noGames=!LIB.games.length,gr=(LIB.scan_report||{}).games||{};
    $("empty").style.display=noGames?"block":"none";$("more").style.display="none";
    if(noGames){gt.style.display="none";
      $("empty").innerHTML=(gr.root?[gr.error||"",...(gr.notes||[])].filter(Boolean).map(esc).join("<br>")||"No games found yet.":"Choose the folder your games are in, and Flex Media sorts them by console.")+'<br><br><button class="pillbtn" id="noGamesSet">'+(gr.root?"Check the folder":"Choose the folder")+'</button>';
      $("noGamesSet").onclick=()=>{settingsTab="libraries";go("settings")}}
    updateStatus();return;
  }
  if(isLib){gt.style.display="block";
    gt.textContent=catPage?`${items.length} ${vidAll?"title":view==="movies"?"movie":"show"}${items.length===1?"":"s"}`:
      libFilter?`${libFilter.value} · ${items.length}`:
      vidAll&&isVid(view)?`${LIB.shows.length} shows, then ${LIB.movies.length} movies`:
      isVid(view)?`${items.length} ${view==="movies"?"movies":"shows"}`:`All ${labels[view]} · ${items.length}`;
  }else gt.style.display="none";
  $("grid").innerHTML=page.map(cardHTML).join("");
  bindCards($("grid"));
  $("empty").style.display=items.length?"none":"block";
  $("empty").textContent=items.length?"":(view==="watchlist"
    ?"Your watchlist is empty. Open a movie or show and tap + to add it."
    :"Nothing found for that.");
  $("more").style.display=items.length>shown?"block":"none";
  $("more").textContent=`Show more (${(items.length-shown).toLocaleString()} left)`;moreWatch();
  updateStatus();
}
$("more").onclick=moreCards;
ipUse(ipNow(),true);ipLoad().then(()=>{if(ipNow().startsWith("own:"))ipUse(ipNow(),true);ipDraw()});

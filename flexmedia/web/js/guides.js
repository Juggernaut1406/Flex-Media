// ---- How to: a short guide for every section. Skip it, or open it again any time with the ? by the title.
const HOWTO={
 home:["Getting started",[["Point the app at your folders","Open Settings, then Libraries. Next to Movies, TV Shows, Games, Books and the rest, choose the folder where you keep them. Folders inside those folders are read too.","libraries"],["Let it scan","Save, and Flex Media reads your folders. Nothing in them is moved, renamed or deleted. After that it notices new files by itself."],["Get the artwork","In Settings, Libraries, under Missing artwork, one button finds covers, labels and disc art and keeps them on this computer.","libraries"],["Make it yours","Settings, Appearance has the themes. Settings, Sections hides the parts you don\u2019t use.","appearance"]]],
 movies:["Movies",[["Put your films in one folder","One film per file or per folder, named like \u201cThe Matrix (1999).mkv\u201d. The year in the name helps to find the right poster."],["Choose that folder","Settings, Libraries, Movies.","libraries"],["Press Play","The tape or disc comes out of its case and goes into the player first. Any key skips it, and Settings, Appearance turns it off.","appearance"],["Pick up where you left off","Half-watched films wait on the Home page. Sound and subtitle tracks are in the player."]]],
 shows:["TV Shows",[["One folder per show","Inside it, season folders or just the episodes: \u201cShow Name\\Season 01\\Show Name S01E01.mkv\u201d."],["Choose the folder that holds the shows","Settings, Libraries, TV Shows.","libraries"],["Watch","Open a show, pick an episode, and the next one follows by itself."]]],
 games:["Games",[["Install your emulators","An emulator is the program that plays a console\u2019s games. Settings, Emulators has good ones for every system, with a button to each official website. Unpack it into a folder you like.","emulators"],["One folder per console","Put your own games in folders named after the console: \u201cGames\\Super Nintendo\u201d, \u201cGames\\PlayStation\u201d. For discs, keep the .cue and .bin files together."],["Choose the Games folder","Settings, Libraries, Games.","libraries"],["Check the emulators","Settings, Emulators lists every system and the program that will play it. If one is missing, paste the place of its .exe there and save.","emulators"],["Consoles that need a system file","PlayStation, PlayStation 2, Saturn, Dreamcast and a few others need a BIOS from your own console. Put it where that emulator asks for it."],["Play","Open a game and press Play. Controllers that are switched on are found by themselves."]]],
 tv:["Live TV",[["Channels made of your own library","Turn on a channel and your films and shows are already on, like real television."],["Use the guide","See what is on now and next, and press a show to tune in."],["More channels","Settings, TV & Phone has the options for channels, and for watching on a phone or Fire Stick at home.","tv"]]],
 archive:["Internet Archive",[["Search","Films, shows and more that people have shared at archive.org. Type a title and press one to open it."],["Watch or keep","Play it right here, or save it to find it again."],["You need the internet for this","Everything else in Flex Media works without it."]]],
 music:["Music",[["Sign in once","Settings, Music has the sign-in for YouTube Music or Spotify. Without it you can still search and listen.","music"],["Find something","The box at the top searches songs, artists and albums while you are on this page."],["The bar at the bottom","Play, skip, like, and move along the song. The two buttons on the right open the lyrics and what plays next. It keeps playing on every other page."],["The three dots","By every song: play it next, put it in a playlist, start a radio from it or download it."],["Your own files","The My files tab plays music from the folder you choose in Settings, Libraries.","libraries"]]],
 musicvid:["Music Videos",[["Put them in one folder","Named like \u201cArtist - Song.mp4\u201d."],["Choose that folder","Settings, Libraries, Music Videos.","libraries"]]],
 audiobooks:["Audiobooks",[["One folder per book","With its chapters inside, in order: \u201c01.mp3\u201d, \u201c02.mp3\u201d."],["Choose the folder that holds the books","Settings, Libraries, Audiobooks.","libraries"],["Listen","It remembers your place in every book."]]],
 podcasts:["Podcasts",[["Search for a show","Type its name and open it. This needs no folder."],["Subscribe","It stays on this page with its newest episodes on top."],["Your own files","Have episodes saved already? Choose their folder in Settings, Libraries.","libraries"]]],
 books:["Comics and Books",[["Put them in one folder","CBR and CBZ for comics; EPUB, TXT and PDF for books. Folders inside are read too, as deep as they go."],["Name them like this","\u201cInvincible 001 (2003).cbr\u201d. The series, number and year find the right date and the people who made it."],["Choose that folder","Settings, Libraries, Books.","libraries"],["Turn the pages","Click the right side to go on and the left side to go back, or drag a page as slowly as you like. The arrow keys and the wheel work too. The magnifier looks closer, and F fills the screen."],["No comics yet?","Press Free classics above the shelf: old comics that are free for everyone, ready to read."]]],
 gallery:["Gallery",[["Choose your pictures folder","Settings, Libraries, Gallery. Photos and short videos both work.","libraries"],["Look around","Press a picture to see it big, then use the arrow keys."]]],
 verticals:["Verticals",[["Phone videos","Tall videos play here one after another."],["Choose their folder","Settings, Libraries, Verticals.","libraries"]]],
 watchlist:["Watchlist",[["Save something for later","Open any film, show or game and press the bookmark. It waits for you here."]]]};
function howOpen(k){
  const h=HOWTO[k]||HOWTO.home;document.getElementById("howTo")?.remove();const d=document.createElement("div"),back=document.activeElement;d.id="howTo";d.setAttribute("role","dialog");d.setAttribute("aria-label","How to: "+h[0]);let at=0;
  const draw=()=>{const [t,x,tab]=h[1][at],n=h[1].length;d.innerHTML=`<div class="howcard"><header><small>How to \u00b7 ${esc(h[0])}</small><button data-h="x" aria-label="Close">\u2715</button></header><div class="hownum">${at+1}</div><h2>${esc(t)}</h2><p>${esc(x)}</p>${tab?`<button class="glassbtn" data-h="tab">Take me there</button>`:""}<footer><span class="howdots">${h[1].map((_,i)=>`<button data-i="${i}" class="${i===at?"on":""}" aria-label="Step ${i+1}"></button>`).join("")}</span><button class="glassbtn" data-h="${at?"prev":"x"}">${at?"Back":"Skip"}</button><button class="pillbtn" data-h="${at<n-1?"next":"x"}">${at<n-1?"Next":"Done"}</button></footer></div>`;d.querySelector(".pillbtn").focus()};
  const shut=()=>{removeEventListener("keydown",key,true);d.remove();howSeen(k);if(back&&back.isConnected)back.focus({preventScroll:true})},key=e=>{if(e.key==="Escape")shut();else if(e.key==="ArrowRight"&&at<h[1].length-1){at++;draw()}else if(e.key==="ArrowLeft"&&at){at--;draw()}else return;e.preventDefault();e.stopPropagation()};
  d.onclick=e=>{const b=e.target.closest("button");if(e.target===d)return shut();if(!b)return;if(b.dataset.i){at=+b.dataset.i;return draw()}const a=b.dataset.h;if(a==="next"){at++;draw()}else if(a==="prev"){at--;draw()}else if(a==="tab"){const t=h[1][at][2];shut();settingsTab=t;go("settings")}else shut()};
  addEventListener("keydown",key,true);document.body.append(d);draw();
}
const howRead=()=>{try{return JSON.parse(localStorage.getItem("tf-how")||"[]")}catch(e){return []}};
const howSeen=k=>{const s=howRead();if(!s.includes(k)){s.push(k);localStorage.setItem("tf-how",JSON.stringify(s))}document.getElementById("howHint")?.remove()};
// the ? by the page's name, and one quiet line the first time a section is opened
function howMark(){
  const h=$("heading");if(!h)return;let b=document.getElementById("howBtn");const k=HOWTO[view]?view:null,on=k&&h.offsetParent;
  if(!on){if(b)b.remove();document.getElementById("howHint")?.remove();return}
  if(!b){b=document.createElement("button");b.id="howBtn";b.textContent="?";b.onclick=()=>howOpen(b.dataset.k)}if(b.previousElementSibling!==h)h.after(b);if(b.dataset.k!==k){b.dataset.k=k;b.title="How to: "+HOWTO[k][0];b.setAttribute("aria-label",b.title);document.getElementById("howHint")?.remove()}
  if(!howRead().includes(k)&&!howRead().includes("*")&&!document.getElementById("howHint")){const n=document.createElement("div");n.id="howHint";n.innerHTML=`<span>New here? See how <b>${esc(HOWTO[k][0])}</b> works in ${HOWTO[k][1].length} short steps.</span><button class="pillbtn" data-a="go">Show me</button><button class="glassbtn" data-a="no">No thanks</button><button class="glassbtn" data-a="off">Never ask</button>`;n.onclick=e=>{const a=e.target.dataset.a;if(a==="go")howOpen(k);else if(a==="no")howSeen(k);else if(a==="off")howSeen("*")};h.parentNode.after(n)}
}
setInterval(howMark,600);
const howAllHTML=()=>`<div class="setcard" style="grid-column:1/-1"><h2>How to</h2><p>A short guide for every part of the app. Open one whenever you like.</p><div class="howall">${Object.entries(HOWTO).map(([k,h])=>`<button class="glassbtn" data-how="${k}">${esc(h[0])}</button>`).join("")}</div></div>`;
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-how]");if(b)howOpen(b.dataset.how)});
function openBookReader(it){
  let br=document.getElementById("bookreader");
  if(!br){br=document.createElement("div");br.id="bookreader";document.body.appendChild(br)}
  br.innerHTML=`<iframe src="/api/bookfile?path=${escPath(it.path)}" title="${esc(it.title)}"></iframe>`+
    `<div class="lbtitle">${esc(it.title)}</div>`+
    `<button class="glassbtn" style="position:absolute;top:16px;right:18px">✕ Close</button>`;
  br.classList.add("open");
  const close=()=>{br.classList.remove("open");br.innerHTML=""};
  br.onclick=e=>{if(e.target===br)close()};
  br.querySelector("button").onclick=close;
}
function openLightbox(item){
  let lb=document.getElementById("lightbox");
  if(!lb){lb=document.createElement("div");lb.id="lightbox";document.body.appendChild(lb)}
  lb.innerHTML=item.is_video
    ?`<button class="glassbtn lbclose">✕ Close</button><video controls autoplay src="/stream?path=${escPath(item.path)}&t=0"></video><div class="lbtitle">${esc(item.title)}</div>`
    :`<button class="glassbtn lbclose">✕ Close</button><img src="/api/mediafile?path=${escPath(item.path)}" alt=""><div class="lbtitle">${esc(item.title)}</div>`;
  lb.classList.add("open");
  const close=()=>{lb.classList.remove("open");lb.innerHTML=""};
  lb.querySelector(".lbclose").onclick=e=>{e.stopPropagation();close()};
  lb.onclick=e=>{if(e.target===lb)close()};
}
function serviceBarHTML(){
  return `<div class="svcbar"><span class="svcbarlabel">Music services</span>
  <button class="glassbtn" data-svc="youtube" style="background:var(--card);color:var(--text);border-color:var(--line)">YouTube Music</button>
  <button class="glassbtn" data-svc="spotify" style="background:var(--card);color:var(--text);border-color:var(--line)">Spotify</button>
  <button class="glassbtn" data-svc="dawnfm" hidden style="background:var(--card);color:var(--text);border-color:var(--line)">Dawn FM</button>
  <span class="svchint">Each opens its own sign-in view \u2014 your login stays with that service, and it stays signed in on this PC.</span></div>`;
}
// Dawn FM's own window sits on top of a box on the page.
let musicTab=localStorage.getItem("tf-music-tab")||"dawn",dawnTimer=null,dawnOn="";
// Our build of Dawn FM is a page of Flex Media: the tabs, search and colours are ours.
let dawnFlex=false,dawnPage="",dawnTheme="",dawnNow={},dawnUsed=false;
const MUSIC_HERE=__MUSIC_HERE__;
// A press that doesn't get through is tried again; a player that never answers is
// closed and opened again, and then does what was asked.
let dawnAsk=0;
async function dawnSend(line){
  const mine=/^(go|search)/.test(line)?++dawnAsk:0;
  for(let i=0;i<5;i++){
    const j=await post("/api/dawn",{do:"send",line}).catch(()=>null);
    if(j&&j.ok||mine&&mine!==dawnAsk)return;
    await new Promise(r=>setTimeout(r,500));
  }
  if(mine&&$("mx")){await post("/api/dawn",{do:"again"}).catch(()=>{});mxLaunched=0;mxState="";if(line.startsWith("go "))dawnPage=line.slice(3);return}
  if(!mine||view!=="music"||dawnOn!=="ready")return;
  dawnNote("Starting your music again\u2026");await post("/api/dawn",{do:"again"}).catch(()=>{});
  if(line.startsWith("go "))dawnPage=line.slice(3);dawnOn="";dawnSync(true);
}
const MUSIC_TABS=[["home","Home"],["new","New"],["playlists","Playlists"],["artists","Artists"],["albums","Albums"],["songs","Liked songs"],["history","Recently played"],["downloads","Downloads"]];
function hexOf(v){const c=document.createElement("canvas").getContext("2d");c.fillStyle="#000";c.fillStyle=v.trim();return /^#/.test(c.fillStyle)?c.fillStyle:"#0b0b0d"}
function dawnDress(force){
  const s=getComputedStyle(document.documentElement),g=k=>hexOf(s.getPropertyValue(k));
  const bg=g("--bg"),n=parseInt(bg.slice(1),16),luma=(n>>16)*.3+(n>>8&255)*.59+(n&255)*.11;
  // its buttons have white writing: a pale accent gives way to the theme's second one
  const a=g("--accent"),v=parseInt(a.slice(1),16),pale=(v>>16)*.3+(v>>8&255)*.59+(v&255)*.11>165;
  const t=`theme ${bg} ${g("--text")} ${g("--muted")} ${pale?g("--accent2"):a} ${luma>128?"light":"dark"}`;
  if(force||t!==dawnTheme){dawnTheme=t;dawnSend(t)}
}
function musicTabsHTML(){
  return `<div class="mtabs" role="group" aria-label="Music">${MUSIC_TABS.map(([k,l])=>`<button data-mgo="${k}">${l}</button>`).join("")}<button data-mtab="files" class="${musicTab==="files"?"on":""}">My files</button>${musicTab==="dawn"?mxExHTML()+mxFmtHTML():""}</div>`;
}
function markMusicTab(){document.querySelectorAll("[data-mgo]").forEach(b=>{const on=musicTab==="dawn"&&b.dataset.mgo===dawnPage;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)})}
function wireMusicTabs(sec){
  sec.querySelectorAll("[data-mgo]").forEach(b=>b.onclick=()=>{
    dawnPage=b.dataset.mgo;$("search").value="";
    if(musicTab!=="dawn"){musicTab="dawn";localStorage.setItem("tf-music-tab","dawn");renderLibrary()}
    markMusicTab();dawnSend("go "+b.dataset.mgo);if($("mx"))mxSoon()});
  markMusicTab();
}
// What is playing, at the top of every other page.
function drawMusicNow(){
  let n=$("musicNow");const show=dawnUsed&&dawnNow.title&&!(view==="music"&&musicTab==="dawn");
  if(!show){if(n)n.classList.remove("on");return}
  if(!n){n=document.createElement("div");n.id="musicNow";n.innerHTML=`<button data-m="open" aria-label="Open Music"><img alt=""><span><b></b><i></i></span></button><button data-m="prev" aria-label="Previous song">\u23ee\ufe0e</button><button data-m="toggle" aria-label="Play or pause"></button><button data-m="next" aria-label="Next song">\u23ed\ufe0e</button><svg class="halo" aria-hidden="true"><path class="hb"/><path class="hg" pathLength="1"/><path class="hl" pathLength="1"/><path class="hd" pathLength="1"/></svg>`;
    document.querySelector(".topbar").append(n);
    n.onclick=e=>{const b=e.target.closest("button");if(!b)return;const m=b.dataset.m;if(m==="open"){musicTab="dawn";openSection("music")}else{if(m==="toggle"){dawnNow.playing=!dawnNow.playing;drawMusicNow()}dawnSend(m)}}}
  const im=n.querySelector("img");if(dawnNow.art&&im.dataset.s!==dawnNow.art){
    const url=dawnNow.art.replace(/=w\d+-h\d+/,"=w120-h120");let tries=0;im.dataset.s=dawnNow.art;im.referrerPolicy="no-referrer";im.style.visibility="hidden";
    im.onload=()=>im.style.visibility="";im.onerror=()=>{im.style.visibility="hidden";if(++tries<4)setTimeout(()=>{if(im.dataset.s===dawnNow.art){im.removeAttribute("src");im.src=url}},1500*tries)};im.src=url}
  if(!dawnNow.art){im.style.visibility="hidden";im.dataset.s=""}
  n.querySelector("b").textContent=dawnNow.title;n.querySelector("i").textContent=dawnNow.artist||"";
  n.querySelector('[data-m="toggle"]').textContent=dawnNow.playing?"\u23f8\ufe0e":"\u25b6\ufe0e";n.classList.add("on");haloTick();
}
// the glow around it is the song: it starts at the top in the middle, goes round, and is whole when the song is over
const halo={id:"",p:0,size:"",end:0};
function haloShape(n){
  const w=n.offsetWidth,h=n.offsetHeight,k=w+"x"+h;if(!w||k===halo.size)return;halo.size=k;
  const o=4,W=w+o*2,H=h+o*2,r=Math.min(H/2,(parseFloat(getComputedStyle(n).borderTopLeftRadius)||0)+o),a=(x,y)=>`A${r} ${r} 0 0 1 ${x} ${y}`,s=n.querySelector(".halo");
  s.setAttribute("viewBox",`${-o} ${-o} ${W} ${H}`);s.style.width=W+"px";s.style.height=H+"px";
  const d=`M${w/2} ${-o}H${w+o-r}${a(w+o,r-o)}V${h+o-r}${a(w+o-r,h+o)}H${r-o}${a(-o,h+o-r)}V${r-o}${a(r-o,-o)}Z`;s.querySelectorAll("path").forEach(x=>x.setAttribute("d",d));
}
function haloTick(){
  const n=$("musicNow");if(!n||!n.classList.contains("on"))return;haloShape(n);const s=n.querySelector(".halo"),d=dawnNow,id=(d.id||"")+"|"+d.title,now=Date.now();
  // the next song is on a little before this one is over (they run into each other): close the ring first
  if(id!==halo.id){const near=halo.id&&halo.p>.9;halo.id=id;if(near){halo.end=now+900;haloSet(s,1)}else halo.end=0}
  if(now<halo.end)return;
  s.classList.toggle("none",!d.dur);if(d.dur)haloSet(s,Math.max(0,Math.min(1,mxPos()/d.dur)));
  s.classList.toggle("rest",!d.playing);
}
function haloSet(s,p){
  s.classList.toggle("jump",p<halo.p||p-halo.p>.04&&p<1);halo.p=p;s.style.setProperty("--p",p.toFixed(5));s.classList.toggle("full",p>=.9985);
}
setInterval(haloTick,250);
setInterval(async()=>{if(!dawnUsed||dawnTimer||mxTimer)return;const j=await post("/api/dawn",{do:"state"}).catch(()=>null);if(!j)return;if(!j.on){dawnUsed=false;dawnNow={}}else dawnNow=j.now||{};drawMusicNow()},2500);
const dawnHTML=()=>`<div class="dawn-host${MUSIC_HERE?" flex":""}" id="dawnHost"><div class="dawn-note" id="dawnNote" role="status">${MUSIC_HERE?"Opening your music settings\u2026":"Opening Dawn FM\u2026"}</div></div>${MUSIC_HERE?"":`
  <p class="guide-credit dawn-credit">Dawn FM is made by <button data-url="dawn">wenujacodes and contributors</button> (free, GPL-3.0). It is its own app; your sign-ins stay with it.</p>`}`;
function dawnBox(){
  const h=$("dawnHost");if(!h)return null;
  const top=h.getBoundingClientRect().top+window.scrollY;
  h.style.height=Math.max(380,innerHeight-top-(MUSIC_HERE&&view==="music"?10:58))+"px";
  const r=h.getBoundingClientRect(),d=devicePixelRatio||1;
  if(r.width<50)return null;
  return {x:Math.round(r.left*d),y:Math.round(r.top*d),w:Math.round(r.width*d),h:Math.round(r.height*d)};
}
function dawnNote(html){const n=$("dawnNote");if(n&&n.dataset.t!==html){n.dataset.t=html;n.innerHTML=html;
  const o=$("dawnOpen");if(o)o.onclick=()=>dawnSync(true);
  const g=$("dawnGet");if(g)g.onclick=async()=>{g.disabled=true;await post("/api/dawn",{do:"get"}).catch(()=>{});dawnSync()}}}
let dawnBusy=false,dawnAgain=null;
async function dawnSync(launch){
  if(dawnBusy){dawnAgain=dawnAgain||!!launch;return}
  dawnBusy=true;
  try{await dawnSyncNow(launch)}finally{dawnBusy=false}
  if(dawnAgain!==null){const l=dawnAgain;dawnAgain=null;dawnSync(l)}
}
async function dawnAhead(){
  const here=()=>view==="settings"&&!!$("dawnHost")&&!!dawnTimer;let asked=0;
  for(const t0=performance.now();here()&&performance.now()-t0<25000;){
    const j=await fetch("/api/music?launch=1").then(r=>r.json()).catch(()=>null);if(!here())return false;
    if(j&&(j.state==="other"||j.state==="missing"))return true;
    if(j&&j.state==="ready"){dawnNow=j.now||{};if(dawnNow.page==="settings"){await new Promise(r=>setTimeout(r,asked?260:60));return here()}
      if(performance.now()-asked>1500){asked=performance.now();dawnDress(true);post("/api/dawn",{do:"send",line:"go settings"}).catch(()=>{})}}
    await new Promise(r=>setTimeout(r,120))}
  return here();
}
async function dawnSyncNow(launch){
  const box=dawnBox(),busy=$("playerOverlay").classList.contains("open");
  if(!box||busy){if(dawnOn==="ready"){dawnOn="";post("/api/dawn",{do:"hide"}).catch(()=>{})}return}
  // in Settings the player comes into sight only once it is on its settings: nothing else of it is ever seen
  if(MUSIC_HERE&&view==="settings"&&dawnOn!=="ready"&&!await dawnAhead())return;
  let j=null;try{j=await post("/api/dawn",Object.assign({do:"dock",launch:!!launch},box))}catch(e){}
  if(!$("dawnHost")){post("/api/dawn",{do:"hide"}).catch(()=>{});return}
  if(!dawnTimer){post("/api/dawn",{do:"hide"}).catch(()=>{});return}
  const st=j&&j.state||"error",was=dawnOn;dawnOn=st;
  if(st==="ready"&&j.flex){
    const first=!dawnFlex||was!=="ready";dawnFlex=dawnUsed=true;dawnNow=j.now||{};
    if(first){dawnDress(true);if(view==="music")dawnSend("go "+(dawnPage&&dawnPage!=="search"&&dawnPage!=="settings"?dawnPage:"home"))}else dawnDress();
    if(view==="music"&&!first&&dawnNow.page!==undefined&&Date.now()-(dawnSync.at||0)>900){dawnPage=dawnNow.page;markMusicTab()}
    $("dawnHost").classList.add("flex");
  }
  if(st==="ready"){dawnNote("");if(!MUSIC_HERE&&was!=="ready"&&view==="settings")setTimeout(()=>post("/api/dawn",{do:"settings"}).catch(()=>{}),500)}
  else if(st==="starting")dawnNote(MUSIC_HERE?"Opening your music settings\u2026":"Opening Dawn FM\u2026");
  else if(st==="missing")dawnNote(`<b>Dawn FM isn\u2019t on this PC yet</b><p>It plays YouTube Music and Spotify, right here on this page. Sign in with your own account once it\u2019s installed.</p>${j.get?`<p>${esc(j.get)}</p>`:`<button class="pillbtn" id="dawnGet">Get Dawn FM</button>`}`);
  else if(st==="other"){dawnNote(`<b>Dawn FM is open in its own window</b><p>Close it to use your music here. You stay signed in.</p><button class="pillbtn" id="dawnOther">Close it and carry on</button>`);
    const o=$("dawnOther");if(o)o.onclick=async()=>{o.disabled=true;await post("/api/dawn",{do:"closeother"}).catch(()=>{});setTimeout(()=>dawnSync(true),1500)}}
  else if(st==="closed")dawnNote(`<b>${MUSIC_HERE?"The music player is closed":"Dawn FM is closed"}</b><button class="pillbtn" id="dawnOpen">${MUSIC_HERE?"Open it":"Open Dawn FM"}</button>`);
  else dawnNote(`<b>${MUSIC_HERE?"Your music settings":"Dawn FM"} can\u2019t be shown here right now</b><button class="pillbtn" id="dawnOpen">Try again</button>`);
}
function dawnStart(){
  // Only the page on screen may hold the box.
  const here=view==="settings"?$("dawnSet"):$("sections");
  document.querySelectorAll(".dawn-host,.dawn-credit").forEach(e=>{if(!here.contains(e))e.remove()});
  clearInterval(dawnTimer);document.documentElement.classList.add("dawn-on");window.scrollTo(0,0);
  document.querySelectorAll('.dawn-credit [data-url="dawn"]').forEach(b=>b.onclick=()=>window.open("https://github.com/wenujacodes/DawnFM"));
  dawnSync(true);dawnTimer=setInterval(()=>{if($("dawnHost"))dawnSync();else dawnStop()},700);
}
function dawnStop(){
  clearInterval(dawnTimer);dawnTimer=null;document.documentElement.classList.remove("dawn-on");
  if(dawnOn){dawnOn="";post("/api/dawn",{do:"hide"}).catch(()=>{})}
}
addEventListener("resize",()=>{if(dawnTimer)dawnSync()});

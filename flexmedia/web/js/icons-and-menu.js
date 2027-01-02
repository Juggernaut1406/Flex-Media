// ---- icon packs for the menu: the ones here (Lucide, Phosphor, Pixelarticons and Fluent Emoji, all free to use)
// and packs people add themselves. An icon a pack does not have keeps the classic one.
const IP_CLASSIC={...ICONS},IP_LIST=[["classic","Classic"],["lines","Clean lines","lines"],["solid","Solid","solid"],["duo","Two-tone","duo"],["tiles","Color tiles","solid"],["neon","Neon","lines"],["emoji","3D","emoji"],["pixel","Pixel","pixel"],
  ["tickets","Movie tickets","ming"],["gold","Gold","boot"],["chrome","Chrome","ion"],["glass","Glass","material"],["bubbles","Bubbles","solar"],["sticker","Stickers","emojif"],
  ["handc","Hand drawn color","handc"],["hand","Hand drawn","hand"],["plump","Plump","plump"],["sharpc","Sharp color","sharpc"],["quest","Quest","quest"],["ink","Ink","emojib"],["emojit","Twitter emoji","emojit"],["emojin","Google emoji","emojin"],["emojif","Flat emoji","emojif"],
  ["ming","Soft solid","ming"],["material","Material","material"],["sharp","Sharp","sharp"],["fluent","Windows","fluent"],["boot","Bootstrap","boot"],["ion","Smooth","ion"],["solar","Solar","solar"],["solarl","Solar lines","solarl"],["broken","Broken lines","broken"],["bold","Bold lines","bold"],["round","Rounded lines","round"],["huge","Modern lines","huge"],["fine","Fine lines","fine"],["hair","Hairline","hair"]];
// most of them wait in a file of their own, asked for when one is in use or the list of packs is open
let ipMore=null;const ipGet=()=>ipMore||(ipMore=fetch("/icons.json").then(r=>r.ok?r.json():Promise.reject()).then(j=>{Object.assign(IP_ART,j);return true}).catch(()=>{ipMore=null;return false})),ipHere=id=>{const p=IP_LIST.find(p=>p[0]===id);return !p||!p[2]||!!IP_ART[p[2]]};
let ipOwn=[];
const ipNow=()=>localStorage.getItem("tf-icons")||"classic";
function ipIcon(pack,k){
  const own=ipOwn.find(p=>"own:"+p.id===pack),b=IP_LIST.find(p=>p[0]===pack);
  const src=own?own.icons[k]:b&&b[2]?(IP_ART[b[2]]||{})[k]:"";
  if(!src)return IP_CLASSIC[k];
  return `<span class="navicon ${k} ip">${src[0]==="<"?src:`<img src="${esc(src)}" alt="">`}</span>`;
}
function ipUse(pack,quiet){
  if(!IP_LIST.some(p=>p[0]===pack)&&!ipOwn.some(p=>"own:"+p.id===pack))pack="classic";
  if(conThemed()){if(!quiet)localStorage.setItem("tf-icons",pack);return} // a console wears its own
  if(!ipHere(pack)){if(!quiet)localStorage.setItem("tf-icons",pack);ipGet().then(ok=>{if(ok&&ipNow()===pack)ipUse(pack,true)});return}
  Object.keys(IP_CLASSIC).forEach(k=>ICONS[k]=ipIcon(pack,k));document.documentElement.dataset.ip=pack.startsWith("own:")?"own":pack;
  if(!quiet){localStorage.setItem("tf-icons",pack)}
  if($("navScroll"))renderNav();
}
async function ipLoad(){try{const j=await (await fetch("/api/iconpacks")).json();if(j.ok)ipOwn=j.packs}catch(e){}}
function ipDraw(){
  const h=$("iconPacks");if(!h)return;if(conThemed()){const th=document.documentElement.dataset.theme;h.innerHTML=`<div class="ipown">${Object.keys(IP_CLASSIC).map(k=>conIc.full(th,k)).join("")}</div><p>This console has icons of its own. To choose an icon pack, pick one of the themes at the top first.</p>`;return}
  const now=ipNow(),show=["home","movies","vstore","games","music","settings"];if(!IP_ART.hair)ipGet().then(ok=>{if(ok&&$("iconPacks"))ipDraw()});
  const all=IP_LIST.map(p=>[p[0],p[1]]).concat(ipOwn.map(p=>["own:"+p.id,p.name]));
  h.innerHTML=`<div class="ipgrid">${all.map(([id,n])=>`<div class="ipk" data-ip="${id.startsWith("own:")?"own":id}"><button data-pack="${esc(id)}" class="${id===now?"on":""}" aria-pressed="${id===now}"><span class="iprow">${show.map(k=>ipIcon(id,k)).join("")}</span><b>${esc(n)}</b></button>${id.startsWith("own:")?`<button class="ipx" data-ipdel="${esc(id.slice(4))}" aria-label="Remove ${esc(n)}" title="Remove">\u2715</button>`:""}</div>`).join("")}</div>
    <div class="setbtns"><button id="ipAdd">Add an icon pack</button><input type="file" id="ipFile" multiple accept=".zip,.svg,.png,.webp,.jpg,.jpeg" hidden></div>
    <p>Pick a .zip or a handful of pictures (SVG, PNG, WebP or JPG). Name them after the menu: home, live tv, movies, tv shows, video store, games, archive, music, music videos, audiobooks, podcasts, books, gallery, verticals, watchlist, settings.</p>`;
  h.querySelectorAll("[data-pack]").forEach(b=>b.onclick=()=>{ipUse(b.dataset.pack);ipDraw()});
  h.querySelectorAll("[data-ipdel]").forEach(b=>b.onclick=async()=>{const p=ipOwn.find(x=>x.id===b.dataset.ipdel);if(!confirm(`Move the icon pack \u201c${p.name}\u201d to the Recycle Bin?`))return;const j=await post("/api/iconpacks",{remove:p.id}).catch(()=>null);if(!j||!j.ok){toast("Could not remove that pack");return}ipOwn=j.packs;if(ipNow()==="own:"+p.id)ipUse("classic");ipDraw()});
  $("ipAdd").onclick=()=>$("ipFile").click();
  $("ipFile").onchange=async e=>{const fs=[...e.target.files];if(!fs.length)return;
    if(fs.reduce((a,f)=>a+f.size,0)>20e6){toast("That pack is too big. Keep it under 20 MB.");return}
    $("ipAdd").disabled=true;const read=f=>new Promise((r,x)=>{const q=new FileReader();q.onload=()=>r({name:f.name,data:String(q.result).split(",")[1]||""});q.onerror=x;q.readAsDataURL(f)});
    const zip=fs.find(f=>/\.zip$/i.test(f.name)),name=(zip?zip.name.replace(/\.zip$/i,""):prompt("Name this icon pack","My icons"))||"My icons";
    let j=null;try{j=await post("/api/iconpacks",{name,files:await Promise.all((zip?[zip]:fs).map(read))})}catch(e){}
    if(!j||!j.ok){toast((j&&j.error)||"Could not add that pack.");if($("ipAdd"))$("ipAdd").disabled=false;return}
    ipOwn=j.packs;ipUse("own:"+j.added);ipDraw();toast(`Added \u201c${name}\u201d: ${j.count} of 16 icons`)};
}
function renderNav(){
  const counts={movies:LIB.movies.length,shows:LIB.shows.length,games:LIB.games.length,music:(LIB.music||[]).length,musicvid:(LIB.music_videos||[]).length,audiobooks:(LIB.audiobooks||[]).length,podcasts:(LIB.podcasts||[]).length,books:(LIB.books||[]).length,gallery:(LIB.gallery||[]).length,verticals:(LIB.verticals||[]).length,watchlist:watchlist.length};
  let html="",top="",libHead=false,listHead=false;
  NAV.forEach(([k,label])=>{
    if(k==="settings"||!sectionOn(k))return;
    if(["tv","movies","shows","games","archive","music","musicvid","audiobooks","podcasts","books","gallery","verticals"].includes(k)&&!libHead){top+=`<h4 style="margin-top:10px">Libraries</h4>`;libHead=true}
    if(k==="watchlist"&&!listHead){html+=`<h4 style="margin-top:10px">Your lists</h4>`;listHead=true}
    const row=`<button data-view="${k}" data-name="${label}" class="${view===k?"active":""}">${ICONS[k]}${label}`+
      (counts[k]?`<span class="count">${counts[k].toLocaleString()}</span>`:"")+`</button>`;
    if(k==="home")top+=row;else html+=row;
    if(k==="shows"&&vsFile(eboxHave)&&(LIB.movies.length||LIB.shows.length))html+=`<button data-view="vstore" data-name="Video Store">${ICONS.vstore}Video Store</button>`;
  });
  const nv=$("nav");
  if(!$("navScroll"))nv.innerHTML=`<div id="navTop"></div><div id="navScroll"></div>`;
  $("navTop").innerHTML=top;$("navScroll").innerHTML=html;
  document.querySelectorAll("#nav button").forEach(b=>b.onclick=()=>b.dataset.view==="vstore"?VStore.open():goSoft(b.dataset.view,()=>openSection(b.dataset.view)));
  const ss=$("sideSettings");
  if(ss){ss.innerHTML=ICONS.settings+"Settings";ss.classList.toggle("active",view==="settings");ss.onclick=()=>goSoft("settings");ss.dataset.name="Settings";}
  const sf=$("sideFold");if(sf)sf.onclick=()=>sideFold(!document.documentElement.classList.contains("side-mini"));
  sideFold(localStorage.getItem("tf-side")==="mini",true);
  requestAnimationFrame(updateNavFade);
  navPill();
  consoleLook();
}
function updateNavFade(){
  const navEl=$("navScroll");if(!navEl)return;
  if(!navEl._fadeBound){navEl._fadeBound=1;
    navEl.addEventListener("scroll",()=>{navPill(true);requestAnimationFrame(updateNavFade)});
    window.addEventListener("resize",()=>requestAnimationFrame(()=>{navPill(true);updateNavFade()}));}
  const t=$("navFadeT"),b=$("navFadeB");if(!t||!b)return;
  t.style.top=navEl.offsetTop+"px";
  const more=navEl.scrollHeight-navEl.clientHeight>4;
  t.classList.toggle("on",more&&navEl.scrollTop>4);
  b.classList.toggle("on",more&&navEl.scrollTop<navEl.scrollHeight-navEl.clientHeight-4);
}
/* ---- remember your place ----
   Every page keeps its scroll spot (and side-scrolling rows, "show more" and
   letter) while the app is open. leavePlace() runs before a page changes,
   landPlace() after the new one is drawn. */
const PLACES=new Map(),LASTIN={};
let placeNow=null,placeBack=null,placeTurn=0,detailFrom=null;
function placeState(){return {view,vidAll:vidAll&&isVid(view),libFilter,gamesFlat,groupSel,ia:iaItem?iaItem.id||iaItem.title:""}}
function placeKey(p){
  if(["detail","tv","settings"].includes(p.view))return null;
  if(p.view==="search")return "search|"+$("search").value.trim().toLowerCase();
  if(p.view==="archive")return "archive|"+p.ia;
  const g=p.groupSel&&p.groupSel.view===p.view?p.groupSel.name||p.groupSel.id:"";
  return [p.vidAll?"allvideos":p.view,p.libFilter?p.libFilter.type+":"+p.libFilter.value:"",p.view==="games"&&p.gamesFlat?"flat":"",g].join("|");
}
function placeRows(){return [...document.querySelectorAll(".view.on .row")]}
function leavePlace(item){
  if(!placeNow)return;
  // the words in the search box may have changed since the page was opened
  const key=placeNow.state.view==="search"?placeKey(placeNow.state):placeNow.key;
  PLACES.delete(key);PLACES.set(key,placeSpot(item));
  LASTIN[placeNow.state.view]=placeNow.state;
  placeNow=null;placeKeep();
}
// Where one is: the tile that was opened, or the first whole one on the screen, and how high it stands. A distance from
// the top alone goes wrong as soon as something above it changes its height.
const PLACE_TILE=".card[data-id],.systile[data-system]",placeName=e=>e.dataset.id||e.dataset.system;
const placeAt=e=>{let y=0;for(let x=e;x;x=x.offsetParent)y+=x.offsetTop;return y};
function placeSpot(item){
  const all=[...document.querySelectorAll(".view.on :is(.card[data-id],.systile[data-system])")],on=e=>{const r=e.getBoundingClientRect();return r.width&&r.top>90&&r.top<innerHeight-60};
  const e=window.scrollY<60?null:(item&&all.find(c=>c.dataset.id===item&&on(c)))||all.find(on),n=e&&placeName(e);
  return {y:window.scrollY,tile:e?{n,i:all.filter(c=>placeName(c)===n).indexOf(e),top:Math.round(placeAt(e)-window.scrollY),tall:innerHeight}:null,
    rows:placeRows().map(r=>r.scrollLeft),shown,letter,gameSearch:placeNow&&placeNow.state.view==="games"?gameSearch:"",sort,item:item||null};
}
// Kept for the next time the app is opened as well; Home then starts at its top.
function placeKeep(){
  try{const here=placeNow&&[placeNow.key,placeSpot()],m=new Map([...PLACES].slice(-60));if(here){m.delete(here[0]);m.set(...here)}
    localStorage.setItem("tf-places",JSON.stringify({p:[...m].filter(([k])=>!/^(home|search)\|/.test(k)),l:here?{...LASTIN,[placeNow.state.view]:placeNow.state}:LASTIN}))}catch(e){}
}
try{const j=JSON.parse(localStorage.getItem("tf-places"))||{};(j.p||[]).forEach(([k,s])=>PLACES.set(k,s));Object.assign(LASTIN,j.l||{});delete LASTIN.home;delete LASTIN.search}catch(e){}
if("scrollRestoration" in history)history.scrollRestoration="manual";
addEventListener("pagehide",placeKeep);let placeT=0;addEventListener("scroll",()=>{clearTimeout(placeT);placeT=setTimeout(()=>{if(placeNow)placeKeep()},700)},{passive:true});
// Puts the page where it was and holds it there while pictures above still come in, until a hand moves it. A wheel
// that was still rolling when the page changed does not count: it belongs to the page before.
let placeHand=0,placeHeld=0;
for(const k of ["wheel","touchstart","pointerdown","keydown"])addEventListener(k,()=>{placeHand=performance.now()},{passive:true,capture:true});
function placeScroll(s,here){ // here: the same page drawn again, so nothing is rolling on from another one
  const same=s&&(s.sort===sort||view==="home"||view==="archive"),me=++placeHeld,t0=performance.now(),key=placeNow&&placeNow.key,end=same&&s.y>0?2200:700,late=here?0:350;let e=null,was=null;
  const tile=()=>e&&e.isConnected?e:e=same&&s.tile?[...document.querySelectorAll(".view.on :is(.card[data-id],.systile[data-system])")].filter(c=>placeName(c)===s.tile.n)[s.tile.i]||null:null;
  const look=()=>{const c=tile();return [window.scrollY,c&&c.offsetHeight?placeAt(c):-1,document.documentElement.scrollHeight]};
  const put=n=>{const h=n[1]<0?0:e.offsetHeight,y=h?Math.round(n[1]-(innerHeight<s.tile.tall?Math.min(s.tile.top,Math.max(100,innerHeight-Math.min(h,innerHeight*.5)-40)):s.tile.top)):same?s.y:0;if(Math.abs(window.scrollY-y)>1)window.scrollTo({top:y,behavior:"instant"});was=look()};
  put(look());if(s)placeRows().forEach((r,i)=>{if(s.rows[i])r.scrollTo({left:s.rows[i],behavior:"instant"})});
  const hold=()=>{const now=performance.now()-t0;if(me!==placeHeld||now>end||placeHand>t0+late||(placeNow&&placeNow.key)!==key)return;const n=look();
    // it moved though nothing on it changed: that was the one who sits here
    if(Math.abs(n[0]-was[0])>1&&n[1]===was[1]&&n[2]===was[2]&&now>late)return;
    if(n.some((v,i)=>v!==was[i]))put(n);requestAnimationFrame(hold)};requestAnimationFrame(hold);
}
function landPlace(){
  const st=placeState(),key=placeKey(st);
  placeTurn++;
  if(!key){placeNow=null;placeHeld++;window.scrollTo({top:0,behavior:"instant"});return null}
  placeNow={key,state:st};
  let s=PLACES.get(key);
  // picked fresh rather than gone back to: a search or letter is not put back
  if(s&&(s.letter!==letter||view==="games"&&(s.gameSearch||"")!==gameSearch))s=null;
  placeScroll(s);
  if(s&&s.item){const c=[...document.querySelectorAll(".view.on .card")].find(c=>c.dataset.id===s.item);if(c){c.classList.add("washere");setTimeout(()=>c.classList.remove("washere"),1800)}}
  return s;
}
// A letter, another order or a filter: the list starts anew, so show where it starts.
function listTop(){const g=$("gridtitle");if(!g||!g.offsetWidth)return;const y=g.getBoundingClientRect().top+window.scrollY-110;placeHeld++;if(window.scrollY>y)window.scrollTo({top:Math.max(0,y),behavior:"instant"})}
// Go back to a page exactly as it was left.
function backTo(p){
  leavePlace();
  if(!sectionOn(p.view)&&p.view!=="search"){go("home");return}
  libFilter=p.libFilter;groupSel=p.groupSel;gamesFlat=p.gamesFlat;vidAll=!!p.vidAll;
  const s=PLACES.get(placeKey(p));
  placeBack=s||{};
  go(p.view,true);
}
// The menu: back to where you were in that library, or, when you are already
// there, up to its first page.
function openSection(next){
  const p=LASTIN[next];
  if(view!==next&&p&&(p.libFilter||p.gamesFlat||p.groupSel||PLACES.get(placeKey(p)))){backTo(p);return}
  if(view===next){leavePlace();groupSel=null;gameSearch="";libFilter=null;vidAll=false;
    if(next==="archive")iaItem=null;
    PLACES.delete(placeKey({view:next,libFilter:null,gamesFlat:false,groupSel:null,ia:""}))}
  else vidAll=false;
  go(next);
}
function openGroup(sel){leavePlace();groupSel=sel;renderLibrary();landPlace()}
function leaveDetail(item){
  if(detailFrom){backTo(detailFrom);return}
  if(item.kind==="game"&&item.system)setFilter("system",item.system,"games");
  else go(item.kind==="movie"?"movies":item.kind==="show"?"shows":"games");
}
let winFull=false;   // the app window itself is full screen
function leaveFull(){
  if(dawnTimer)dawnStop();
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  if(winFull){winFull=false;post("/api/window/fullscreen",{on:false}).catch(()=>{})}
}
// Pages slide the way you are going in the menu; opening a title moves in,
// going back moves out. The first covers ease in one after another.
let motionTimer=null;
function pageMotion(from,to){
  const at=k=>NAV.findIndex(([n])=>n===k),r=document.documentElement;
  const way=to==="detail"?"in":from==="detail"?"out":at(to)===at(from)?"same":at(to)>at(from)?"down":"up";
  r.dataset.way=way;r.classList.add("moving");
  clearTimeout(motionTimer);motionTimer=setTimeout(()=>r.classList.remove("moving"),1100);
}
// One highlight that glides between the menu's items.
function navPill(jump){
  const nav=$("nav");if(!nav||!$("navScroll"))return;
  let p=$("navPill");if(!p){p=document.createElement("i");p.id="navPill";nav.prepend(p);jump=true}
  const b=nav.querySelector("button.active");
  if(!b){p.style.opacity=0;return}
  if(!b.classList.contains("pilled")){
    const c=getComputedStyle(b);p.style.background=c.background;p.style.borderColor=c.borderTopColor;p.style.boxShadow=c.boxShadow;b.classList.add("pilled")}
  const n=nav.getBoundingClientRect(),r=b.getBoundingClientRect();
  if(jump||p.style.opacity==="0")p.style.transition="none";
  p.style.opacity=1;p.style.width=r.width+"px";p.style.height=r.height+"px";p.style.transform=`translate(${r.left-n.left}px,${r.top-n.top}px)`;
  // under the edge of the scrolling part it is cut off like the row itself
  const s=$("navScroll").getBoundingClientRect(),inS=$("navScroll").contains(b);
  p.style.clipPath=inS?`inset(${Math.max(0,s.top-r.top)}px 0 ${Math.max(0,r.bottom-s.bottom)}px 0)`:"none";
  if(p.style.transition==="none"){void p.offsetWidth;p.style.transition=""}
}
function go(next,keepFilter){
  leaveFull();
  leavePlace();
  if(next!=="settings"&&next!=="detail"&&next!=="search"&&!sectionOn(next)){
    next=NAV.map(([k])=>k).find(k=>k!=="settings"&&sectionOn(k))||"settings";
  }
  if(view==="tv"&&next!=="tv")stopTV();
  if(next!=="detail"){stopDetailPreview();gameTopOff()}
  stopPreview();
  pageMotion(view,next);
  if((view==="music")!==(next==="music")&&next!=="search")$("search").value="";
  $("search").placeholder=next==="music"&&MUSIC_HERE&&musicTab==="dawn"?"Search songs, artists and albums":"Search your library";
  setTimeout(drawMusicNow,0);if(abAt)artBackHide(250);
  if(next!==view||next==="detail")reelStop();
  view=next; letter=""; shown=PAGE;
  if(next!=="games")gamesFlat=false;
  if(!keepFilter&&(next==="movies"||next==="shows"||next==="games"))libFilter=null;
  if(placeBack){letter=placeBack.letter||"";shown=placeBack.shown||shown;gameSearch=placeBack.gameSearch||"";placeBack=null}
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("on"));
  const section={home:"view-home",movies:"view-library",shows:"view-library",games:"view-library",
    music:"view-library",musicvid:"view-library",audiobooks:"view-library",podcasts:"view-library",
    books:"view-library",gallery:"view-library",verticals:"view-library",
    watchlist:"view-library",search:"view-library",detail:"view-detail",archive:"view-archive",tv:"view-tv",settings:"view-settings"}[next];
  const sec=$(section);sec.classList.remove("on");
  if(section==="view-library"){$("sections").innerHTML="";$("grid").innerHTML=""}
  void sec.offsetWidth;sec.classList.add("on");
  renderNav();
  if(next==="home"){
    // drawn once the TV guide has answered; until then the old page is still there
    const s=landPlace(),turn=placeTurn;
    const t0=performance.now();renderHome().then(()=>{if(turn===placeTurn&&s&&placeHand<t0+220)placeScroll(s)});
    return;
  }
  if(next==="settings")renderSettings();
  else if(next==="tv")enterTV();
  else if(next==="archive")renderArchive();
  else if(next!=="detail")renderLibrary();
  landPlace();
}
// The title's own lettering. own: it already says the whole title; otherwise the rest is written under it.
const LOGOS=[[/star wars.*(phantom menace|episode i\b)/,"sw1",1],[/star wars.*(attack of the clones|episode ii\b)/,"sw2",1],[/star wars.*(revenge of the sith|episode iii\b)/,"sw3",1],[/^star wars$|star wars.*(new hope|episode iv\b)/,"sw4",1],[/empire strikes back/,"sw5",1],[/return of the jedi/,"sw6",1],
 [/my hero academia.*two heroes/,"mha-two",1],[/my hero academia.*heroes rising/,"mha-rising",1],[/my hero academia.*world heroes/,"mha-world",1],[/^my hero academia/,"mha"],
 [/pokemon.*(the first movie|mewtwo strikes back)/,"pk1",1],[/pokemon.*(the movie$|movie 2000|power of one)/,"pk2",1],[/pokemon 3\b|spell of the unown/,"pk3",1],[/pokemon.*i choose you/,"pk20",1],[/pokemon generations/,"pkgen",1],[/pokemon chronicles/,"pkchr",1],[/^pokemon/,"pokemon"],
 [/^super dragon ball heroes/,"heroes",1],[/dragon ball.*super hero\b/,"superhero",1],[/dragon ball super.*beerus/,"beerus",1],[/dragon ball.*daima/,"daima",1],[/dragon ball z kai|dragon ball kai/,"kai",1],[/dragon ball gt/,"dbgt"],[/dragon ball super(?! saiyan)|dragon ball z - movie 16/,"dbs"],[/dragon ball z/,"dbz"],[/^dragon ball/,"db"],
 [/invincible/,"invincible",1],[/edgerunners/,"edgerunners",1],[/^rick and morty/,"rickmorty",1],[/^hajime no ippo/,"ippo"],[/animatrix/,"animatrix",1],[/boondocks/,"boondocks",1],[/^lean on me/,"leanonme",1],[/^final fantasy vii/,"ff7"]];
function logoOf(title){
  const t=String(title||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/:/g," -").replace(/\s*\(?\b(19|20)\d\d\)?$/,"").replace(/\s+/g," ").trim();
  const L=LOGOS.find(l=>l[0].test(t));if(!L)return null;
  return {src:"/logo/"+L[1],rest:L[2]?"":String(title).replace(/^(dragon ball( gt| super(?! saiyan)| z)?|pok[eé]mon|my hero academia|hajime no ippo|final fantasy vii)\s*[-:,]?\s*(movie \d+ - |special \d+\w? - )?/i,"").trim()};
}
function logoHTML(title){
  const l=logoOf(title);if(!l)return `<span class="lt">${esc(title)}</span>`;
  return `<img class="ll" src="${l.src}" alt="${esc(title)}" onerror="const p=this.parentNode;p.innerHTML='';const s=document.createElement('span');s.className='lt';s.textContent=this.alt;p.appendChild(s)">`+(l.rest?`<small class="lr">${esc(l.rest)}</small>`:"");
}

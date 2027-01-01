// ---- the top of Home, Movies, TV Shows and Games. Silent seconds of the film, or of the game being
// played, fill the page behind its name. Which ones come up is different on every visit.
const reelRnd=l=>{const a=[...l];for(let i=a.length;i>1;){const j=Math.floor(Math.random()*i--);[a[i],a[j]]=[a[j],a[i]]}return a};
const reelSeen=id=>{let l=[];try{l=JSON.parse(localStorage.getItem("tf-reelseen")||"[]")}catch(e){}if(id){l=[id,...l.filter(x=>x!==id)].slice(0,24);localStorage.setItem("tf-reelseen",JSON.stringify(l))}return l};
let reel=null;
const clipsOn=()=>localStorage.getItem("tf-reelclips")!=="0"&&!matchMedia("(prefers-reduced-motion:reduce)").matches;
function reelPlay(kind,item){
  if(kind==="game")return playGame(item);
  if(kind==="show"){const e=(item.episodes||[])[0]||{};if(!e.path)return openDetail(item.id);
    return watch(item,()=>playInWindow(e.path,item.title,0,{id:item.id,kind:"show",title:item.title,subtitle:"Series · S1 E1",badge:item.network||item.studio||"",path:e.path}))}
  watch(item,()=>playInWindow(item.path,item.title,0,{id:item.id,kind:"movie",title:item.title,subtitle:[item.year,item.collection].filter(Boolean).join(" · "),badge:item.network||item.studio||"",path:item.path}));
}
function reelPick(kind){
  // anything; what was on lately waits for its turn
  const seen=new Set(reelSeen()),mix=(l,n)=>{const a=reelRnd(l);return [...a.filter(x=>!seen.has(x.id)),...a.filter(x=>seen.has(x.id))].slice(0,n)};
  const real=m=>!/Extras$/.test(m.collection||"")&&+m.size>2e8&&!/interview|trailer|tv spot|textless|commercial/i.test(m.title),
    films=()=>{const l=LIB.movies.filter(real);return l.length?l:LIB.movies};
  if(kind==="movies")return mix(films(),8).map(item=>({kind:"movie",item}));
  if(kind==="shows")return mix(LIB.shows,8).map(item=>({kind:"show",item}));
  return reelRnd([...(sectionOn("shows")?mix(LIB.shows,4):[]).map(item=>({kind:"show",item})),...(sectionOn("movies")?mix(films(),4):[]).map(item=>({kind:"movie",item}))]);
}
// a logo without the empty space around it, so that it starts where the words start
function reelTrim(im){
  try{const w=im.naturalWidth,h=im.naturalHeight,c=document.createElement("canvas"),x=c.getContext("2d",{willReadFrequently:true});c.width=w;c.height=h;x.drawImage(im,0,0);
    const d=x.getImageData(0,0,w,h).data;let a=w,b=h,e=0,f=0;for(let i=3,n=0;i<d.length;i+=4,n++)if(d[i]>24){const X=n%w,Y=(n-X)/w;if(X<a)a=X;if(X>e)e=X;if(Y<b)b=Y;if(Y>f)f=Y}
    if(e<=a||f<=b)return im;const o=document.createElement("canvas");o.width=e-a+1;o.height=f-b+1;o.getContext("2d").drawImage(c,-a,-b);o.className="ll";o.setAttribute("role","img");o.setAttribute("aria-label",im.alt);return o}catch(_){return im}
}
// the clips still to come are fetched one by one while the first one plays; a game without any is passed over
async function reelAhead(R){
  if(R.ahead)return;R.ahead=true;
  for(const x of R.items.slice(1)){if(R.dead)return;const d=await fetch("/api/game-preview?id="+x.item.id).then(r=>r.json()).catch(()=>null);if(d&&d.ok&&!d.video)x.none=true}
}
function reelStop(){
  if(!reel)return;const R=reel;reel=null;R.dead=true;clearInterval(R.tick);
  const a=$("amb");if(a){a.classList.remove("on");a.querySelectorAll("video").forEach(reelDrop);setTimeout(()=>{if(!reel)a.innerHTML=""},700)}
  if(R.host){R.host.innerHTML="";R.host._key=""}
}
function reelDrop(v){try{v.pause();v.removeAttribute("src");v.load()}catch(e){}v.remove()}
async function reelShow(host,kind){
  const key=kind;
  if(reel&&reel.host===host&&host._key===key&&host.firstChild)return;
  reelStop();if(!host)return;
  const R=reel={host,kind,i:0,dead:false,wait:0};host._key=key;
  let items;
  if(kind==="games"){
    const l=await fetch("/api/reel-games?skip="+reelSeen().join(",")).then(r=>r.json()).catch(()=>[]);
    if(R.dead||reel!==R)return;
    items=(Array.isArray(l)?l:[]).map(id=>findItem(id)).filter(Boolean).map(item=>({kind:"game",item}));
  }else items=reelPick(kind);
  if(!items.length){reelStop();return}
  R.items=items;const n=items.length;
  let amb=$("amb");if(!amb){amb=document.createElement("div");amb.id="amb";amb.setAttribute("aria-hidden","true")}
  document.body.appendChild(amb);amb.className=kind==="games"?"play":"";amb.innerHTML='<div class="as"></div>';
  host.innerHTML=`<section class="reel cine" aria-label="Featured">`+
    `<div class="ri"><h2></h2><p class="rm"></p><p class="rd"></p><div class="rb"><button class="rp">${IC("play")}<span></span></button><button class="rn">More info</button></div></div>`+
    (n>1?`<div class="rnav"><span class="rno" aria-hidden="true"></span><button class="rgo prev" aria-label="Previous"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button><div class="rseg">${items.map((x,i)=>`<button data-i="${i}" aria-label="${esc(x.item.title)}"><i></i></button>`).join("")}</div><button class="rgo next" aria-label="Next"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></button><div class="rpv" aria-hidden="true"><span></span><b></b></div></div>`:"")+`</section>`;
  if(["videostore","neon","vhs"].includes(document.documentElement.dataset.theme))host.firstChild.prepend(amb);
  const q=s=>host.querySelector(s),box=q(".ri"),dots=[...host.querySelectorAll(".rseg button")];
  // what a title needs to be shown in one go: its lettering and a few words about it
  const ready=x=>x.pre||(x.pre=(()=>{const o={logo:null,text:""},id=encodeURIComponent(x.item.id);
    const a=x.kind!=="game"?null:new Promise(done=>{const im=new Image();im.className="ll";im.alt=x.item.title;im.onload=()=>{if(im.naturalWidth>90)o.logo=im;done()};im.onerror=done;im.src="/gameimg/"+x.item.id+"/logo"});
    const b=fetch((x.kind==="game"?"/api/game-info?id=":"/api/meta?id=")+id).then(r=>r.json()).then(d=>{o.text=d&&(x.kind==="game"?d.about:d.synopsis)||""}).catch(()=>{});
    o.all=Promise.all([a,b]);return o})());
  const words=()=>{const x=items[R.i],{kind:k,item}=x,at=R.i,o=ready(x);
    const fill=()=>{const h=q("h2");if(k!=="game"){if(h._at!==at)h.innerHTML=logoHTML(item.title)}else if(o.logo){if(!h.querySelector(".ll")||h._at!==at)h.replaceChildren(reelTrim(o.logo))}else h.innerHTML=`<span class="lt">${esc(item.title)}</span>`;h._at=at;q(".rd").textContent=o.text};
    const eps=(item.episodes||[]).length,ss=new Set((item.episodes||[]).map(e=>e.season).filter(Boolean)).size;
    fill();
    q(".rm").textContent=(k==="game"?[item.system,String(item.title).includes(item.year)?"":item.year,(item.genres||[])[0]]:k==="show"?[item.year,ss?ss+(ss===1?" season":" seasons"):"",eps?eps+(eps===1?" episode":" episodes"):""]:[item.year,(item.genres||[]).slice(0,2).join(", ")]).filter(Boolean).join(" · ");
    q(".rp span").textContent=k==="game"?"Play game":"Play";
    o.all.then(()=>{if(!R.dead&&R.i===at)fill()})};
  const light=then=>{const {kind:k,item}=items[R.i],l=document.createElement("div");l.className="al";
    amb.insertBefore(l,amb.querySelector(".as"));
    const on=()=>{if(R.dead||!l.isConnected)return;if(then)then();l.classList.add("on");amb.classList.add("on");
      amb.querySelectorAll(".al").forEach(o=>{if(o!==l){o.classList.remove("on");clearTimeout(o._t);o._t=setTimeout(()=>{o.querySelectorAll("video").forEach(reelDrop);o.remove()},1300)}})};
    const im=new Image(),soft=()=>{const c=document.createElement("canvas");c.width=26;c.height=16;c.getContext("2d").drawImage(im,0,0,26,16);l.prepend(c)};
    if(k==="game"){
      // the game's picture first; its cover only as colors
      im.onerror=()=>{if(im._b)return on();im._b=1;im.src="/poster/"+item.id};
      im.onload=()=>{if(im._b)soft();else{if(im.naturalHeight>im.naturalWidth*.9){soft();im.className="tall"}l.append(im)}on()};im.src="/gameimg/"+item.id+"/snap";
    }else{im.onerror=on;im.onload=()=>{l.prepend(im);on()};im.src="/wide/"+item.id}
    if(!clipsOn())return;
    const eps=item.episodes||[],some=(a,b)=>Math.round(a+Math.random()*(b-a)),path=k==="game"?"-":k==="show"?(eps[some(0,eps.length-1)]||{}).path:item.path;if(!path)return;
    l._clip=setTimeout(()=>{if(R.dead||!l.isConnected||!l.classList.contains("on")||R.hold)return;
      const v=document.createElement("video");v.muted=true;v.playsInline=true;v.autoplay=true;
      v.loop=k==="game";v.src=k==="game"?"/gamevideo/"+item.id:"/stream?path="+encodeURIComponent(path)+"&t="+(k==="show"?some(150,780):+item.size>6e8?some(420,2700):90)+"&preview=hd";
      v.onloadedmetadata=()=>{if(k==="game"&&v.videoHeight>v.videoWidth*.9){v.classList.add("tall");if(!l.querySelector("canvas")&&im.naturalWidth)soft()}};
      v.onplaying=()=>{v.classList.add("on");if(k==="game"){l.classList.add("film");reelAhead(R)}};v.onerror=()=>reelDrop(v);l.appendChild(v);v.play().catch(()=>{})},900)};
  const REST=14,late=ms=>new Promise(r=>setTimeout(r,ms));
  const mark=()=>{const b=dots[R.i];if(b)b.style.setProperty("--p",Math.min(1,(R.wait+1)/REST))};
  const show=(i,first)=>{R.i=(i+n)%n;R.wait=0;const x=items[R.i],at=R.i;reelSeen(x.item.id);
    dots.forEach((d,j)=>{d.style.setProperty("--p",j<at?1:0);d.classList.toggle("on",j===at);d.setAttribute("aria-current",j===at)});
    if(n>1)q(".rno").innerHTML=`<b>${at+1}</b> / ${n}`;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!R.dead&&R.i===at)mark()}));
    // the picture, the lettering and the words come in together; whatever is slow is not waited for long
    const put=()=>{if(!R.dead&&R.i===at){words();box.classList.remove("out")}};
    box.classList.add("out");
    const seen=new Promise(done=>light(done));
    Promise.all([Promise.race([ready(x).all,late(first?900:1400)]),Promise.race([seen,late(first?900:5000)]),late(first?0:300)]).then(put,put);
    const nx=items[(at+1)%n];if(n>1)setTimeout(()=>{if(R.dead)return;ready(nx);if(nx.kind==="game")new Image().src="/gameimg/"+nx.item.id+"/snap"},2500)};
  const open=()=>openDetail(items[R.i].item.id);
  dots.forEach((d,i)=>{d.onclick=()=>{if(i!==R.i)show(i)};
    const pv=q(".rpv"),x=items[i];
    d.onmouseenter=d.onfocus=()=>{if(d.onfocus&&document.activeElement===d&&!d.matches(":focus-visible")&&!d.matches(":hover"))return;ready(x);
      const nav=q(".rnav"),c=d.offsetLeft+d.parentNode.offsetLeft+d.offsetWidth/2-104,top=nav.offsetWidth-208;pv.style.left=Math.max(Math.min(c,top),Math.min(0,top))+"px";
      pv.firstChild.style.backgroundImage=(x.kind==="game"?["/gameimg/"+x.item.id+"/snap","/poster/"+x.item.id]:["/wide/"+x.item.id,"/poster/"+x.item.id]).map(u=>`url("${u}")`).join(",");pv.lastChild.textContent=x.item.title;pv.classList.add("on")};
    d.onmouseleave=d.onblur=()=>pv.classList.remove("on")});
  if(n>1){q(".prev").onclick=()=>show(R.i-1);q(".next").onclick=()=>show(R.i+1)}
  q(".rp").onclick=()=>reelPlay(items[R.i].kind,items[R.i].item);q(".rn").onclick=open;
  // it rests while you point at it, scroll away, play something or use another window
  R.tick=setInterval(()=>{
    if(!host.isConnected||!host.offsetParent){if(reel===R)reelStop();return}
    const away=document.hidden||scrollY>innerHeight*.7||$("playerOverlay").classList.contains("open")||!!document.querySelector(".go-3d")||!!document.fullscreenElement;
    R.hold=away||!document.hasFocus();
    amb.querySelectorAll(".al.on video").forEach(v=>{if(R.hold&&!v.paused)v.pause();else if(!R.hold&&v.paused&&!v.ended)v.play().catch(()=>{})});
    if(R.hold||q(".reel").matches(":hover")||q(".reel").contains(document.activeElement)&&document.activeElement.matches(":focus-visible"))return;
    if(++R.wait<REST)mark();if(R.wait>=REST){let j=R.i+1;if(clipsOn())while(j<R.i+n&&items[j%n].none)j++;show(j)}},1000);
  show(0,true);
}
function sideFold(on,quiet){
  document.documentElement.classList.toggle("side-mini",on);
  if(!quiet)localStorage.setItem("tf-side",on?"mini":"full");
  const b=$("sideFold");if(b){b.title=b.ariaLabel=on?"Show names":"Collapse to icons";b.setAttribute("aria-expanded",!on)}
  document.querySelectorAll("#nav button,#sideSettings").forEach(x=>{const t=(x.dataset.name||"");if(on){x.title=t;x.setAttribute("aria-label",t)}else{x.removeAttribute("title");x.removeAttribute("aria-label")}});
  const t0=performance.now(),run=()=>{navPill(true);if(performance.now()-t0<420)requestAnimationFrame(run);else updateNavFade()};if($("navScroll"))run();
}
function featuredMovie(){
  if(!LIB.movies.length)return null;
  const day=Math.floor(Date.now()/86400000);
  return LIB.movies[day%LIB.movies.length];
}
function featuredItems(){
  const day=Math.floor(Date.now()/86400000);
  const pools=[["movie",LIB.movies],["show",LIB.shows],["game",LIB.games]]
    .filter(([k,l])=>l&&l.length&&sectionOn(k+"s"));
  const out=[],seen=new Set();
  let round=0;
  while(out.length<8&&pools.length&&round<40){
    for(const [kind,list] of pools){
      if(out.length>=8)break;
      const item=list[(day+round*3)%list.length];
      if(item&&!seen.has(item.id)){seen.add(item.id);out.push({kind,item});}
    }
    round++;
  }
  return out;
}
let _heroIdx=0,_heroTimer=null;
function setupHero(count){
  const track=$("heroTrack");if(!track||count<1)return;
  const dots=[...document.querySelectorAll("#heroDots button")];
  const show=i=>{
    if(!$("heroTrack")){clearInterval(_heroTimer);return;}
    _heroIdx=(i+count)%count;
    track.style.transform=`translateX(-${_heroIdx*100}%)`;
    dots.forEach((d,j)=>d.classList.toggle("on",j===_heroIdx));
  };
  const auto=()=>{clearInterval(_heroTimer);
    if(count>1)_heroTimer=setInterval(()=>{if(!document.hidden)show(_heroIdx+1)},8000);};
  const prev=$("heroPrev"),next=$("heroNext");
  if(prev)prev.onclick=e=>{e.stopPropagation();show(_heroIdx-1);auto();};
  if(next)next.onclick=e=>{e.stopPropagation();show(_heroIdx+1);auto();};
  dots.forEach(d=>d.onclick=e=>{e.stopPropagation();show(+d.dataset.slide);auto();});
  const c=$("heroCarousel");
  if(c){c.addEventListener("mouseenter",()=>clearInterval(_heroTimer));
        c.addEventListener("mouseleave",auto);}
  show(0);auto();
}


/* ---- one matched icon set (24x24), drawn as shapes so it stays sharp at any size ---- */
const IC=(()=>{
  const turn=(d,n)=>`<path d="${d}"/><text x="12" y="15.8">${n}</text>`,
    back="M4.2 8.2A9 9 0 1 1 3 12.6M4 3.6v4.8h4.8",fwd="M19.8 8.2A9 9 0 1 0 21 12.6M20 3.6v4.8h-4.8",
    spk='<path class="f" d="M3 9.4v5.2c0 .5.4.9.9.9H7l4.3 3.6c.6.5 1.5.1 1.5-.7V5.6c0-.8-.9-1.2-1.5-.7L7 8.5H3.9c-.5 0-.9.4-.9.9z"/>';
  const p={
    play:'<path class="f" d="M7 4.9v14.2c0 .9 1 1.5 1.8 1l11.3-7.1c.7-.5.7-1.5 0-2L8.8 3.9c-.8-.5-1.8.1-1.8 1z"/>',
    pause:'<rect class="f" x="5.8" y="4" width="4.4" height="16" rx="1.5"/><rect class="f" x="13.8" y="4" width="4.4" height="16" rx="1.5"/>',
    back10:turn(back,10),fwd10:turn(fwd,10),fwd30:turn(fwd,30),restart:`<path d="${back}"/>`,
    next:'<path class="f" d="M5 5.3v13.4c0 .9 1 1.4 1.7.9l9-6.7c.6-.4.6-1.4 0-1.8l-9-6.7C6 3.9 5 4.4 5 5.3z"/><path d="M19 5v14"/>',
    vol:spk+'<path d="M16 9a4.2 4.2 0 0 1 0 6M18.7 6.2a8.2 8.2 0 0 1 0 11.6"/>',mute:spk+'<path d="m16.5 9.5 5 5m0-5-5 5"/>',
    audio:'<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.5v3"/>',
    cc:'<rect x="2.8" y="5" width="18.4" height="14" rx="3"/><path d="M10.4 10.4a2.3 2.3 0 1 0 0 3.2M17.2 10.4a2.3 2.3 0 1 0 0 3.2"/>',
    speed:'<path d="M4.6 18a9 9 0 1 1 14.8 0M12 14l4-5"/><circle class="f" cx="12" cy="14" r="1.7"/>',
    settings:'<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.4"/><circle cx="8.5" cy="17" r="2.4"/>',
    popout:'<path d="M20 10V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h4"/><rect x="12.5" y="13" width="8.5" height="6.5" rx="1.6"/>',
    full:'<path d="M8.5 4H6a2 2 0 0 0-2 2v2.500M15.500 4H18a2 2 0 0 1 2 2v2.500M20 15.500V18a2 2 0 0 1-2 2h-2.500M8.500 20H6a2 2 0 0 1-2-2v-2.500"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',external:'<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',back:'<path d="M20 12H4.500M11 5l-7 7 7 7"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle class="f" cx="12" cy="7.700" r="1.200"/>',
    swap:'<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
    folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2.500h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',check:'<path d="m5 12.500 4.500 4.500L19 7.500"/>'};
  return n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p[n]}</svg>`;
})();
function setIcon(id,name,label){
  const b=$(id);if(!b||b.dataset.ic===name)return;
  b.dataset.ic=name;b.innerHTML=IC(name)+(label?`<span class="lbl">${label}</span>`:"");
}
function drawIcons(root){
  root.querySelectorAll("[data-icon]").forEach(b=>{const n=b.dataset.icon,t=b.textContent.trim();
    b.dataset.ic=n;b.innerHTML=IC(n)+(t?`<span class="lbl">${t}</span>`:"")});
}
function fillVol(id){const r=$(id);if(r)r.style.setProperty("--v",(r.value*100)+"%")}
function rowWrap(inner){return `<div class="rowwrap"><button class="rowbtn prev" aria-label="Previous">‹</button><div class="row">${inner}</div><button class="rowbtn next" aria-label="Next">›</button></div>`}
function bindRowBtns(root){
  root.querySelectorAll(".rowwrap").forEach(w=>{
    const row=w.querySelector(".row");
    w.querySelector(".prev").onclick=()=>row.scrollBy({left:-row.clientWidth*.82,behavior:"smooth"});
    w.querySelector(".next").onclick=()=>row.scrollBy({left:row.clientWidth*.82,behavior:"smooth"});
  });
}
function setFilter(type,value,targetView){
  leavePlace();
  libFilter={type,value};letter="";shown=PAGE;gameSearch="";gamesFlat=false;
  if(targetView)vidAll=false;
  if(isVid(targetView||view))filtersOpen=false;
  const was=PLACES.get(placeKey({...placeState(),view:targetView||view}));
  if(was&&!was.letter&&!was.gameSearch)shown=Math.max(shown,was.shown);
  if(targetView&&view!==targetView){placeBack={shown};go(targetView,true)}
  else{renderLibrary();landPlace()}
}
function clearFilter(){
  leavePlace();libFilter=null;gameSearch="";gamesFlat=false;shown=PAGE;letter="";
  const s=PLACES.get(placeKey(placeState()));
  if(s){letter=s.letter;shown=s.shown}
  renderLibrary();landPlace();
}
function itemsFor(kind){return vidAll&&isVid(view)?LIB.shows.concat(LIB.movies):kind==="movies"?LIB.movies:LIB.shows}
function genreItems(kind,genre){return itemsFor(kind).filter(i=>(i.genres||[]).includes(genre))}
function studioEntries(kind){
  const map=new Map();
  itemsFor(kind).forEach(i=>{
    [["network",i.network],["studio",i.studio]].forEach(([type,name])=>{
      if(!name)return;const k=type+"|"+name;
      if(!map.has(k))map.set(k,{type,name,count:0});
      map.get(k).count++;
    });
  });
  // One tile per name: prefer the network label when both exist.
  const byName=new Map();
  [...map.values()].sort((a,b)=>b.count-a.count).forEach(e=>{
    if(!byName.has(e.name)||e.type==="network")byName.set(e.name,e);
  });
  return [...byName.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
}
function continueHTML(kind){
  const list=continueList.filter(c=>(!kind||c.kind===kind)&&sectionOn(c.kind==="movie"?"movies":["show","episode"].includes(c.kind)?"shows":"home")).slice(0,12);
  if(!list.length)return "";
  return `<div class="rowhead"><h2>Continue watching</h2></div>`+rowWrap(list.map(c=>`
    <div class="contcard" data-cont="${esc(c.path)}" data-id="${c.id||""}">
      <div class="poster"><div class="ph"><b>${esc(initials(c.title))}</b><span>${esc(c.title)}</span></div>
      ${c.badge?`<span class="badge${brandCls(c.badge)}">${esc(c.badge)}</span>`:""}
      ${c.id?`<img loading="lazy" src="/poster/${c.id}" alt="" onerror="this.remove()">`:""}
      <div class="playov"><span>▶</span></div></div>
      <h3>${esc(c.title)}</h3><p>${esc(c.subtitle||"")}</p>
      <div class="contprog"><i style="width:${Math.round((c.progress||0)*100)}%"></i></div>
    </div>`).join(""));
}
function bindContinue(root){
  root.querySelectorAll("[data-cont]").forEach(c=>c.onclick=()=>{
    const entry=continueList.find(x=>x.path===c.dataset.cont);
    if(entry)watch(findItem(entry.id),()=>playInWindow(entry.path,entry.title,0,entry));
  });
}
async function mergeServerProgress(){
  try{
    const j=await (await fetch("/api/progress")).json();
    (j.entries||[]).forEach(e=>{
      const entry={id:e.id,kind:e.kind,title:e.title,subtitle:e.subtitle,
        badge:e.badge,path:e.path,t:e.t,duration:e.duration,
        progress:e.duration?Math.min(1,e.t/e.duration):0,ts:(e.updated||0)*1000};
      continueList=continueList.filter(c=>c.path!==e.path);
      continueList.push(entry);
    });
    continueList.sort((a,b)=>(b.ts||0)-(a.ts||0));
    saveContinue();
  }catch(e){}
}
function collectionsHTML(){
  const cols=LIB.collections&&LIB.collections.length?LIB.collections:
    [...new Set(LIB.movies.map(m=>m.collection).filter(Boolean))].map(name=>({name,count:LIB.movies.filter(m=>m.collection===name).length}));
  if(!cols.length)return "";
  const tiles=cols.map(c=>{
    const films=LIB.movies.filter(m=>m.collection===c.name);
    const rep=[...films].sort((a,b)=>(b.year||0)-(a.year||0))[0]||films[0];
    const years=films.map(m=>m.year).filter(Boolean);
    const span=years.length?`${Math.min(...years)}–${Math.max(...years)}`:"";
    return `<div class="widetile" data-collection="${esc(c.name)}">
      ${rep?`<img loading="lazy" src="/poster/${rep.id}" alt="" onerror="this.remove()">`:""}
      <div class="shade"></div><div class="tlabel"><b>${esc(c.name)}</b>
      <span>${c.count} film${c.count===1?"":"s"}${span?" · "+span:""}</span></div></div>`;
  }).join("");
  return `<div class="rowhead"><h2>Collections</h2></div>`+rowWrap(tiles);
}
function genresHTML(kind){
  const tiles=GENRES.map((g,gi)=>{
    const items=genreItems(kind,g).filter(i=>i.collection!=="Dragon Ball Extras");
    const all=genreItems(kind,g);
    if(!all.length)return "";
    const rep=items.length?items[(gi*3)%items.length]:all[0];
    return `<div class="widetile" data-genre="${esc(g)}">
      <img loading="lazy" src="/poster/${rep.id}" alt="" onerror="this.remove()">
      <div class="shade"></div><div class="tlabel"><b>${esc(g)}</b>
      <span>${all.length} ${kind==="movies"?"movies":"shows"}</span></div></div>`;
  }).join("");
  return tiles?`<div class="rowhead"><h2>Genres</h2></div>`+rowWrap(tiles):"";
}
const STUDIO_BRANDS={
 "Disney":{cls:"bn-disney",text:1,logo:"https://upload.wikimedia.org/wikipedia/commons/d/d2/2002_Disney_Channel_wordmark.svg"},
 "Toei Animation":{cls:"bn-toei"},
 "OLM":{cls:"bn-olm",both:1,logo:"https://upload.wikimedia.org/wikipedia/commons/8/85/OLM_logo.svg"},
 "Lucasfilm":{cls:"bn-lucasfilm",dark:1,logo:"https://upload.wikimedia.org/wikipedia/commons/2/25/Lucasfilm_logo.svg"},
 "Williams Street":{cls:"bn-williams"},
 "Skybound":{cls:"bn-skybound"},
 "Sony Pictures":{cls:"bn-sony",text:1,logo:"https://upload.wikimedia.org/wikipedia/commons/d/d7/Sony_Pictures_logo.svg"},
 "Square Enix":{cls:"bn-squareenix",dark:1,logo:"https://upload.wikimedia.org/wikipedia/commons/a/af/Square_Enix_logo.svg"},
 "Netflix":{cls:"bn-netflix",logo:"https://upload.wikimedia.org/wikipedia/commons/0/08/Netflix_2015_logo.svg"},
 "Adult Swim":{cls:"bn-adultswim",logo:"https://upload.wikimedia.org/wikipedia/commons/e/e4/Adult_Swim_2003_logo.svg",inv:1},
 "Madhouse":{cls:"bn-madhouse",logo:"https://upload.wikimedia.org/wikipedia/commons/4/44/Madhouse_studio_logo.svg",inv:1},
 "Bones":{cls:"bn-bones",dark:1,logo:"https://upload.wikimedia.org/wikipedia/commons/f/f9/Bones_logo.svg"},
 "Studio Trigger":{cls:"bn-trigger",logo:"https://upload.wikimedia.org/wikipedia/commons/6/63/Trigger_Logo.svg",inv:1},
 "Warner Bros.":{cls:"bn-warner",both:1,logo:"https://upload.wikimedia.org/wikipedia/commons/4/4e/Warner_Bros._logo_2023.svg"},
 "Warner Bros. Animation":{cls:"bn-warner",dark:1,both:1,logo:"https://upload.wikimedia.org/wikipedia/commons/e/e7/Warner_Bros._Animation_logo.svg"},
 "Nippon TV":{cls:"bn-nippontv",dark:1,both:1,logo:"https://upload.wikimedia.org/wikipedia/commons/5/5e/Nippon_TV_logo_2014.svg"},
 "Fuji TV":{cls:"bn-fujitv"},
 "TV Tokyo":{cls:"bn-tvtokyo"},
 "Prime Video":{cls:"bn-prime"},
 "Group TAC":{cls:"bn-tac"}
};
// The brand's own wordmark when it loads, its lettering when it does not.
function brandMark(br,name){
  return `<div class="bmark${br&&br.both?" both":""}"><b class="${br?br.cls:""}${String(name).length>13?" lng":""}">${esc(name)}</b>`+
    (br&&br.logo&&!br.text?`<img class="${br.inv?"inv":br.dark?"dark":""}" src="${br.logo}" alt="${esc(name)}" onload="this.parentNode.classList.add('has')" onerror="this.remove()">`:"")+`</div>`;
}
function brandCls(name){const br=brandFor(name);return br?" bt "+br.cls:""}
function brandFor(name){
  const key=String(name||"").trim().replace(/\.$/,"").toLowerCase();
  for(const k in STUDIO_BRANDS)if(k.replace(/[.]$/,"").toLowerCase()===key)return STUDIO_BRANDS[k];
  return null;
}
function studiosHTML(kind){
  const entries=studioEntries(kind);
  if(!entries.length)return "";
  const tiles=entries.map(e=>{const br=brandFor(e.name);return `<div class="studiotile" data-studio-type="${e.type}" data-studio="${esc(e.name)}">
    ${br&&br.logo?`<img class="brandlogo${br.inv?" inv":""}" src="${br.logo}" alt="" loading="lazy" onerror="this.remove()">`:""}
    ${brandMark(br,e.name)}<span>${e.type==="network"?"Network":"Studio"} · ${e.count} ${kind==="movies"?"movies":"shows"}</span></div>`}).join("");
  return `<div class="rowhead"><h2>${kind==="movies"?"Studios &amp; Networks":"Networks &amp; Studios"}</h2></div>`+rowWrap(tiles);
}
function categoryRowsHTML(kind){
  return GENRES.map(g=>{
    const items=genreItems(kind,g).filter(i=>i.collection!=="Dragon Ball Extras");
    if(items.length<2)return "";
    return `<div class="rowhead"><h2>${esc(g)}</h2><button data-see-genre="${esc(g)}">See all</button></div>`+
      rowWrap(items.slice(0,18).map(cardHTML).join(""));
  }).join("");
}

const SYS_ORDER=["Arcade","Nintendo Entertainment System","Game Boy","Sega Genesis","Super Nintendo","Sega Game Gear","Sega Saturn","PlayStation","Nintendo 64","Game Boy Color","Sega Dreamcast","PlayStation 2","Game Boy Advance","Nintendo GameCube","Xbox","Nintendo DS","PlayStation Portable","Xbox 360","Wii","Nintendo 3DS","PlayStation Vita","Nintendo Switch","Nintendo Switch 2"];
function sysSort(a,b){const ia=SYS_ORDER.indexOf(a.name),ib=SYS_ORDER.indexOf(b.name);return (ia<0?99:ia)-(ib<0?99:ib)||a.name.localeCompare(b.name)}
function gameSystems(){
  if(LIB.game_systems&&LIB.game_systems.length)return [...LIB.game_systems].sort(sysSort);
  const map=new Map();
  LIB.games.forEach(g=>map.set(g.system||"Games",(map.get(g.system||"Games")||0)+1));
  return [...map].map(([name,count])=>({name,count})).sort(sysSort);
}
const SYSART={
 "Sega Genesis":{slug:"genesis",brand:"sega",accent:"#0089cf"},
 "Super Nintendo":{slug:"snes",brand:"nintendo",accent:"#e60012"},
 "Nintendo Entertainment System":{slug:"nes",brand:"nintendo",accent:"#e60012"},
 "Arcade":{slug:"arcade",brand:"neon",accent:"#ff2d95"},
 "Nintendo DS":{slug:"ds",brand:"nintendo",accent:"#5b7fa6"},
 "Game Boy Advance":{slug:"gba",brand:"nintendo",accent:"#6a5acd"},
 "PlayStation":{slug:"ps1",brand:"ps",accent:"#0072ce"},
 "Nintendo 64":{slug:"n64",brand:"nintendo",accent:"#e60012"},
 "Sega Saturn":{slug:"saturn",brand:"sega",accent:"#0089cf"},
 "Game Boy":{slug:"gb",brand:"nintendo",accent:"#8bac0f"},
 "Game Boy Color":{slug:"gbc",brand:"nintendo",accent:"#f8c800"},
 "PlayStation Portable":{slug:"psp",brand:"ps",accent:"#0072ce"},
 "Sega Dreamcast":{slug:"dreamcast",brand:"sega",accent:"#f26522"},
 "PlayStation 2":{slug:"ps2",brand:"ps",accent:"#0072ce"},
 "Nintendo GameCube":{slug:"gamecube",brand:"nintendo",accent:"#6549c9"},
 "Xbox":{slug:"xbox",brand:"xbox",accent:"#107c10"},
 "Wii":{slug:"wii",brand:"nintendo",accent:"#009ac7"},
 "Sega Game Gear":{slug:"gamegear",brand:"sega",accent:"#0089cf"},
 "Xbox 360":{slug:"xbox360",brand:"xbox",accent:"#9bf00b"},
 "PlayStation Vita":{slug:"vita",brand:"ps",accent:"#0072ce"},
 "Nintendo 3DS":{slug:"n3ds",brand:"nintendo",accent:"#d32f2f"},
 "Nintendo Switch 2":{slug:"switch2",brand:"nintendo",accent:"#e60012"},
 "Nintendo Switch":{slug:"switch",brand:"nintendo",accent:"#e60012"},
 "Commodore 64":{slug:"c64",brand:"retro",accent:"#7c70da"},
 "Commodore Amiga":{slug:"amiga",brand:"amiga",accent:"#f26522"}
};
const WM="https://upload.wikimedia.org/wikipedia/commons/";
const SYSMARKS={"Nintendo Entertainment System":["0/0d/NES_logo.svg","edge"],"Super Nintendo":["3/33/Super_Nintendo_Entertainment_System_logo.svg",""],
 "Nintendo 64":["5/5f/Nintendo_64_wordmark.svg","edge"],"Nintendo GameCube":["2/29/Nintendo_GameCube_Official_Logo.svg","flip"],
 "Wii":["b/bc/Wii.svg",""],"Nintendo Switch":["5/5d/Nintendo_Switch_Logo.svg","flip"],"Nintendo Switch 2":["c/c9/Nintendo_Switch_2_logo.svg",""],
 "Nintendo DS":["a/af/Nintendo_DS_Logo.svg","flip"],"Nintendo 3DS":["8/89/Nintendo_3DS_logo.svg","flip"],"Game Boy":["3/39/Gameboy_logo.svg","flip"],
 "Game Boy Color":["c/c5/Game_Boy_Color_logo.svg","edge"],"Game Boy Advance":["5/50/Game_Boy_Advance_logo.svg",""],"Sega Dreamcast":["7/7e/Dreamcast_logo.svg","flip"],
 "Sega Saturn":["thumb/b/b9/Sega_Saturn_USA_logo.svg/960px-Sega_Saturn_USA_logo.svg.png",""],"Sega Genesis":["7/74/Sega_genesis_logo.svg",""],"Sega Game Gear":["b/b8/Game_Gear_logo_Sega.png","card"],
 "PlayStation":["5/5c/PlayStation_logo_and_wordmark.svg","flip"],"PlayStation 2":["7/76/PlayStation_2_logo.svg","flip"],"PlayStation Portable":["0/0e/PSP_Logo.svg","flip"],
 "PlayStation Vita":["3/3d/PlayStation_Vita_logo.svg","flip"],"Xbox 360":["1/1b/Xbox_360_logo.svg",""],"Xbox":["0/06/Xbox_wordmark.svg","lift"]};
// Each console: shell, ink, logo on the shell, stripe | start-up screen, logo on it.
const SYSLOOK={
"Arcade":["#17101f","#fff","",["#ff2d95","#7b2dff","#19d3ff"],"radial-gradient(#3b0d63,#08040f)",""],
"Nintendo Entertainment System":["#cdcac4","#1d1c1e","",["#1b1a1c","#1b1a1c","#1b1a1c","#d8212a"],"#f1f1f2",""],
"Game Boy":["#c6c4be","#22255c","",["#8f1f54","#8f1f54","#262b6e"],"#9bbc0f","lcd"],
"Sega Genesis":["#19191b","#fff","",["#19191b","#c4161c","#e8c26a"],"#f4f5f7",""],
"Super Nintendo":["#d3d1da","#4b4482","",["#a59dcb","#a59dcb","#5d529c"],"#0b0b0e",""],
"Sega Game Gear":["#26272b","#fff","",["#e2231a","#19a15f","#1e6fd0"],"#fff",""],
"Sega Saturn":["#1f2126","#fff","",["#2d5fb4","#1f2126","#2d5fb4"],"linear-gradient(#0a1230,#03050d)",""],
"PlayStation":["#b7b7ba","#232326","",["#00a68c","#e4414f","#8aa4dc","#d885b0"],"#f1f1f2",""],
"Nintendo 64":["#bcbdc1","#2a2c33","",["#e4002b","#009e49","#1f3f9e","#ffc20e"],"#f5f5f6",""],
"Game Boy Color":["#cfc5ea","#39256e","",["#d3205f","#7a3fa8","#79b829","#f7c600","#1f9bd7"],"#fff",""],
"Sega Dreamcast":["#ebe9e4","#33312f","",["#f26522","#d9d6d0","#d9d6d0"],"#fdfdfd",""],
"PlayStation 2":["#101116","#fff","flip",["#101116","#2a62d8","#101116"],"radial-gradient(#14307e,#03040b)","flip"],
"Game Boy Advance":["#5546a8","#fff","",["#3b2f80","#8d80d8"],"#fff",""],
"Nintendo GameCube":["#51459b","#fff","white",["#3c3278","#a7a4b6"],"#08070d","white"],
"Xbox":["#1a1b1d","#fff","lift",["#1a1b1d","#7fc31c","#1a1b1d"],"radial-gradient(#1f5a0d,#020401)","lift"],
"Nintendo DS":["#c9cdd3","#33363c","",["#9aa1ab","#e8eaee"],"#fff",""],
"PlayStation Portable":["#0f1013","#fff","white",["#0f1013","#5f6470","#0f1013"],"linear-gradient(120deg,#0b3f86,#3f9bd8 60%,#0d4e97)","white"],
"Xbox 360":["#e9ebed","#3b3f42","",["#93c83e","#cfd3d6"],"#f3f5f4",""],
"Wii":["#f3f5f6","#5c6267","",["#34beed","#dfe4e7"],"#fff",""],
"Nintendo 3DS":["#1295a3","#fff","white",["#0b5f69","#d12228"],"#fff",""],
"PlayStation Vita":["#111318","#fff","white",["#111318","#2b7de0","#111318"],"linear-gradient(140deg,#0b2f7a,#2f8fe6)","white"],
"Nintendo Switch":["#3a3b40","#fff","white",["#00b8d9","#00b8d9","#3a3b40","#3a3b40","#ff4554","#ff4554"],"#e60012","white"],
"Nintendo Switch 2":["#1c1d21","#fff","",["#1fb4d6","#1c1d21","#1c1d21","#f4553d"],"#fff",""]};
// A system without its own look still gets a screen: its name on its accent.
function sysLook(name){
  const c=(SYSART[name]||{}).accent||"#6b7280";
  return SYSLOOK[name]||["#26272c","#fff","",[c],`radial-gradient(color-mix(in srgb,${c} 55%,#000),#050507)`,"name"];
}
const sysSlug=name=>(SYSART[name]||{}).slug||name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function sysLogo(name,tone){
  const m=SYSMARKS[name];
  return `<div class="syslogo"><b class="${name==="Arcade"?"arcade":""}">${esc(name)}</b>`+(m?`<img class="${m[1]==="card"?"card ":""}${tone?"t-"+tone:""}" src="${WM+m[0]}" alt="" onload="this.parentNode.classList.add('has')" onerror="this.remove()">`:"")+`</div>`;
}
// A console photo with its own background gets a neat frame; cut-out ones float.
function sysPic(img){
  try{
    const c=document.createElement("canvas");c.width=c.height=8;
    const x=c.getContext("2d");x.drawImage(img,0,0,8,8);
    const a=x.getImageData(0,0,8,8).data;
    if([3,31,227,255].every(i=>a[i]>250))img.classList.add("photo");
  }catch(e){}
}
const gameCount=n=>n.toLocaleString()+(n===1?" game":" games");
function sysBanner(name){
  const l=sysLook(name),n=LIB.games.filter(g=>g.system===name).length;
  return `<div class="sysbanner" style="--sh:${l[0]};--ink:${l[1]}">${sysLogo(name,l[2])}
    <img class="console" src="/sysart/${sysSlug(name)}" alt="" onload="sysPic(this)" onerror="this.remove()">
    <span class="count">${gameCount(n)}</span><div class="stripe">${l[3].map(c=>`<i style="background:${c}"></i>`).join("")}</div></div>`;
}
function systemsHTML(){
  const systems=gameSystems();
  if(!systems.length)return "";
  const tiles=systems.map(sys=>{
    const games=LIB.games.filter(g=>g.system===sys.name),l=sysLook(sys.name);
    const dark=!/^#[9a-f]/i.test(l[4]);
    return `<div class="systile" data-system="${esc(sys.name)}" tabindex="0" role="button" aria-label="${esc(sys.name)}, ${gameCount(games.length)}" style="--ac:${(SYSART[sys.name]||{}).accent||"#6b7280"}">
      <div class="tvset${dark?" dark":""}" style="--bt:${l[4]}">${sysLogo(sys.name,l[5])}</div>
      <div class="con3"><canvas data-con="${sysSlug(sys.name)}" data-name="${esc(sys.name)}" aria-hidden="true"></canvas><img loading="lazy" src="/sysart/${sysSlug(sys.name)}" alt="" onerror="this.remove()"></div></div>`;
  }).join("");
  return `<div class="rowhead"><h2>Systems</h2></div>
    <p style="color:var(--muted);font-weight:650;margin:0 0 16px">Pick a system first — ${systems.length} systems, ${LIB.games.length.toLocaleString()} games. Search at the top searches everything.</p>
    <div class="sysgrid">${tiles}</div>`;
}
function sectionsHTML(kind){
  return continueHTML(vidAll?"":kind==="movies"?"movie":"show")+genresHTML(kind)+(vidAll||kind==="movies"?collectionsHTML():"");
}
function bindSections(root,kind){
  bindCards(root);bindRowBtns(root);bindContinue(root);
  root.querySelectorAll("[data-system]").forEach(t=>{t.onclick=()=>setFilter("system",t.dataset.system);
    if(t.classList.contains("systile"))t.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();t.onclick()}}});
  triShelf(root);
  root.querySelectorAll("[data-see-system]").forEach(t=>t.onclick=()=>setFilter("system",t.dataset.seeSystem));
  root.querySelectorAll("[data-collection]").forEach(t=>t.onclick=()=>setFilter("collection",t.dataset.collection));
  root.querySelectorAll("[data-genre]").forEach(t=>t.onclick=()=>setFilter("genre",t.dataset.genre));
  root.querySelectorAll("[data-see-genre]").forEach(t=>t.onclick=()=>setFilter("genre",t.dataset.seeGenre));
  root.querySelectorAll("[data-studio]").forEach(t=>t.onclick=()=>setFilter(t.dataset.studioType,t.dataset.studio));
}

function homeRow(k){
  if(!sectionOn(k)||!LIB[k].length)return "";
  let sample=LIB[k].slice(0,k==="shows"?24:18);
  if(k==="movies")sample=[...LIB.movies].filter(m=>!String(m.collection||"").endsWith("Extras")).sort((a,b)=>(b.added||0)-(a.added||0)||a.title.localeCompare(b.title)).slice(0,18);
  if(k==="games"){const seen=new Set();sample=[];
    for(const g of LIB.games){if(!seen.has(g.system)){seen.add(g.system);sample.push(g)}
      if(sample.length>=18)break}}
  return `<div class="rowhead"><h2>${{shows:"TV Shows",movies:"Movies",games:"Games"}[k]}</h2><button data-go="${k}">See all ${LIB[k].length.toLocaleString()}</button></div>
   <div class="row">${sample.map(cardHTML).join("")}</div>`;
}
async function renderHome(){
  const totalLib=(LIB.movies||[]).length+(LIB.shows||[]).length+(LIB.games||[]).length;
  const welcome=totalLib?"":`<div class="setupcard"><h1>Welcome to Flex Media</h1><p>Your library is empty. Point the app at your own folders \u2014 Movies, TV Shows and Games (ROMs sorted into one folder per system) \u2014 and set your own emulator for each game system.</p><button class="pillbtn" id="setupGo">Open Settings</button></div>`;
  let tvCards="";
  if(sectionOn("tv"))try{
    const guide=await (await fetch("/api/tv/guide")).json();
    tvCards=guide.channels.slice(0,10).map(ch=>ch.now?`<div class="card" data-channel="${ch.number}">
      <div class="poster"><div class="ph"><b>${chNum(ch)}</b><span>${esc(ch.name)}</span></div>
      <img loading="lazy" src="${ch.now.thumb?esc(ch.now.thumb):"/poster/"+ch.now.poster_id}" alt="" onerror="this.remove()">
      <div class="playov"><span>▶</span></div></div>
      <h3>${esc(ch.now.title)}</h3><p>CH ${ch.number} · ${esc(ch.name)} · now</p></div>`:"").join("");
  }catch(e){}
  $("view-home").innerHTML=
    welcome+`<div id="homeReel"></div>`+
    continueHTML("")+homeRow("shows")+homeRow("movies")+
    (tvCards?`<div class="rowhead"><h2>On TV now</h2><button data-go="tv">Open guide</button></div>
      <div class="row" id="tvRow">${tvCards}</div>`:"")+
    (sectionOn("archive")&&iaSaved.length?`<div class="rowhead"><h2>Saved from the Internet Archive</h2><button id="homeSaved">See all ${iaSaved.length}</button></div>
      <div class="row" id="iaRow">${iaSaved.slice(0,18).map(iaCardHTML).join("")}</div>`:"")+
    homeRow("games");
  if(!$("view-home").textContent.trim())$("view-home").innerHTML=`<p class="iap" style="padding:32px 8px">Everything is hidden from Home. You can turn sections back on in Settings, under Sections.</p>`;
  bindCards($("view-home"));bindRowBtns($("view-home"));bindContinue($("view-home"));
  const sg=$("setupGo");if(sg)sg.onclick=()=>go("settings");
  document.querySelectorAll("#view-home [data-collection]").forEach(t=>t.onclick=()=>setFilter("collection",t.dataset.collection,"movies"));
  document.querySelectorAll("#view-home [data-genre]").forEach(t=>t.onclick=()=>setFilter("genre",t.dataset.genre,"shows"));
  document.querySelectorAll("#view-home [data-studio]").forEach(t=>t.onclick=()=>setFilter(t.dataset.studioType,t.dataset.studio,"shows"));
  document.querySelectorAll("[data-go]").forEach(b=>b.onclick=e=>{e.stopPropagation();go(b.dataset.go)});
  const showSaved=()=>{iaMedia="video";iaKind="saved";iaItem=null;go("archive")};
  if($("homeSaved"))$("homeSaved").onclick=showSaved;
  document.querySelectorAll("#iaRow [data-ia]").forEach(c=>c.onclick=()=>{showSaved();iaOpenItem(c.dataset.ia)});
  document.querySelectorAll("#iaRow .iasave").forEach(b=>b.remove());
  document.querySelectorAll("#tvRow .card").forEach(c=>c.onclick=()=>{pendingChannel=+c.dataset.channel;go("tv")});
  if(view==="home"&&LIB.scanned_at)reelShow($("homeReel"),"home");
}
function currentItems(){
  let items;
  if(view==="search"){
    const q=$("search").value.trim().toLowerCase();
    items=allItems().filter(i=>[i.title,i.collection,i.studio,i.network,i.system,i.emulator,...(i.genres||[])]
      .filter(Boolean).join(" ").toLowerCase().includes(q));
  }else if((view==="movies"||view==="shows"||view==="games")&&libFilter){
    items=(isVid(view)?itemsFor(view):LIB[view]||[]).filter(i=>{
      if(vidAll&&(libFilter.type==="studio"||libFilter.type==="network"))return i.studio===libFilter.value||i.network===libFilter.value;
      if(libFilter.type==="collection")return i.collection===libFilter.value;
      if(libFilter.type==="genre")return (i.genres||[]).includes(libFilter.value);
      if(libFilter.type==="studio")return i.studio===libFilter.value;
      if(libFilter.type==="network")return i.network===libFilter.value;
      if(libFilter.type==="system")return i.system===libFilter.value;
      return true;
    });
  }else if(view==="watchlist"){
    items=watchlist.map(findItem).filter(Boolean);
  }else items=isVid(view)?itemsFor(view):LIB[view]||[];
  if(letter)items=items.filter(i=>i.title.replace(/^the /i,"").toUpperCase().startsWith(letter));
  if(view==="games"&&libFilter&&libFilter.type==="system"&&gameSearch)
    items=items.filter(i=>i.title.toLowerCase().includes(gameSearch));
  return [...items].sort((a,b)=>{
    if(vidAll&&isVid(view)&&a.kind!==b.kind)return a.kind==="show"?-1:1;   // TV shows first
    if(sort==="added-desc")return (b.added||0)-(a.added||0)||a.title.localeCompare(b.title);
    if(sort==="title")return a.title.localeCompare(b.title);
    if(sort==="year-desc")return (b.year||0)-(a.year||0)||a.title.localeCompare(b.title);
    return (a.year||9999)-(b.year||9999)||a.title.localeCompare(b.title);
  });
}

const NEWVIEWS=["music","musicvid","audiobooks","podcasts","books","gallery","verticals"];
const NEWLABELS={music:"Music",musicvid:"Music Videos",audiobooks:"Audiobooks",podcasts:"Podcasts",books:"Books",gallery:"Gallery",verticals:"Verticals"};
const NEWLIBKEY={music:"music",musicvid:"music_videos",audiobooks:"audiobooks",podcasts:"podcasts",books:"books",gallery:"gallery",verticals:"verticals"};
let groupSel=null;
function escPath(p){return encodeURIComponent(p||"")}
function groupCardHTML(g,sub){
  return `<div class="card" data-group="${g.id}"><div class="poster"><div class="ph"><b>${esc(initials(g.title))}</b><span>${esc(g.title)}</span></div><div class="playov"><span>▶</span></div></div><h3>${esc(g.title)}</h3><p>${esc(sub)}</p></div>`;
}
function playRowHTML(path,title,n){
  return `<div class="ep"><span class="n">${n!=null?String(n).padStart(2,"0"):"♪"}</span><span class="t">${esc(title)}</span><button data-rplay="${escPath(path)}" data-rtitle="${esc(title)}">${IC("play")}Play</button></div>`;
}
function wirePlayRows(root,item,subtitleOf){
  root.querySelectorAll("[data-rplay]").forEach(b=>b.onclick=()=>{
    const p=decodeURIComponent(b.dataset.rplay);
    playInWindow(p,item.title,0,{id:item.id,kind:item.kind,title:item.title,
      subtitle:subtitleOf?subtitleOf(b.dataset.rtitle):"",badge:"",path:p})});
}

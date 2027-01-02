// ---- cases that are there at once: each one is drawn a single time, large and sharp, and the finished picture is
// kept on this computer. The Music page is kept as it was last, too. What is new is drawn while you look, and the
// rest while nobody touches the app.
const mxTilesOf=(()=>{
  const MAX=7000,here=new Map();let db=null,ready=null;
  const open=()=>new Promise((ok,no)=>{const q=indexedDB.open("flex-tiles",1);q.onupgradeneeded=()=>q.result.createObjectStore("t");q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
  const id=i=>i.kind==="music"?[i.fmt,i.mk,i.title,i.by,i.im].join("|"):i.cab?"cab|"+i.cab:[i.kind,i.id,(ebOf(i)||{}).c].join("|");let done=false;
  const load=()=>ready||(ready=(async()=>{try{db=await open();await new Promise((ok,no)=>{const q=db.transaction("t").objectStore("t").openCursor();q.onsuccess=()=>{const c=q.result;if(!c)return ok();here.set(c.key,{...c.value,u:""});c.continue()};q.onerror=no});
    if(here.size>MAX){const old=[...here].sort((a,b)=>(a[1].at||0)-(b[1].at||0)).slice(0,here.size-MAX+100),t=db.transaction("t","readwrite").objectStore("t");for(const [k] of old){here.delete(k);t.delete(k)}}}catch(e){console.warn("tiles",e)}done=true;return here})());
  const drop=x=>{for(const k of [...here.keys()])if(k.includes(x)){here.delete(k);try{db&&db.transaction("t","readwrite").objectStore("t").delete(k)}catch(e){}}};
  const get=i=>{const t=here.get(id(i));if(!t)return null;if(!t.u)t.u=URL.createObjectURL(t.b);return t};
  const html=i=>{const t=get(i);return t?`<img class="e3r" alt="" draggable="false" src="${t.u}" style="${t.css}">`:""};
  const put=(i,c)=>c.toBlob(b=>{if(!b)return;const k=id(i),was=here.get(k),t={b,css:c.style.cssText,w:c.width,at:Date.now()};here.set(k,{...t,u:""});if(was&&was.u)setTimeout(()=>URL.revokeObjectURL(was.u),4000);try{db&&db.transaction("t","readwrite").objectStore("t").put(t,k)}catch(e){}},"image/webp",.90);
  return {load,html,get,put,id,drop,has:i=>here.has(id(i)),get done(){return done},get size(){return here.size}}})();
mxTilesOf.load();
// the pages themselves
const mxViews={key:p=>"tf-mx-view-"+p,
  keep(v){if(!v||v.loading||v.failed||v.back||!/^(home|new|playlists|artists|albums|songs|history)$/.test(v.page)||!(v.shelves.length||v.tracks.length))return;const s={...v,tracks:v.tracks.slice(0,80),shelves:v.shelves.slice(0,14)};try{localStorage.setItem(this.key(v.page),JSON.stringify(s))}catch(e){}},
  last(p){try{const v=JSON.parse(localStorage.getItem(this.key(p))||"null");return v&&v.shelves?v:null}catch(e){return null}}};
// pressed before the player was there: done as soon as it is
const mxLater=[];
// ---- the cases nobody has looked at yet, one by one, only while the app is open and left alone
const tileWarm=(()=>{
  let last=performance.now(),list=null,at=0,sig="";const bad=new Set();for(const e of ["pointermove","pointerdown","keydown","wheel","scroll"])addEventListener(e,()=>{last=performance.now()},{passive:true,capture:true});
  const free=()=>document.visibilityState==="visible"&&document.hasFocus()&&performance.now()-last>2500&&!$("goIn")&&!$("cmRead")&&!$("whoPlays")&&!document.documentElement.classList.contains("vs-on")&&!$("playerOverlay").classList.contains("open")&&!goBusy&&Bab.level()!=="low";
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),order=()=>{const s=view+"|"+(libFilter?libFilter.type+libFilter.value:"")+"|"+LIB.games.length+"|"+rentals+"|"+mxFmt;if(s===sig)return;sig=s;at=0;const now=view==="games"&&libFilter&&libFilter.type==="system"?LIB.games.filter(g=>g.system===libFilter.value):[],al=StoreStock.albums(),mu=f=>al.map(a=>({id:"w",kind:"music",fmt:f,mk:a.k,title:a.t,by:a.k==="playlist"?"":a.by,im:a.im}));
    list=[...now,...(view==="music"&&mxFmt!=="plain"?mu(mxFmt):[]),...LIB.movies,...LIB.shows,...LIB.games.filter(g=>!CABINETS.has(g.system)),...["cd","vinyl","tape","8track"].flatMap(mu)]};
  (async()=>{await wait(9000);await mxTilesOf.load();for(;;){if(!free()||!eboxHave||!LIB.games){await wait(900);continue}order();const it=list[at++];if(!it){await wait(20000);sig="";continue}if(!ebOf(it)||mxTilesOf.has(it)||bad.has(mxTilesOf.id(it))){if(at%200===0)await wait(0);continue}
      let ok=false;try{ok=await boxCards.warm(it)}catch(e){console.warn("case",e)}if(!ok)bad.add(mxTilesOf.id(it));await new Promise(r=>window.requestIdleCallback?requestIdleCallback(r,{timeout:400}):setTimeout(r,60));await wait(12)}})();
  return {get left(){return list?list.length-at:-1},poke(){last=-1e6}}})();

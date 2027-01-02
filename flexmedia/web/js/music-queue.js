// ---- Music: the queue. What plays next, in the order you want it, and queues kept under a name to play again.
let mxLists=null,mxSaved=null,mxQTab=localStorage.getItem("tf-mx-qtab")==="saved"?"saved":"next",mxQOpen="",mxQHold=false,mxQName=false;
const MXQ={grip:'<path d="M5 8.5h14M5 15.5h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',plus:'<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'};Object.assign(MXI,MXQ);
const mxCount=n=>n===1?"1 song":n+" songs",mxNames=t=>(t.a||[]).map(a=>a[0]).join(", ");
// the kept queues live with the app's own settings; every change answers with all of them
async function mxKeep(o){const j=await(o?post("/api/music/lists",o):fetch("/api/music/lists").then(r=>r.json())).catch(()=>null);if(j&&j.lists)mxLists=j.lists;if(o&&!(j&&j.ok))toast(j&&j.error||"That didn\u2019t save. Try again.");if(mxPanel==="queue"&&mxQTab==="saved")mxSide();return j}
const mxKeepNew=async(name,songs)=>{const j=await mxKeep({do:"save",name,songs});if(j&&j.ok)toast(songs.length?`Saved \u201c${name}\u201d, ${mxCount(songs.length)}`:`Made \u201c${name}\u201d`);return j};
const mxKeepInto=async(l,songs)=>{const j=await mxKeep({do:"add",id:l.id,songs});if(j&&j.ok)toast(`Added to \u201c${l.name}\u201d`);return j};
const mxQRow=(t,i,o)=>`<div class="mxq${o.on?" on":""}" data-id="${esc(t.id)}" data-l="${o.l}" data-i="${i}">${o.on?'<span class="mxgrip" aria-hidden="true"></span>':`<button class="mxgrip" data-mgrip aria-label="Move ${esc(t.t)}. Use the up and down arrows." title="Drag to move">${mxi("grip")}</button>`}<button class="mxqs" ${o.l==="queue"?"data-mj":"data-mqplay"}><span class="mxim">${mxPic(t.im)}</span><span class="mxt"><b>${esc(t.t)}</b><small>${esc(mxNames(t))}</small></span></button>${o.on?"":`<button class="mxm" data-mqout aria-label="Take ${esc(t.t)} out" title="Take out">${mxi("x")}</button>`}</div>`;
function mxQueueHTML(){
  const tabs=`<header><h2>Queue</h2><button data-mxclose aria-label="Close">${mxi("x")}</button></header><div class="mxqt" role="tablist">${[["next","Up next"],["saved","My queues"]].map(([k,n])=>`<button role="tab" aria-selected="${mxQTab===k}" class="${mxQTab===k?"on":""}" data-mqtab="${k}">${n}</button>`).join("")}</div>`;
  if(mxQTab==="next"){const q=mxQueue,at=q.at==null?-1:q.at-q.from,left=q.list.length-at-1,more=(q.total||0)-q.from-q.list.length;
    const acts=q.list.length?`<div class="mxqa">${mxQName?`<label class="mxnew"><input placeholder="Name this queue\u2026" maxlength="60" aria-label="Name of this queue"><button data-mqsave>Save</button></label>`:`<button class="glassbtn" data-mqname>Save this queue</button>${left>0?'<button class="glassbtn" data-mqclear>Clear</button>':""}`}</div>`:"";
    return tabs+acts+`<div class="mxsl">${q.list.map((t,i)=>i<at?"":mxQRow(t,i+q.from,{l:"queue",on:i===at})).join("")}${more>0?`<p>And ${mxCount(more)} after that.</p>`:""}${left>0?"":`<p>${q.list.length?"Nothing after this yet. ":"Your queue is empty. "}Right-click a song, an album or a playlist and choose <b>Add to the queue</b>.</p>`}</div>`}
  if(!mxLists)return tabs+'<div class="mxsl"><p>Getting your queues\u2026</p></div>';
  const l=mxLists.find(x=>x.id===mxQOpen);
  if(!l)return tabs+`<div class="mxqa"><label class="mxnew"><input placeholder="New queue\u2026" maxlength="60" aria-label="Name of a new queue"><button data-mqnew>Make</button></label></div><div class="mxsl">${mxLists.map(x=>`<div class="mxql" data-q="${esc(x.id)}"><button class="mxqs" data-mqopen><span class="mxim">${mxPic((x.songs.find(s=>s.im)||{}).im)}</span><span class="mxt"><b>${esc(x.name)}</b><small>${mxCount(x.songs.length)}</small></span></button>${x.songs.length?`<button class="mxm" data-mqstart aria-label="Play ${esc(x.name)}" title="Play">${mxi("play")}</button>`:""}</div>`).join("")||"<p>No queues yet. Give one a name above, then right-click songs to put them in. Or save what is playing under <b>Up next</b>.</p>"}</div>`;
  return tabs+`<div class="mxqh" data-q="${esc(l.id)}"><button class="mxm" data-mqback aria-label="All my queues">${mxi("back")}</button>${mxQName?`<label class="mxnew"><input value="${esc(l.name)}" maxlength="60" aria-label="New name"><button data-mqrename>Save</button></label>`:`<span class="mxt"><b>${esc(l.name)}</b><small>${mxCount(l.songs.length)}</small></span>`}</div><div class="mxqa" data-q="${esc(l.id)}">${l.songs.length?`<button class="pillbtn" data-mqstart>${mxi("play")}Play</button><button class="glassbtn" data-mqend>Add to the queue</button>`:""}<button class="glassbtn" data-mqname>Rename</button><button class="glassbtn" data-mqdel>Delete</button></div><div class="mxsl">${l.songs.map((t,i)=>mxQRow(t,i,{l:"saved"})).join("")||"<p>Nothing in here yet. Right-click a song and choose <b>Add to one of my queues</b>.</p>"}</div>`;
}
function mxQueueDraw(s){
  if(mxQHold)return;const was=s.querySelector(".mxsl"),top=was?was.scrollTop:0,key=mxQTab+mxQOpen,typing=s.querySelector(".mxnew input"),kept=typing&&document.activeElement===typing&&s.dataset.k===key+mxQName?typing.value:null;
  s.innerHTML=mxQueueHTML();const n=s.querySelector(".mxsl");if(n&&s.dataset.k2===key)n.scrollTop=top;s.dataset.k2=key;s.dataset.k=key+mxQName;
  const i=s.querySelector(".mxnew input");if(i&&kept!==null){i.value=kept;i.focus()}
  if(mxQTab==="saved"&&!mxLists)mxKeep();
}
// the panel ends just above the player bar, wherever the page is
function mxFit(){const s=$("mxSide"),b=$("mxBar");if(!s||!mxPanel)return;const end=Math.min(b&&b.classList.contains("show")?b.getBoundingClientRect().top-14:1e6,innerHeight-16),h=Math.max(240,Math.round(end-Math.max(84,s.getBoundingClientRect().top)));if(Math.abs(h-(s._h||0))>1){s._h=h;s.style.height=h+"px"}}
addEventListener("scroll",mxFit,{passive:true});addEventListener("resize",mxFit);
// which songs may be heard: all of them, only clean ones or only explicit ones. The player itself keeps to it
const MX_EX=[["all","All songs","Clean and explicit"],["clean","Clean only","Leaves out songs marked explicit"],["only","Explicit","Leaves out a clean copy when there\u2019s an explicit one"]];
let mxEx=(k=>MX_EX.some(x=>x[0]===k)?k:"all")(localStorage.getItem("tf-mx-explicit"));
const mxExHTML=()=>`<button id="mxExBtn" class="${mxEx==="all"?"":"on"}" aria-haspopup="menu" title="Clean or explicit songs"><em aria-hidden="true">E</em><span>${MX_EX.find(x=>x[0]===mxEx)[1]}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
const mxExSend=()=>{if((dawnNow.words||0)!==MX_EX.findIndex(x=>x[0]===mxEx))mxDo({a:"words",to:mxEx})};
const mxExMenu=b=>{if($("mxExMenu")){$("mxExMenu").remove();return}const m=mxPop(b,MX_EX.map(([k,n,s])=>[k,`<b>${n}</b><small>${s}</small>`]),o=>{mxEx=o.dataset.k;localStorage.setItem("tf-mx-explicit",mxEx);$("mxExBtn").outerHTML=mxExHTML();mxDo({a:"words",to:mxEx});toast("Music: "+MX_EX.find(x=>x[0]===mxEx)[1].toLowerCase());mxSoon()});m.id="mxExMenu";m.setAttribute("aria-label","Clean or explicit songs");m.querySelectorAll("button").forEach(x=>{x.setAttribute("role","menuitemradio");x.setAttribute("aria-checked",x.dataset.k===mxEx)});m.querySelector("[aria-checked=true]").focus({preventScroll:true})};
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#mxExBtn");if(b)mxExMenu(b)});
// one song to another place: in the queue that plays, or in a kept one
function mxQMove(l,from,to){
  if(from===to)return;if(l==="queue"){const q=mxQueue,a=from-q.from,b=to-q.from;if(!q.list[a]||!q.list[b])return;q.list.splice(b,0,q.list.splice(a,1)[0]);mxDo({a:"move",i:from,to});mxSoon()}
  else{const k=mxLists.find(x=>x.id===mxQOpen);if(!k)return;k.songs.splice(to,0,k.songs.splice(from,1)[0]);mxKeep({do:"songs",id:k.id,songs:k.songs})}
  mxSide();
}
function mxQDrag(e,grip){
  const row=grip.closest(".mxq"),box=row.parentNode,l=row.dataset.l,from=+row.dataset.i;if(e.button)return;e.preventDefault();try{grip.setPointerCapture(e.pointerId)}catch(x){}mxQHold=true;row.classList.add("drag");let y=e.clientY,run=1;
  const place=()=>{const all=[...box.querySelectorAll(".mxq:not(.on)")],at=all.indexOf(row),up=all[at-1],dn=all[at+1],mid=r=>{const b=r.getBoundingClientRect();return b.top+b.height/2};if(up&&y<mid(up))up.before(row),place();else if(dn&&y>mid(dn))dn.after(row),place()};
  const roll=()=>{if(!run)return;const b=box.getBoundingClientRect(),d=y<b.top+44?-8:y>b.bottom-44?8:0;if(d){const t=box.scrollTop;box.scrollTop+=d;if(box.scrollTop!==t)place()}requestAnimationFrame(roll)};requestAnimationFrame(roll);
  grip.onpointermove=v=>{y=v.clientY;place()};
  const end=ok=>{if(!run)return;run=0;mxQHold=false;grip.onpointermove=grip.onpointerup=grip.onpointercancel=null;const all=[...box.querySelectorAll(".mxq:not(.on)")],low=Math.min(...all.map(r=>+r.dataset.i)),to=low+all.indexOf(row);if(ok&&to!==from)mxQMove(l,from,to);else mxSide()};
  grip.onpointerup=()=>end(true);grip.onpointercancel=()=>end(false);
}
function mxQClick(b,d){ // true: it was one of the queue's own buttons
  const q=b.closest("[data-q]"),l=mxLists&&mxLists.find(x=>x.id===(q?q.dataset.q:mxQOpen)),row=b.closest(".mxq"),i=row?+row.dataset.i:0,say=b.parentNode.querySelector("input"),name=say?say.value.trim():"";
  const play=(k,at)=>mxKeep({do:"play",id:l.id,k,i:at||0}).then(j=>{if(j&&j.ok&&k==="now")toast(`Playing \u201c${l.name}\u201d`);mxSoon()}),field=()=>{const f=$("mxSide").querySelector(".mxnew input");if(f){f.focus();f.select()}};
  if("mqtab"in d){mxQTab=d.mqtab;mxQOpen="";mxQName=false;localStorage.setItem("tf-mx-qtab",mxQTab);mxSide();if(mxQTab==="saved")mxKeep()}
  else if("mqopen"in d){mxQOpen=l.id;mxQName=false;mxSide()}
  else if("mqback"in d){mxQOpen="";mxQName=false;mxSide()}
  else if("mqname"in d){mxQName=true;mxSide();field()}
  else if("mqsave"in d){if(!name)return say.focus(),true;mxQName=false;mxKeepNew(name,mxQueue.list.slice(Math.max(0,(mxQueue.at==null?0:mxQueue.at)-mxQueue.from)));mxSide()}
  else if("mqrename"in d){if(!name)return say.focus(),true;mxQName=false;mxKeep({do:"name",id:l.id,name}).then(()=>mxSide())}
  else if("mqnew"in d){if(!name)return say.focus(),true;say.blur();mxKeepNew(name,[])}
  else if("mqdel"in d){if(!d.sure){d.sure=1;b.textContent="Press again to delete";setTimeout(()=>{if(b.isConnected){delete d.sure;b.textContent="Delete"}},3500);return true}mxQOpen="";mxKeep({do:"delete",id:l.id}).then(j=>{if(j&&j.ok)toast(`Deleted \u201c${l.name}\u201d`)})}
  else if("mqstart"in d){mxIn="";play("now")}
  else if("mqend"in d)play("end");
  else if("mqplay"in d){mxIn="";play("now",i)}
  else if("mqclear"in d){const at=mxQueue.at==null?0:mxQueue.at-mxQueue.from+1;mxQueue.list.length=at;mxQueue.total=mxQueue.from+at;mxDo({a:"clear"});mxSide();mxSoon()}
  else if("mqout"in d){if(row.dataset.l==="queue"){mxQueue.list.splice(i-mxQueue.from,1);if(mxQueue.total)mxQueue.total--;mxDo({a:"out",i});mxSoon()}else{l.songs.splice(i,1);mxKeep({do:"songs",id:l.id,songs:l.songs})}mxSide()}
  else if("mgrip"in d);
  else return false;
  return true;
}
// a small menu by a button or by the mouse: items are [key, words], act gets the key
function mxPop(at,items,act){
  document.querySelectorAll(".mxmenu").forEach(m=>m.remove());const m=document.createElement("div");m.className="mxmenu";m.setAttribute("role","menu");document.body.append(m);
  const place=()=>{const w=m.offsetWidth,h=m.offsetHeight,r=at.x!==undefined&&!at.getBoundingClientRect?{right:at.x+w,top:at.y,bottom:at.y-6}:at.getBoundingClientRect();m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+"px";m.style.top=(r.bottom+h+8>innerHeight?Math.max(8,Math.min(innerHeight-h-8,r.top-h-6)):r.bottom+6)+"px"};
  const shut=e=>{if(!e||!m.contains(e.target)){m.remove();removeEventListener("pointerdown",shut,true);removeEventListener("keydown",key,true)}},key=e=>{if(!m.isConnected)return shut();const all=[...m.querySelectorAll("button")],i=all.indexOf(document.activeElement),d={ArrowDown:1,ArrowUp:-1}[e.key];if(e.key==="Escape"){e.stopPropagation();shut();at.focus&&at.focus()}else if(d&&all.length){e.preventDefault();e.stopPropagation();all[(i+d+all.length)%all.length].focus()}};
  const show=x=>{m.innerHTML=x;place();const f=m.querySelector("input,button");if(f)f.focus({preventScroll:true})};show(items.map(([k,x])=>`<button role="menuitem" data-k="${k}">${x}</button>`).join(""));
  setTimeout(()=>{addEventListener("pointerdown",shut,true);addEventListener("keydown",key,true)});
  m.addEventListener("click",e=>{const b=e.target.closest("button");if(b&&act(b,{m,show,shut})!==false)shut()});return m;
}
// which of my queues: a new one, or one that is there. Used by the song menu, the cards and an open album
async function mxPickQueue(p,songs){
  if(!mxLists)await mxKeep();p.show(`<label class="mxnew"><input placeholder="New queue\u2026" maxlength="60" aria-label="Name of a new queue"><button data-k="qnew">Make</button></label>`+(mxLists||[]).map(l=>`<button role="menuitem" data-k="qto" data-to="${esc(l.id)}">${esc(l.name)}</button>`).join(""));mxSaved=songs;
}
function mxPicked(b,p){ // the second half of mxPickQueue
  if(b.dataset.k==="qnew"){const f=p.m.querySelector("input"),n=f.value.trim();if(!n){f.focus();return false}mxKeepNew(n,mxSaved)}else if(b.dataset.k==="qto")mxKeepInto(mxLists.find(l=>l.id===b.dataset.to),mxSaved);else return null;return true;
}
function mxCardMenu(at,k,id,title,songs){ // an album, a playlist or an artist, as a whole
  mxPop(at,[["now","Play"],["next","Play next"],["end","Add to the queue"],...(songs&&songs.length?[["mine","Add to one of my queues"]]:[])],(b,p)=>{const x=b.dataset.k,done=mxPicked(b,p);if(done!==null)return done;
    if(x==="mine"){mxPickQueue(p,songs);return false}if(x==="now"){mxIn="";mxDo({a:"all",k,id});toast("Playing "+title)}else{mxDo({a:"addall",k,id,next:x==="next"});toast(x==="next"?"Plays next: "+title:"Adding "+title+" to the queue")}mxSoon()});
}
// the right mouse button on anything in Music
function mxRight(e){
  const t=e.target,at={x:e.clientX,y:e.clientY};if(t.closest("input,textarea"))return;const row=t.closest(".mxs,.mxq"),c=t.closest(".mxc"),h=t.closest(".mxhead"),bar=t.closest("#mxBar");if(!row&&!c&&!h&&!bar)return;e.preventDefault();
  if(row){mxMenu(row,at);return}
  if(c){const s=+c.dataset.row,x=mxView&&((mxView.shelves[s]||{}).cards||[]).find(y=>y.id===c.dataset.id&&y.k===c.dataset.mk);if(!x)return;if(x.k==="song"){c.dataset.l="row";c.dataset.s=s;mxMenu(c,at);delete c.dataset.l}else mxCardMenu(at,x.k,x.id,x.t);return}
  if(h){const v=mxView.head||{};if(v.id)mxCardMenu(at,v.k,v.id,v.title,mxView.tracks);return}
  const n=dawnNow,i=mxQueue?mxQueue.list.findIndex(y=>y.id===n.id):-1;if(i>=0)mxMenu({dataset:{id:n.id,l:"queue"}},at);
}

// ---- Music: a page like any other. The player has no window; it says what is on each
// of its pages, and this draws it with the theme, the background and the cards of the app.
let mxView=null,mxQueue=null,mxTimer=null,mxSeen={},mxState="",mxPanel=localStorage.getItem("tf-mx-panel")||"",mxBusy=false,mxToast="",mxDrag=false,mxLaunched=0,mxLine=-1;
const mxDo=o=>{if($("mx")&&mxState!=="ready"&&!/^(hello|words|volume)$/.test(o.a)){mxLater.push(o);toast("Starting your music\u2026");return Promise.resolve()}return dawnSend("do "+JSON.stringify(o))},mxTime=s=>{s=Math.max(0,Math.round(s||0));const h=s/3600|0,m=(s%3600)/60|0;return (h?h+":"+String(m).padStart(2,"0"):m)+":"+String(s%60).padStart(2,"0")};
const mxPos=()=>{const n=dawnNow;return Math.min(n.dur||1e9,(n.pos||0)+(n.playing&&!n.buffering?Math.max(0,Date.now()-(n.at||0))/1000:0))};
const mxPic=(u,c="")=>u?`<img loading="lazy" referrerpolicy="no-referrer" class="${c}" src="${esc(u)}" alt="" onerror="this.remove()">`:"";
const MXI={play:'<path d="M8 5.2v13.6a.9.9 0 0 0 1.4.75l10.4-6.8a.9.9 0 0 0 0-1.5L9.4 4.45A.9.9 0 0 0 8 5.2z"/>',pause:'<rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/>',next:'<path d="M5 6.2v11.6a.8.8 0 0 0 1.25.66L15 12.6V18a1 1 0 0 0 2 0V6a1 1 0 0 0-2 0v5.4L6.25 5.54A.8.8 0 0 0 5 6.2z"/>',prev:'<path d="M19 6.2v11.6a.8.8 0 0 1-1.25.66L9 12.6V18a1 1 0 0 1-2 0V6a1 1 0 0 1 2 0v5.4l8.75-5.86A.8.8 0 0 1 19 6.2z"/>',heart:'<path d="M12 20.3S3.5 15.6 3.5 9.4A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.5c0 6.2-8.5 10.9-8.5 10.9z"/>',shuffle:'<path d="M4 7h3.2c1.5 0 2.7.8 3.5 2l3 6c.8 1.2 2 2 3.5 2H20M4 17h3.2c1.5 0 2.7-.8 3.5-2l.6-1.1M13.2 9.8l.5-.8c.8-1.2 2-2 3.5-2H20M17.6 4.6 20 7l-2.4 2.4M17.6 14.6 20 17l-2.4 2.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',repeat:'<path d="M5 11V9.5A3.5 3.5 0 0 1 8.500 6H19M16.500 3.400 19 6l-2.500 2.600M19 13v1.500a3.500 3.500 0 0 1-3.500 3.500H5M7.500 20.600 5 18l2.500-2.600" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',list:'<path d="M4 6h12M4 11h12M4 16h7M15.500 14.500v5l4.200-2.500z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',words:'<path d="M5 5h14a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500h-7l-4 3.600V16H5a1.500 1.500 0 0 1-1.500-1.500v-8A1.500 1.500 0 0 1 5 5zM7.500 9h9M7.500 12h6" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/>',vol:'<path d="M4 9.500v5h3.200L12 18.500v-13L7.200 9.500z"/><path d="M15 9.200a4 4 0 0 1 0 5.600M17.500 6.800a7.400 7.400 0 0 1 0 10.400" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',more:'<circle cx="5.500" cy="12" r="1.700"/><circle cx="12" cy="12" r="1.700"/><circle cx="18.500" cy="12" r="1.700"/>',down:'<path d="M12 4v10M7.800 10.300 12 14.500l4.200-4.200M5 19h14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',back:'<path d="M14.500 5.500 8 12l6.500 6.500" fill="none" stroke="currentColor" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round"/>',x:'<path d="M6.500 6.500l11 11M17.500 6.500l-11 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'};
const mxi=k=>`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${MXI[k]}</svg>`;
const mxBy=a=>(a||[]).map(([n,i])=>i?`<button class="mxlink" data-mo="artist" data-id="${esc(i)}">${esc(n)}</button>`:`<span>${esc(n)}</span>`).join(", ");
// ---- music as cassettes: an album, a playlist or a song is a tape in its case, with the cover on the card
const mxTapes=new Map();
// what the albums are, and with that the player they go into; one list at the top of the page
const MX_FMT=[["cd","CDs","The silver boombox plays them"],["tape","Cassettes","The black boombox plays them"],["vinyl","Vinyl","The record player plays it"],["8track","8-tracks","The 8-track player plays them"],["plain","Just the covers","Plays right away"]];
let mxFmt=(()=>{const g=k=>localStorage.getItem(k),f=g("tf-mx-format");if(g("tf-cassettes")==="0"||g("tf-boombox")==="0"){localStorage.removeItem("tf-cassettes");localStorage.removeItem("tf-boombox");localStorage.setItem("tf-mx-format","plain");return "plain"}return MX_FMT.some(x=>x[0]===f)?f:"tape"})();
const mxFmtHTML=()=>`<button id="mxFmtBtn" aria-haspopup="menu" aria-expanded="false" title="What your music is played on"><span>${MX_FMT.find(x=>x[0]===mxFmt)[1]}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
function mxFmtMenu(b){
  const old=$("mxFmtMenu");if(old){old.remove();b.setAttribute("aria-expanded","false");return}
  const m=document.createElement("div");m.id="mxFmtMenu";m.className="mxmenu";m.setAttribute("role","menu");m.setAttribute("aria-label","What your music is played on");
  m.innerHTML=MX_FMT.map(([k,n,s])=>`<button role="menuitemradio" aria-checked="${k===mxFmt}" data-f="${k}"><b>${n}</b><small>${s}</small></button>`).join("");document.body.appendChild(m);b.setAttribute("aria-expanded","true");
  const r=b.getBoundingClientRect();m.style.left=Math.max(10,Math.min(r.right-m.offsetWidth,innerWidth-m.offsetWidth-10))+"px";m.style.top=Math.min(r.bottom+8,innerHeight-m.offsetHeight-10)+"px";
  const shut=back=>{m.remove();document.removeEventListener("pointerdown",away,true);removeEventListener("scroll",gone,true);removeEventListener("resize",gone);const q=$("mxFmtBtn");if(q){q.setAttribute("aria-expanded","false");if(back)q.focus({preventScroll:true})}},away=e=>{if(!m.contains(e.target)&&!e.target.closest("#mxFmtBtn"))shut()},gone=()=>shut();
  document.addEventListener("pointerdown",away,true);addEventListener("scroll",gone,true);addEventListener("resize",gone);
  const all=[...m.children];all.find(x=>x.dataset.f===mxFmt).focus({preventScroll:true});
  m.addEventListener("keydown",e=>{const i=all.indexOf(document.activeElement),d={ArrowDown:1,ArrowUp:-1}[e.key];if(d){e.preventDefault();e.stopPropagation();all[(i+d+all.length)%all.length].focus()}else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();shut(true)}else if(e.key==="Tab")shut()});
  m.addEventListener("click",e=>{const o=e.target.closest("[data-f]");if(!o)return;const f=o.dataset.f;shut(true);if(f===mxFmt)return;mxFmt=f;localStorage.setItem("tf-mx-format",f);mxIn="";$("mxFmtBtn").firstChild.textContent=MX_FMT.find(x=>x[0]===f)[1];mxBar();mxDraw()});
}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#mxFmtBtn");if(b)mxFmtMenu(b)});
const mxArtUrl=u=>/^https:/.test(u||"")?"/musicart?u="+encodeURIComponent(u.replace(/=w\d+-h\d+/,"=w544-h544")):u;
const mxPicOf=u=>u?picOf(mxArtUrl(u)):Promise.resolve(null);
const mxTone=art=>{if(!art)return [200,58,40];const s=document.createElement("canvas");s.width=s.height=12;const x=s.getContext("2d",{willReadFrequently:true});x.drawImage(art,0,0,12,12);const d=x.getImageData(0,0,12,12).data;const B=[...Array(13)].map(()=>[0,0,0,0]);for(let i=0;i<d.length;i+=4){const q=[d[i],d[i+1],d[i+2]],a=Math.max(...q),b=Math.min(...q),f=a-b,h=f<26?12:Math.floor(((a===q[0]?(q[1]-q[2])/f+6:a===q[1]?(q[2]-q[0])/f+2:(q[0]-q[1])/f+4)%6)*2),w=h===12?.25:f/(a+1)*(a/255+.3);B[h][3]+=w;for(let k=0;k<3;k++)B[h][k]+=q[k]*w}
  const m=B.reduce((x,y)=>y[3]>x[3]?y:x),W=m[3]||1,c=m.slice(0,3);return c.map(v=>Math.round(v/W))};
const mxLines=(x,t,w,fs,font,max=2)=>{const say=f=>{x.font=font.replace("$",f);const out=[];let l="";for(const q of t.split(/\s+/)){const n=l?l+" "+q:q;if(l&&x.measureText(n).width>w){out.push(l);l=q}else l=n}if(l)out.push(l);return out};let f=fs,o=say(f);while((o.length>max||o.some(l=>x.measureText(l).width>w))&&f>fs*.5){f*=.92;o=say(f)}
  o=o.slice(0,max);o=o.map((l,i)=>{let q=l;const cut=i===max-1&&say(f).length>max;if(cut)q+="\u2026";while(x.measureText(q).width>w&&q.length>2)q=q.replace(/.\u2026?$/,"")+"\u2026";return q});return [o,f]};
// the folded card: the cover square at the top with the name under it, the name again on the spine
async function mxCardSheet(item,M,small){
  const real=mxReal(item),W=small?1000:1700,H=Math.round(W/1.39),art=(real.front&&await picOf(real.front))||await mxPicOf(item.im),tall=art&&art.height>art.width*1.22&&art.height<art.width*1.9,tone=mxTone(art),lum=tone[0]*.3+tone[1]*.59+tone[2]*.11,mix=item.mk==="playlist",U=M.fit.uv,R=f=>[f.r[0]*W,(1-f.r[3])*H,(f.r[2]-f.r[0])*W,(f.r[3]-f.r[1])*H];
  const bg=mix?"#f4f1e6":`rgb(${tone.map(v=>Math.round(v*Math.min(1,78/Math.max(40,lum))))})`,ink=mix?"#1f2c6b":"#fff",face=mix?'700 $px "Segoe Print","Comic Sans MS",cursive':'800 $px "Segoe UI",Arial,sans-serif';
  return vCan(W,H,x=>{x.fillStyle=bg;x.fillRect(0,0,W,H);x.imageSmoothingQuality="high";
    const [fx,fy,fw,fh]=R(U.front);if(tall)vFit(x,art,fx,fy,fw,fh);else if(art)vFit(x,art,fx,fy,fw,fw);else{x.fillStyle=`rgb(${tone})`;x.fillRect(fx,fy,fw,fw)}
    if(mix){x.strokeStyle="rgba(70,110,170,.45)";x.lineWidth=2;for(let y=fy+fw+fh*.115;y<fy+fh-10;y+=fh*.092){x.beginPath();x.moveTo(fx+16,y);x.lineTo(fx+fw-16,y);x.stroke()}}
    if(!tall){const [l,f]=mxLines((x),item.title,fw*.90,fh*.078,face);x.fillStyle=ink;x.textAlign="left";x.textBaseline="alphabetic";let y=fy+fw+fh*.022+f*.92;for(const q of l){x.fillText(q,fx+fw*.05,y);y+=f*1.16}
    if(item.by){const [b,g]=mxLines(x,item.by,fw*.90,fh*.046,mix?face:'600 $px "Segoe UI",Arial,sans-serif',1);x.globalAlpha=.84;x.fillText(b[0]||"",fx+fw*.05,Math.min(y+g*.25,fy+fh-g*.5));x.globalAlpha=1}}
    const [sx,sy,sw,sh]=R(U.left);x.save();x.translate(sx+sw/2,sy+sh/2);x.rotate(Math.PI/2);x.textAlign="center";x.textBaseline="middle";const t=item.by&&!mix?item.title+"  \u00b7  "+item.by:item.title,[o]=mxLines(x,t,sh*.92,sw*.62,face,1);x.fillText(o[0]||"",0,0);x.restore();
    if(U.back){const [bx,by,bw,bh]=R(U.back);x.strokeStyle=mix?"rgba(70,110,170,.4)":"rgba(255,255,255,.28)";x.lineWidth=2;for(let q=by+bh*.09;q<by+bh*.95;q+=bh*.075){x.beginPath();x.moveTo(bx+14,q);x.lineTo(bx+bw-14,q);x.stroke()}}});
}
// the tape itself: smoke grey with a printed label for an album, white and written by hand for a playlist, clear for a song
async function mxCassette(item){
  const M=(await triList()).has("own-tape")?await Tri.load("own-tape"):null;if(!M||!Tri.gl)return null;const hand=item.mk==="playlist",real=mxReal(item),scan=real.medium&&await picOf(real.medium),whole=scan&&scan.width/scan.height>1.48&&scan.width/scan.height<1.72,art=hand?null:await mxArtOf(item,real),tone=mxTone(art),lum=tone[0]*.3+tone[1]*.59+tone[2]*.11,k=Math.min(1,96/Math.max(40,lum)),col=`rgb(${tone.map(v=>Math.round(v*k))})`;
  const T=vCan(1400,609,(x,W,H)=>{if(whole){x.imageSmoothingQuality="high";x.drawImage(scan,scan.width*.0378,scan.height*.0987,scan.width*.926,scan.height*.633,0,0,W,H);return} // the label on the real tape
    x.fillStyle=hand?"#f3efe2":"#eee9dc";x.fillRect(0,0,W,H);x.textBaseline="middle";x.textAlign="left";const ink="#1b1c20";
    if(hand){x.fillStyle="#cf2a2a";x.fillRect(0,0,W,H*.045);x.strokeStyle="rgba(60,90,150,.45)";x.lineWidth=2.5;for(const y of [.20,.335]){x.beginPath();x.moveTo(W*.10,H*y);x.lineTo(W*.965,H*y);x.stroke()}x.fillStyle="#1f2c6b";const [l,f]=mxLines(x,item.title,W*.82,H*.145,'700 $px "Segoe Print","Comic Sans MS",cursive',1);x.fillText(l[0]||"",W*.11,H*.135);x.fillStyle=ink;x.font=`800 ${H*.13}px Arial`;x.fillText("A",W*.030,H*.15)}
    else{x.fillStyle=col;x.fillRect(0,0,W,H*.265);x.fillStyle="#fff";const [l,f]=mxLines(x,item.title,W*.76,H*.125,'800 $px "Segoe UI",Arial,sans-serif',1);x.fillText(l[0]||"",W*.035,H*.135);x.textAlign="right";x.font=`800 ${H*.10}px "Segoe UI",Arial`;x.fillText("SIDE 1",W*.968,H*.138);x.textAlign="left";x.fillStyle=ink;if(item.by){const [b,g]=mxLines(x,item.by,W*.62,H*.072,'700 $px "Segoe UI",Arial,sans-serif',1);x.fillText(b[0]||"",W*.035,H*.345)}x.textAlign="right";x.font=`600 ${H*.046}px "Segoe UI",Arial`;x.fillText("STEREO",W*.968,H*.335)}
    x.fillStyle=ink;x.globalAlpha=.8;x.textAlign="left";x.font=`500 ${H*.031}px "Segoe UI",Arial`;const y=H*.925;x.fillText(hand?"NOISE REDUCTION  ON / OFF":"All rights reserved. Unauthorized copying prohibited.",W*.035,y);x.textAlign="right";x.fillText(hand?"C-90  TYPE II":"Made for home use",W*.965,y);x.globalAlpha=.22;x.fillRect(W*.035,H*.875,W*.93,2)});
  const lm=triMat({T:[T,null,null,null],s:.46}),shell=hand?{c:[.80,.79,.76,1],s:.62}:item.mk==="song"?{c:[.74,.80,.86,.30],s:.90,a:2}:{c:[.055,.058,.064,1],s:.66};let first=true;
  const P=M.parts.map(p=>({...p,keep:true,own:false,lab:p.node==="label"&&first?(first=false,true):false,mat:p.node==="label"?lm:p.mat.n==="shell"?{...p.mat,...shell}:p.mat}));
  return [...P.filter(p=>p.mat.a<2),...P.filter(p=>p.mat.a>=2)];
}
const mxTapeFor=(c,k)=>{if(mxFmt==="plain"||k==="artist"||!eboxHave||!ebFile(VBOX.cass,eboxHave))return "";const fmt=mxFmt;if(!ebFile(ebOf({kind:"music",fmt}),eboxHave))return "";const key="mx:"+fmt+":"+k+":"+(c.id||c.t);mxTapes.delete(key);mxTapes.set(key,{id:key,kind:"music",fmt,mk:k,title:String(c.t||"Music"),by:k==="playlist"?"":String(c.by!==undefined?c.by:c.s||"").replace(/^(Album|Single|EP|Song|Playlist)\s*[\u2022\u00b7]\s*/i,"").split(/\s*[\u2022\u00b7]\s*/)[0],im:c.im||""});while(mxTapes.size>900)mxTapes.delete(mxTapes.keys().next().value);
  const done=mxTilesOf.html(mxTapes.get(key));
  return `<div class="poster cartpak e3box e3mx${done?" e3rest":""}" data-eb="${esc(key)}" style="--car:${{cd:1.136,vinyl:1,"8track":.753}[fmt]||.70}">${done}<span class="e3f">${done?"":mxPic(c.im)}</span>`};
// what goes into the boombox for a card, and for the album or playlist that is open
const mxPut=(k,c)=>({key:k+":"+(c.id||c.t),mk:k,title:String(c.t||"Music"),by:String(c.by!==undefined?c.by:c.s||"").replace(/^(Album|Single|EP|Song|Playlist)\s*[\u2022\u00b7]\s*/i,"").split(/\s*[\u2022\u00b7]\s*/)[0],im:c.im||"",fmt:mxFmt});
const mxPutHead=()=>{const h=mxView&&mxView.head||{};return /^(album|playlist)$/.test(h.k)?mxPut(h.k,{id:h.id,t:h.title,by:(h.by||[]).map(a=>a[0]).join(", "),im:h.im,s:h.sub}):null};
const mxCard=(c,s,i)=>`<div class="card mxc${c.r?" round":""}" tabindex="0" role="button" data-mk="${c.k}" data-id="${esc(c.id)}" data-row="${s}">${!c.r&&mxTapeFor(c,c.k)||`<div class="poster">`}<div class="ph"><b>${esc(initials(c.t||"Music"))}</b></div>${mxPic(c.im)}<button class="mxgo" tabindex="-1" aria-label="Play ${esc(c.t)}">${mxi("play")}</button><button class="mxcm" data-mcm tabindex="-1" aria-haspopup="menu" aria-label="More for ${esc(c.t)}">${mxi("more")}</button></div><h3>${esc(c.t)}</h3><p>${esc(c.s||"")}</p></div>`;
const mxSong=(t,l,s,n)=>`<div class="mxs${dawnNow.id===t.id?" on":""}" data-id="${esc(t.id)}" data-l="${l}" data-s="${s}"><button class="mxn" data-mp aria-label="Play ${esc(t.t)}"><i>${n}</i>${mxi("play")}</button><span class="mxim" data-mp>${mxPic(t.im)}</span><span class="mxt"><button data-mp><b>${esc(t.t)}</b>${t.e?'<em title="Explicit">E</em>':""}</button><small>${mxBy(t.a)}</small></span><span class="mxal">${t.al?(t.al[1]?`<button class="mxlink" data-mo="album" data-id="${esc(t.al[1])}">${esc(t.al[0])}</button>`:esc(t.al[0])):""}</span>${t.dl?`<span class="mxdl" title="On this computer">${mxi("down")}</span>`:"<span></span>"}<button class="mxh${t.l?" on":""}" data-mh aria-pressed="${!!t.l}" aria-label="Like ${esc(t.t)}">${mxi("heart")}</button><time>${t.d?mxTime(t.d):""}</time><button class="mxm" data-mm aria-label="More for ${esc(t.t)}">${mxi("more")}</button></div>`;
function mxHead(v){const h=v.head||{},k=h.k;if(!h.title)return "";const tape=/^(album|playlist)$/.test(k)&&mxTapeFor({id:h.id,t:h.title,by:(h.by||[]).map(a=>a[0]).join(", "),im:h.im,s:h.sub},k);
  return `<div class="mxhead${k==="artist"?" artist":""}"${k==="artist"&&h.wide?` style="--wide:url('${esc(h.wide).replace(/'/g,"%27")}')"`:""}>${v.back?`<button class="mxback" data-mb aria-label="Back">${mxi("back")}</button>`:""}<div class="mxart${k==="artist"?" round":""}${tape?" tape card":""}">${tape?tape+"</div>":""}<div class="ph"${tape?" hidden":""}><b>${esc(initials(h.title))}</b></div>${tape?"":mxPic(h.im)}</div><div class="mxinfo"><small>${{album:"Album",playlist:"Playlist",artist:"Artist"}[k]||""}</small><h1>${esc(h.title)}</h1><p>${h.by&&h.by.length?mxBy(h.by)+(h.sub?" \u00b7 ":""):""}${esc(h.sub||"")}</p><div class="mxacts"><button class="pillbtn" data-ma="play">${mxi("play")}Play</button><button class="glassbtn" data-ma="mix">${mxi("shuffle")}Shuffle</button><button class="glassbtn" data-ma="enq" aria-haspopup="menu">${mxi("list")}Queue</button>${k==="artist"?(h.follow===null||h.follow===undefined?"":`<button class="glassbtn${h.follow?" on":""}" data-ma="follow">${h.follow?"Following":"Follow"}</button>`):`${h.own?"":`<button class="glassbtn${h.saved?" on":""}" data-ma="save">${h.saved?"In your library":"Add to library"}</button>`}<button class="glassbtn" data-ma="keepall">${mxi("down")}Download</button>`}</div>${h.about?`<details><summary>About</summary><p>${esc(h.about)}</p></details>`:""}</div></div>`}
const MXNAME={home:"",new:"New",playlists:"Your playlists",artists:"Your artists",albums:"Your albums",songs:"",history:"Recently played",downloads:"Downloads",search:""};
function mxDraw(){
  const box=$("mxBody");if(!box||!mxView)return;const v=mxView,h=v.head||{},keep={};box.querySelectorAll(".mxrow").forEach(r=>keep[r.dataset.k]=r.scrollLeft);
  let o=mxHead(v);const plain=!h.title&&MXNAME[v.page];if(plain)o+=`<h2 class="mxh2">${plain}</h2>`;
  if(v.page==="search")o+=`<div class="mxsub">${v.back?`<button class="mxback" data-mb aria-label="Back">${mxi("back")}</button>`:""}<h2 class="mxh2">${h.q?`Results for \u201c${esc(h.q)}\u201d`:"Search songs, artists and albums"}</h2></div>`;
  if(h.chips&&h.chips.length)o+=`<div class="mxchips">${h.chips.map(([t,p,on])=>`<button class="${on?"on":""}" data-mc="${esc(p||"")}">${esc(t)}</button>`).join("")}</div>`;
  const songs=v.tracks.length?`<div class="mxlist">${v.tracks.map((t,i)=>mxSong(t,"main",0,i+1)).join("")}</div>`:"";
  const rows=v.shelves.map((s,i)=>s.songs?`<section class="mxsec">${s.t?`<h2 class="mxh2">${esc(s.t)}</h2>`:""}<div class="mxlist cols">${s.songs.map((t,j)=>mxSong(t,"row",i,j+1)).join("")}</div></section>`:`<section class="mxsec">${s.st?`<small class="mxst">${esc(s.st)}</small>`:""}${s.t?`<h2 class="mxh2">${esc(s.t)}</h2>`:""}<div class="${s.t?"mxrow":"mxgrid"}" data-k="${esc(s.t+i)}">${s.cards.map((c,j)=>mxCard(c,i,j)).join("")}</div></section>`).join("");
  if(v.page==="artist"||h.k==="artist")o+=(songs?`<h2 class="mxh2">Popular</h2>`:"")+songs+rows;else if(v.page==="search")o+=rows.split("</section>").slice(0,1).join("")+(v.shelves.length?"</section>":"")+(songs?`<h2 class="mxh2">Songs</h2>`:"")+songs+rows.split("</section>").slice(1).join("</section>");else o+=songs+rows;
  if(!v.tracks.length&&!v.shelves.length){
    if(v.failed)o+=`<div class="mxempty"><b>That didn\u2019t load</b><button class="pillbtn" data-ma="again">Try again</button></div>`;
    else if(v.loading)o+=`<div class="mxwait">${"<i></i>".repeat(12)}</div>`;
    else if(v.page!=="search"||h.q)o+=`<div class="mxempty"><b>${{downloads:"Nothing downloaded yet",history:"Nothing played yet",search:"Nothing found"}[v.page]||"Nothing here yet"}</b>${v.hid?`<p>${mxCount(v.hid)} left out, because <b>${MX_EX.find(x=>x[0]===mxEx)[1]}</b> is on.</p>`:""}${!v.signed&&/^(playlists|artists|albums|songs|history)$/.test(v.page)?`<p>Sign in to see your own music here.</p><button class="pillbtn" data-ma="account">Sign in</button>`:""}</div>`;
  }
  if(v.hid&&(v.tracks.length||v.shelves.length))o+=`<p class="mxhid">${mxCount(v.hid)} left out, because <b>${MX_EX.find(x=>x[0]===mxEx)[1]}</b> is on.</p>`;
  if(h.more)o+=`<div class="mxend" id="mxEnd"><i></i><i></i><i></i></div>`;
  box.innerHTML=o;box.querySelectorAll(".mxrow").forEach(r=>r.scrollLeft=keep[r.dataset.k]||0);
  const e=$("mxEnd");if(e){mxDraw.io&&mxDraw.io.disconnect();mxDraw.io=new IntersectionObserver(l=>{if(l[0].isIntersecting)mxDo({a:"more"})},{rootMargin:"900px"});mxDraw.io.observe(e)}
  document.documentElement.classList.toggle("mx-art",false);
}
function mxBar(){
  const b=$("mxBar"),n=dawnNow;if(!b)return;b.classList.toggle("show",!!n.title);if(!n.title)return;b.dataset.f=mxFmt;b.toggleAttribute("data-run",!!n.playing&&!n.buffering);
  if(b.dataset.id!==n.id+n.title){b.dataset.id=n.id+n.title;if(n.playing)MemberCard.note("music",n.id,n.title);const im=b.querySelector(".mxbim");im.innerHTML=mxPic((n.art||"").replace(/=w\d+-h\d+/,"=w240-h240"));b.querySelector(".mxbt b").textContent=n.title;b.querySelector(".mxbt small").innerHTML=mxBy(n.artists&&n.artists.length?n.artists:[[n.artist||"",null]]);
    document.querySelectorAll(".mxs").forEach(r=>r.classList.toggle("on",r.dataset.id===n.id))}
  const set=(k,on)=>{const x=b.querySelector(`[data-mx="${k}"]`);x.classList.toggle("on",!!on);x.setAttribute("aria-pressed",!!on);return x};
  const p=b.querySelector('[data-mx="toggle"]'),want=n.buffering?"wait":n.playing?"pause":"play";if(p.dataset.k!==want){p.dataset.k=want;p.innerHTML=want==="wait"?'<i class="mxspin"></i>':mxi(want);p.setAttribute("aria-label",n.playing?"Pause":"Play")}
  set("like",n.liked);set("shuffle",n.shuffle);const r=set("repeat",n.repeat>0);r.dataset.one=n.repeat===2?"1":"";set("queue",mxPanel==="queue");set("words",mxPanel==="words");
  const vol=$("mxVol");if(document.activeElement!==vol||!mxDrag)vol.value=Math.round((n.volume??1)*100);vol.style.setProperty("--p",vol.value+"%");mxTick();
}
function mxTick(){
  mxFit();
  const s=$("mxSeek"),n=dawnNow;if(!s||mxDrag==="seek")return;const p=mxPos(),d=n.dur||0;s.max=Math.max(1,Math.round(d));s.value=p;s.style.setProperty("--p",(d?p/d*100:0)+"%");$("mxAt").textContent=mxTime(p);$("mxLen").textContent=mxTime(d);
  if(mxPanel==="words"&&mxQueue&&mxQueue.words){const t=p*1000,w=mxQueue.words;let i=-1;if(w.some(x=>x[0]>0))for(let k=0;k<w.length&&w[k][0]<=t+150;k++)i=k;if(i!==mxLine){mxLine=i;const l=document.querySelectorAll("#mxSide .mxw");l.forEach((e,k)=>e.classList.toggle("on",k===i));const c=l[i];if(c&&!mxTick.hold)c.parentNode.scrollTo({top:c.offsetTop-c.parentNode.clientHeight*.38,behavior:"smooth"})}}
}
function mxSide(){
  const s=$("mxSide");if(!s)return;s.classList.toggle("open",!!mxPanel);$("mx").classList.toggle("side",!!mxPanel);if(mxPanel!=="queue")s.dataset.k="";if(!mxPanel||!mxQueue)return;mxLine=-1;const q=mxQueue;
  if(mxPanel==="queue")mxQueueDraw(s);
  else{const w=q.words;s.innerHTML=`<header><h2>Lyrics</h2><button data-mxclose aria-label="Close">${mxi("x")}</button></header><div class="mxsl mxwords${w&&w.some(x=>x[0]>0)?" sync":""}">${w?w.map(([t,x])=>`<button class="mxw" data-t="${t}">${esc(x)||"\u266a"}</button>`).join(""):`<p>${q.nowords?"No lyrics for this song.":"Looking for the lyrics\u2026"}</p>`}</div>`;mxTick()}
}
function mxMenu(row,btn){
  const id=row.dataset.id,l=row.dataset.l,s=+row.dataset.s||0,mine=l==="saved"&&(mxLists||[]).find(x=>x.id===mxQOpen),sh=l==="row"&&mxView.shelves[s]||{},all=l==="main"?mxView.tracks:l==="row"?sh.songs||sh.cards||[]:mine?mine.songs:mxQueue.list;let t=all.find(x=>x.id===id);if(!t)return;
  if(sh.cards)t={id:t.id,t:t.t,im:t.im,a:[[String(t.s||"").replace(/^Song\s*\u2022\s*/,"").split(/\s*\u2022\s*/)[0],null]]};
  const ref={id,l,s},kept=async k=>{const j=await post("/api/music/lists",{do:"once",songs:[t],k}).catch(()=>null);toast(j&&j.ok?k==="next"?"Plays next":"Added to the queue":j&&j.error||"The music player isn\u2019t ready");mxSoon()};
  mxPop(btn,[["after","Play next"],["queue","Add to the queue"],["mine","Add to one of my queues"],...(mine?[]:[["radio","Start a radio from this song"],["list","Add to a playlist"],t.dl?["drop","Remove the download"]:["keep","Download"]])],(b,p)=>{const k=b.dataset.k,done=mxPicked(b,p);if(done!==null)return done;
    if(k==="mine"){mxPickQueue(p,[t]);return false}
    if(k==="list"){p.show(`<label class="mxnew"><input placeholder="New playlist\u2026" maxlength="60" aria-label="Name of a new playlist"><button data-k="new">Make</button></label>`+((mxQueue&&mxQueue.mine)||[]).map(([i,n])=>`<button role="menuitem" data-k="to" data-to="${esc(i)}">${esc(n)}</button>`).join(""));return false}
    if(k==="new"){const n=p.m.querySelector("input").value.trim();if(!n)return false;mxDo({a:"putnew",to:n,...ref});toast("Playlist made")}
    else if(k==="to")mxDo({a:"put",to:b.dataset.to,...ref});
    else if(k==="drop"&&!b.dataset.sure){b.dataset.sure=1;b.textContent="Press again to remove it";return false}
    else{if(mine)kept(k==="after"?"next":"end");else{mxDo({a:k,...ref});if(k==="after")toast("Plays next");if(k==="queue")toast("Added to the queue");mxSoon()}}});
}
const musicPageHTML=()=>`<div id="mx" class="${mxPanel?"side":""}"><div id="mxBody"><div class="mxwait">${"<i></i>".repeat(12)}</div></div><aside id="mxSide" class="${mxPanel?"open":""}" aria-label="Up next and lyrics"></aside></div>
  <div id="mxBar" role="region" aria-label="Player"><button class="mxbim" data-mx="queue" aria-label="Queue"></button><span class="mxbt"><b></b><small></small></span><span class="mxeq" aria-hidden="true">${[...Array(12)].map((_,i)=>`<i style="--d:${(.42+(i*37%11)*.055).toFixed(2)}s;--s:-${(i*53%17)/10}s"></i>`).join("")}</span><button data-mx="like" aria-label="Like">${mxi("heart")}</button>
  <span class="mxctl"><span><button data-mx="shuffle" aria-label="Shuffle">${mxi("shuffle")}</button><button data-mx="prev" aria-label="Previous song">${mxi("prev")}</button><button data-mx="toggle" class="mxplay" aria-label="Play">${mxi("play")}</button><button data-mx="next" aria-label="Next song">${mxi("next")}</button><button data-mx="repeat" aria-label="Repeat">${mxi("repeat")}</button></span><span class="mxseek"><time id="mxAt">0:00</time><input type="range" id="mxSeek" min="0" max="100" value="0" step="1" aria-label="Where in the song"><time id="mxLen">0:00</time></span></span>
  <button data-mx="words" aria-label="Lyrics">${mxi("words")}</button><button data-mx="queue" class="mxqb" aria-label="Queue" title="Queue">${mxi("list")}</button><span class="mxvol">${mxi("vol")}<input type="range" id="mxVol" min="0" max="100" value="100" aria-label="Volume"></span></div>`;
async function mxPoll(){
  if(mxBusy||!$("mx"))return;mxBusy=true;
  try{
    const j=await fetch("/api/music"+(Date.now()-mxLaunched>16000?"?launch=1":"")).then(r=>r.json()).catch(()=>({state:"error"}));if(Date.now()-mxLaunched>16000)mxLaunched=Date.now();
    if(!$("mx"))return;const first=mxState!=="ready";mxState=j.state;
    if(j.state!=="ready"){const say={starting:"Starting your music\u2026",missing:"The music player isn\u2019t on this computer.",error:"Your music didn\u2019t answer.",closed:"Starting your music\u2026"};
      if(j.state==="other")$("mxBody").innerHTML=`<div class="mxempty"><b>Dawn FM is open in its own window</b><p>Close it to use your music here. You stay signed in.</p><button class="pillbtn" data-ma="other">Close it and carry on</button></div>`;
      else if(!mxView)$("mxBody").innerHTML=`<div class="mxempty"><b>${say[j.state]||say.error}</b></div><div class="mxwait">${"<i></i>".repeat(6)}</div>`;return}
    dawnUsed=true;dawnNow=j.now||{};mxExSend();
    if(first){mxDo({a:"hello"});if(!dawnPage||dawnPage==="settings")dawnPage="home";if(dawnNow.page!==dawnPage&&dawnPage!=="search")dawnSend("go "+dawnPage);while(mxLater.length){const o=mxLater.shift();setTimeout(()=>mxDo(o),350)}}
    if(dawnNow.view!==mxSeen.view){const v=await fetch("/api/music/view").then(r=>r.json()).catch(()=>null);if(v&&$("mx")){const moved=!mxView||v.page!==mxView.page||(v.head||{}).id!==(mxView.head||{}).id;mxView=v;mxViews.keep(v);StoreStock.saw(v);mxSeen.view=dawnNow.view;mxDraw();if(moved){window.scrollTo(0,0);$("mxBody").classList.remove("in");void $("mxBody").offsetWidth;$("mxBody").classList.add("in")}
      if(Date.now()-(mxPoll.go||0)>900){dawnPage=v.page;markMusicTab()}}}
    if(dawnNow.queue!==mxSeen.queue){const q=await fetch("/api/music/queue").then(r=>r.json()).catch(()=>null);if(q){mxQueue=q;mxSeen.queue=dawnNow.queue;mxSide()}}
    if(dawnNow.toast&&dawnNow.toast!==mxToast)toast(dawnNow.toast.replace(/^Added 1 songs to queue$/,"Added to the queue"));mxToast=dawnNow.toast||"";mxBar();
  }finally{mxBusy=false}
}
const mxSoon=()=>{mxPoll.go=Date.now();[60,220,500].forEach(t=>setTimeout(mxPoll,t))};
function mxStart(){
  const r=$("mx").parentNode;mxSeen={};mxState="";document.documentElement.classList.add("mx-on");if(!mxView){const v=mxViews.last(!dawnPage||/^(settings|search)$/.test(dawnPage)?"home":dawnPage);if(v)mxView=v}if(mxView)mxTilesOf.load().then(()=>{if($("mx"))mxDraw()});mxBar();mxSide();
  r.addEventListener("click",e=>{const t=e.target,b=t.closest("button,.mxc,[data-mp]");if(!b)return;const row=t.closest("[data-l]"),d=b.dataset;if(mxQClick(b,d))return;
    if(d.mo){mxDo({a:"open",k:d.mo,id:d.id});mxSoon()}
    else if("mb"in d){dawnSend("go back");mxSoon()}
    else if("mc"in d){mxDo({a:"chip",to:d.mc||null});mxSoon()}
    else if("mp"in d){const act=()=>{mxDo({a:"play",id:row.dataset.id,l:row.dataset.l,s:+row.dataset.s||0});mxSoon()},p=row.dataset.l==="main"&&mxPutHead();if(p)mxPutIn(p,act);else{mxIn="";act()}}
    else if("mh"in d){const on=!b.classList.contains("on");b.classList.toggle("on",on);mxDo({a:"like",id:row.dataset.id,l:row.dataset.l,s:+row.dataset.s||0,on});mxSoon()}
    else if("mm"in d)mxMenu(row,b);
    else if("mj"in d){mxDo({a:"jump",i:+row.dataset.i});mxSoon()}
    else if("mcm"in d){const c=b.closest(".mxc");if(c.dataset.mk==="song"){c.dataset.l="row";c.dataset.s=c.dataset.row;mxMenu(c,b);delete c.dataset.l}else mxCardMenu(b,c.dataset.mk,c.dataset.id,c.querySelector("h3").textContent)}
    else if("mxclose"in d){mxPanel="";localStorage.setItem("tf-mx-panel","");mxSide();mxBar()}
    else if(b.classList.contains("mxw")){mxDo({a:"seek",to:+d.t/1000});mxSoon()}
    else if(d.ma){const h=mxView&&mxView.head||{};if(d.ma==="play"||d.ma==="mix"){if(h.k==="artist"&&mxView.tracks.length&&d.ma==="play")mxDo({a:"play",id:mxView.tracks[0].id,l:"main"});else{const p=mxPutHead(),act=()=>{mxDo({a:"all",k:h.k,id:h.id,mix:d.ma==="mix"});mxSoon()};if(p)mxPutIn(p,act);else act()}}else if(d.ma==="enq")mxCardMenu(b,h.k,h.id,h.title,mxView.tracks);else if(d.ma==="save"){mxDo({a:"save",id:h.id,on:!h.saved})}else if(d.ma==="follow")mxDo({a:"follow",on:!h.follow});else if(d.ma==="account"){openSection("settings");const s=document.querySelector('[data-settab="music"],[data-stab="music"]');if(s)s.click()}else if(d.ma==="other")post("/api/dawn",{do:"closeother"}).catch(()=>{});else mxDo({a:d.ma});mxSoon()}
    else if(d.mx){const n=dawnNow;if(d.mx==="queue"||d.mx==="words"){mxPanel=mxPanel===d.mx?"":d.mx;localStorage.setItem("tf-mx-panel",mxPanel);mxSide();mxBar();return}
      if(d.mx==="toggle"){n.pos=mxPos();n.at=Date.now();n.playing=!n.playing;mxBar();dawnSend("toggle")}else if(d.mx==="like"){n.liked=!n.liked;mxBar();mxDo({a:"like",id:n.id,l:"queue",on:n.liked})}else if(d.mx==="prev"||d.mx==="next")dawnSend(d.mx);else{if(d.mx==="shuffle")n.shuffle=!n.shuffle;else n.repeat=((n.repeat||0)+1)%3;mxBar();mxDo({a:d.mx})}mxSoon()}
    else if(b.classList.contains("mxgo")||b.classList.contains("mxc")){const c=t.closest(".mxc");const mk=c.dataset.mk,put=act=>{const x=mxView&&(mxView.shelves[+c.dataset.row]||{}).cards,q=x&&x.find(y=>y.id===c.dataset.id&&y.k===mk);if(q&&mk!=="artist")mxPutIn(mxPut(mk,q),act);else{mxIn="";act()}};if(mk==="song")put(()=>{mxDo({a:"play",id:c.dataset.id,l:"row",s:+c.dataset.row});mxSoon()});else if(b.classList.contains("mxgo"))put(()=>{mxDo({a:"all",k:mk,id:c.dataset.id});toast("Playing "+c.querySelector("h3").textContent);mxSoon()});else mxDo({a:"open",k:c.dataset.mk,id:c.dataset.id});mxSoon()}
  });
  r.addEventListener("contextmenu",mxRight);
  r.addEventListener("pointerdown",e=>{const g=e.target.closest&&e.target.closest("[data-mgrip]");if(g)mxQDrag(e,g)});
  r.addEventListener("keydown",e=>{const g=e.target.closest("[data-mgrip]"),d={ArrowUp:-1,ArrowDown:1}[e.key];if(g&&d){e.preventDefault();e.stopPropagation();const w=g.closest(".mxq"),n=d<0?w.previousElementSibling:w.nextElementSibling;if(n&&n.matches(".mxq:not(.on)")){const i=+w.dataset.i;mxQMove(w.dataset.l,i,i+d);const q=$("mxSide").querySelector(`.mxq[data-i="${i+d}"] [data-mgrip]`);if(q)q.focus()}}
    else if(e.key==="Enter"&&e.target.matches("#mxSide .mxnew input")){e.preventDefault();e.target.nextElementSibling.click()}});
  r.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.classList.contains("mxc")){e.preventDefault();e.target.click()}});
  const s=$("mxSeek"),v=$("mxVol");s.oninput=()=>{mxDrag="seek";s.style.setProperty("--p",s.value/s.max*100+"%");$("mxAt").textContent=mxTime(s.value)};s.onchange=()=>{dawnNow.pos=+s.value;dawnNow.at=Date.now();mxDrag=false;mxDo({a:"seek",to:+s.value});mxSoon()};
  v.oninput=()=>{mxDrag="vol";v.style.setProperty("--p",v.value+"%");dawnNow.volume=v.value/100;clearTimeout(v.t);v.t=setTimeout(()=>{mxDo({a:"volume",to:v.value/100});mxDrag=false},90)};
  clearInterval(mxTimer);clearInterval(mxStart.tick);mxPoll();mxTimer=setInterval(()=>{if($("mx"))mxPoll();else mxStop()},700);mxStart.tick=setInterval(()=>{if($("mx"))mxTick()},250);
}
function mxStop(){clearInterval(mxTimer);clearInterval(mxStart.tick);mxTimer=null;document.documentElement.classList.remove("mx-on");document.querySelectorAll(".mxmenu").forEach(m=>m.remove())}
function wireServiceBar(root){
  // Dawn FM is its own program: the button shows when it is installed.
  const dawn=root.querySelector('[data-svc="dawnfm"]');
  if(dawn)fetch("/api/service/apps").then(r=>r.json()).then(j=>{dawn.hidden=!j.dawnfm}).catch(()=>{});
  root.querySelectorAll("[data-svc]").forEach(b=>b.onclick=async()=>{
    b.disabled=true;
    let j=null;
    try{j=await post("/api/service/open",{service:b.dataset.svc})}catch(e){}
    b.disabled=false;
    if(j&&j.ok&&b.dataset.svc==="dawnfm")toast("Opening Dawn FM");
    else if(j&&j.ok)toast(b.textContent+" opened \u2014 sign in there to see your library");
    else toast("Could not open that service view");
  });
}

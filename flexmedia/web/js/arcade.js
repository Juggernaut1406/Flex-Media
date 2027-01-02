// ---- arcade cabinets. The owner's own library may hold the real cabinet of a game
// (posters/models/cabinets.json); every other game gets this one: plywood, vinyl, T-moulding,
// a glass bezel, ball-top sticks, concave buttons, a steel coin door, and years of use.
const CS=1/1000;let cabMap=null;
const cabList=()=>cabMap||(cabMap=fetch("/model/cabinets.json").then(r=>r.ok?r.json():{}).catch(()=>({})));
const cabWear=(x,w,h,k=1)=>{x.save();for(let i=0;i<90*k;i++){const a=Math.random()*w,b=Math.random()*h,l=Math.random()*w*.09,t=Math.random()*6.28;x.strokeStyle=Math.random()<.6?`rgba(255,255,255,${.03+Math.random()*.09})`:`rgba(0,0,0,${.05+Math.random()*.16})`;x.lineWidth=.5+Math.random()*1.3;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+Math.cos(t)*l*.5+4,b+Math.sin(t)*l*.5,a+Math.cos(t)*l,b+Math.sin(t)*l);x.stroke()}
  for(let i=0;i<26*k;i++){const a=Math.random()*w,b=Math.random()*h,r=w*(.02+Math.random()*.09),g=x.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,`rgba(${Math.random()<.5?"0,0,0":"120,105,80"},${.03+Math.random()*.08})`);g.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(a-r,b-r,r*2,r*2)}
  for(let i=0;i<60*k;i++){const e=Math.random(),s=1+Math.random()*w*.007,on=Math.random();x.fillStyle=`rgba(${on<.5?"196,168,124":"30,26,22"},${.25+Math.random()*.4})`;const X=e<.25?Math.random()*5:e<.5?w-Math.random()*5:Math.random()*w,Y=e<.5?Math.random()*h:e<.75?h-Math.random()*7:Math.random()*4;x.beginPath();x.ellipse(X,Y,s*(1+Math.random()*2),s,Math.random()*3,0,7);x.fill()}x.restore()};
const lum=c=>{const m=/(\d+)\D+(\d+)\D+(\d+)/.exec(c);if(m)return m[1]*.3+m[2]*.59+m[3]*.11;const n=parseInt(c.slice(1),16);return (n>>16)*.3+(n>>8&255)*.59+(n&255)*.11};
// the picture on the tube: the game as it runs, else its title
const cabShot=async item=>item.scr&&await picOf("/arcade/screen/"+item.id)||await picOf("/gameimg/"+item.id+"/snap");
const tubeDraw=(item,scr)=>(x,w,h)=>{x.fillStyle="#020203";x.fillRect(0,0,w,h);if(scr){const p=scr.height>scr.width*1.05,s=p?h/scr.height:Math.max(w/scr.width,h/scr.height),a=scr.width*s,b=scr.height*s;x.drawImage(scr,(w-a)/2,(h-b)/2,a,b)}else{x.textAlign="center";x.textBaseline="middle";const t=item.title.toUpperCase();let f=74;x.font=`italic 900 ${f}px Impact,sans-serif`;const m=x.measureText(t).width;if(m>w*.88)f*=w*.88/m;x.font=`italic 900 ${f}px Impact,sans-serif`;const g=x.createLinearGradient(0,h*.32,0,h*.5);g.addColorStop(0,"#fff3a0");g.addColorStop(.5,"#ffb02e");g.addColorStop(1,"#e2381b");x.fillStyle=g;x.fillText(t,w/2,h*.40);x.fillStyle="#fff";x.font="700 27px 'Courier New',monospace";x.fillText("INSERT COIN",w/2,h*.68);x.font="700 19px 'Courier New',monospace";x.fillStyle="#7fd1ff";x.fillText("1UP   00        HIGH SCORE   20000",w/2,h*.09);x.fillText("CREDIT  00",w/2,h*.93)}
  x.globalAlpha=.16;x.fillStyle="#000";for(let y=0;y<h;y+=3)x.fillRect(0,y,w,1);x.globalAlpha=1;const v=x.createRadialGradient(w/2,h/2,h*.35,w/2,h/2,h*.85);v.addColorStop(0,"rgba(0,0,0,0)");v.addColorStop(1,"rgba(0,0,0,.6)");x.fillStyle=v;x.fillRect(0,0,w,h)},tubeTex=(item,scr)=>vCan(640,480,tubeDraw(item,scr));tubeTex.card=item=>{const c=document.createElement("canvas");c.width=640;c.height=480;tubeDraw(item,null)(c.getContext("2d"),640,480);return c};
// A picture for a tube, the way that tube is wired: q = sideways?, directions, .., width by height.
const tubeTurn=(src,q,cv)=>{const c=cv||document.createElement("canvas"),w=src.videoWidth||src.width,h=src.videoHeight||src.height,W=q[7]||1.33,a=w/h,near=Math.abs(a/W-1)<.45,fw=near||a>=W?1:a/W,fh=near||a<W?1:W/a;c.width=c.height=512;const x=c.getContext("2d");x.fillStyle="#020203";x.fillRect(0,0,512,512);if(q[0])x.setTransform(0,-q[2],-q[1],0,256,256);else x.setTransform(q[1],0,0,q[2],256,256);x.imageSmoothingQuality="high";x.drawImage(src,-256*fw,-256*fh,512*fw,512*fh);x.setTransform(1,0,0,1,0,0);return c};
async function cabMade(item){
  if(!Tri.start())return null;const base=await (cabMade.base=cabMade.base||Tri.load("cabinet"));if(!base||!base.parts.length)return null;const [sign,scr]=await Promise.all([item.sign?picOf("/arcade/sign/"+item.id):null,cabShot(item)]);{
  let pal=["#1b2c6b","#d3222a","#f0b429"];if(sign)try{const c=document.createElement("canvas");c.width=16;c.height=6;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(sign,0,0,16,6);const d=x.getImageData(0,0,16,6).data,B=[];for(let i=0;i<d.length;i+=4){const q=[d[i],d[i+1],d[i+2]],mx=Math.max(...q),mn=Math.min(...q);B.push([(mx-mn)*(mx>60?1:.3),q])}B.sort((a,b)=>b[0]-a[0]);const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),pk=[B[0][1]];for(const [,q] of B)if(pk.length<3&&pk.every(r=>far(r,q)>70))pk.push(q);while(pk.length<3)pk.push(pk[0].map(v=>v*.45));pal=pk.map(q=>`rgb(${q.join()})`)}catch(e){}
  const title=(x,w,h,k=.3,c="#fff")=>{x.fillStyle=c;x.textAlign="center";x.textBaseline="middle";let f=h*k;x.font=`italic 900 ${f}px Impact,"Arial Black",sans-serif`;const m=x.measureText(item.title.toUpperCase()).width;if(m>w*.9)f*=w*.9/m;x.font=`italic 900 ${f}px Impact,"Arial Black",sans-serif`;x.lineWidth=f*.14;x.strokeStyle="#0a0a0c";x.lineJoin="round";x.strokeText(item.title.toUpperCase(),0,0);x.fillText(item.title.toUpperCase(),0,0)};
  const side=vCan(900,1980,(x,w,h)=>{x.fillStyle="#131317";x.fillRect(0,0,w,h);const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,pal[0]);g.addColorStop(1,"#0d0d11");x.fillStyle=g;x.fillRect(0,0,w,h);for(let i=0;i<3;i++){x.save();x.translate(w*.5,h*(.30+i*.09));x.rotate(-.62);x.fillStyle=[pal[1],pal[2],"rgba(255,255,255,.85)"][i];x.fillRect(-w*1.2,-[92,44,12][i],w*2.4,[92,44,12][i]);x.restore()}if(sign){x.save();x.translate(w*.52,h*.24);x.rotate(-.10);const sw=w*.84,sh=sw*sign.height/sign.width;x.shadowColor="rgba(0,0,0,.6)";x.shadowBlur=26;x.drawImage(sign,-sw/2,-sh/2,sw,sh);x.restore()}else{x.save();x.translate(w*.5,h*.24);x.rotate(-.10);title(x,w,h*.4);x.restore()}for(let i=0;i<16000;i++){x.fillStyle=`rgba(${i%2?"255,255,255":"0,0,0"},${Math.random()*.05})`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}cabWear(x,w,h,2.4)});
  const panel=vCan(1200,540,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,"#1c1c21");g.addColorStop(1,"#0e0e11");x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle=pal[0];x.globalAlpha=.75;x.beginPath();x.moveTo(0,h*.78);x.quadraticCurveTo(w/2,h*.5,w,h*.78);x.lineTo(w,h);x.lineTo(0,h);x.fill();x.fillStyle=pal[1];x.beginPath();x.moveTo(0,h*.88);x.quadraticCurveTo(w/2,h*.62,w,h*.88);x.lineTo(w,h);x.lineTo(0,h);x.fill();x.globalAlpha=1;x.fillStyle="#e9e7e1";x.font="800 24px Arial";x.textAlign="center";x.fillText("PLAYER 1",w*.24,h*.13);x.fillText("PLAYER 2",w*.72,h*.13);x.font="700 17px Arial";x.fillText("1P START    2P START",w/2,h*.26);
    for(const a of [.12,.60]){const X=w*a,Y=h*.42,r=x.createRadialGradient(X,Y,20,X,Y,120);r.addColorStop(0,"rgba(190,184,172,.30)");r.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=r;x.fillRect(X-130,Y-130,260,260)}cabWear(x,w,h,2.2)});
  const cards=vCan(1500,140,(x,w,h)=>{x.fillStyle="#101012";x.fillRect(0,0,w,h);const card=(a,c,t,L)=>{x.save();x.translate(a+c/2,h/2);x.rotate((Math.random()-.5)*.008);x.fillStyle="#e9e6da";x.fillRect(-c/2,-h*.44,c,h*.88);x.fillStyle=pal[1];x.fillRect(-c/2,-h*.44,c,h*.24);x.fillStyle="#fff";x.font=`800 ${h*.16}px Arial`;x.textAlign="center";x.textBaseline="middle";x.fillText(t,0,-h*.31);x.fillStyle="#1b1b1f";x.font=`600 ${h*.095}px Arial`;L.forEach((s,i)=>x.fillText(s,0,-h*.1+i*h*.135));x.restore()};card(w*.10,w*.30,"HOW TO PLAY",["INSERT COIN AND PRESS START","JOYSTICK MOVES  \u00b7  BUTTONS ATTACK","A SECOND PLAYER MAY JOIN AT ANY TIME","GAME ENDS WHEN YOU RUN OUT OF LIVES"]);card(w*.60,w*.30,"1 OR 2 PLAYERS",["1 COIN  1 PLAY","FOR AMUSEMENT ONLY","NO FOOD OR DRINKS ON THE MACHINE","THANK YOU"]);cabWear(x,w,h,.5)});
  const mq=vCan(1240,390,(x,w,h)=>{x.fillStyle="#0c0c10";x.fillRect(0,0,w,h);if(sign)x.drawImage(sign,0,0,w,h);else{const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,pal[0]);g.addColorStop(1,pal[1]);x.fillStyle=g;x.fillRect(0,0,w,h);x.save();x.translate(w/2,h/2);title(x,w,h,.52,"#ffe98a");x.restore()}const g=x.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,w*.62);g.addColorStop(0,"rgba(255,255,255,.12)");g.addColorStop(1,"rgba(0,0,0,.38)");x.fillStyle=g;x.fillRect(0,0,w,h)});
  const sTex=tubeTex(item,scr);
  const flat=(t,k=.5)=>triMat({T:[t,null,null,null],s:k}),lit=(t,e)=>triMat({T:[t,null,null,t],e:[e,e,e*.97],c:[.18,.18,.18,1],s:.62}),col=(c,k=.66)=>vMat(c,{s:k}),W="#e6e3da";
  const M={art:flat(side,.44),overlay:flat(panel,.5),cards:flat(cards,.42),sign:lit(mq,.62),screen:triMat({T:[sTex,null,null,sTex],e:[.95,.95,.95],c:[.05,.05,.05,1],s:.8}),trim:col(lum(pal[2])<40?"#c9a227":pal[2],.6),ball1:col("#b3140f",.84),ball2:col("#1233a0",.84),btn0:col("#b8160f"),btn1:col(W),btn3:col(W),btn4:col("#1436a8"),btn5:col(W)};
  return {parts:base.parts.map(p=>M[p.node]?{...p,mat:M[p.node],own:false,ownT:true}:{...p,own:false}),shared:[],shift:0,coin:[[-.044,-.2505,.2836,"v",.027]],made:true,h:1.782}}
}
// a real cabinet, with the game's own picture on its tube
async function cabReal(item){
  const slug=(await cabList())[item.id];if(!slug||!Tri.start())return null;const [m,r]=await Promise.all([Tri.load(slug),fetch("/model/"+slug+".json").then(r=>r.json()).catch(()=>null)]);delete Tri.models[slug];if(!m||!m.parts.length)return null;
  const scr=await cabShot(item),seen=new Set();for(const p of m.parts)if(!seen.has(p.mat)){seen.add(p.mat);const mx=Math.max(...p.mat.e);if(mx>.3){if(!p.mat.T[3]&&p.mat.T[0])p.mat.T[3]=p.mat.T[0];if(p.mat.T[3]){p.mat.e=p.mat.e.map(q=>q/mx*.62);p.mat.c=[.16,.16,.16,p.mat.c[3]]}else p.mat.e=p.mat.e.map(q=>q/mx*.6)}}
  const S=m.parts.filter(p=>p.node==="screen");const q=r&&r.tube||[0,1,1,0,1,0,1,1.33];if(S.length){const pic=q[7]<.95&&!scr?null:scr,t=Tri.texture(tubeTurn(pic||tubeTex.card(item),q));S.forEach(p=>{p.mat={...p.mat,T:[t,null,null,t],mm:0,a:0,e:[.95,.95,.95],c:[.05,.05,.05,1],m:0,s:.8,st:[1,1,0,0]}})}
  return {parts:m.parts,shift:0,coin:r&&r.coin&&r.coin.length?r.coin:null,free:!!(r&&r.free),size:m.size,h:m.size[1],q};
}
const cabFree=C=>{const g=Tri.gl,seen=new Set();if(!g||!C)return;for(const p of C.parts){if(!C.made){g.deleteVertexArray(p.a);g.deleteBuffer(p.b);g.deleteBuffer(p.e)}if(C.made&&!p.ownT)continue;for(const t of p.mat.T)if(t&&!seen.has(t)){seen.add(t);g.deleteTexture(t)}}};
const cabFor=async item=>(await cabReal(item).catch(e=>(console.warn("cabinet",e),null)))||cabMade(item);
const cabThings=C=>[{parts:C.parts}];
const cabCards=(()=>{
  let see=null,queue=Promise.resolve();const tiles=new Set();
  const view=(C,a,k)=>({yaw:.42+a,pitch:.10+.02*k,dist:7.0-.5*k,fov:16,at:[0,0,0]});
  const size=c=>{const d=Math.min(devicePixelRatio||1,1.75),w=Math.round(c.clientWidth*d),h=Math.round(c.clientHeight*d);if(!w||!h)return false;if(c.width!==w||c.height!==h){c.width=w;c.height=h}return true};
  const rest=async c=>{if(c._busy||c._C||!c.isConnected)return;c._busy=true;try{const it=findItem(c.dataset.cab),C=it&&await cabFor(it);if(C){if(c.isConnected&&!c._C&&size(c)){const go=()=>Tri.paint(c,cabThings(C),view(C,0,0));await triSoon(go);if(c.isConnected&&!c._C)go();c.parentNode.classList.add("c3ok")}cabFree(C)}}catch(e){console.warn("cabinet",e)}finally{c._busy=false}};
  const run=c=>{if(c._run)return;c._run=true;let last=performance.now();const f=now=>{if(!c.isConnected||!c._C){c._run=false;return}const dt=Math.min(.05,(now-last)/1000);last=now;c._k=(c._k||0)+((c._want?1:0)-(c._k||0))*Math.min(1,dt*4);c._t=(c._t||0)+dt;
      const v=c._v;if(v&&v.readyState>1&&!v.paused&&c._tex){const g=Tri.gl;g.bindTexture(g.TEXTURE_2D,c._tex);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,c._cv=tubeTurn(v,c._C.q||[0,1,1,0,1,0,1,1.33],c._cv));g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);if(!c._live){c._live=true;c._C.parts.filter(p=>p.node==="screen").forEach(p=>p.mat={...p.mat,T:[c._tex,null,null,c._tex]})}}
      if(size(c))Tri.paint(c,cabThings(c._C),view(c._C,Math.sin(c._t*.8)*-.34*c._k,c._k));if(c._want||c._k>.01)requestAnimationFrame(f);else{c._run=false;stop(c)}};requestAnimationFrame(f)};
  const stop=c=>{if(c._v){c._v.pause();c._v.removeAttribute("src");c._v=null}if(c._C){cabFree(c._C);c._C=null}if(c._tex){Tri.gl&&Tri.gl.deleteTexture(c._tex);c._tex=null}c._live=false;c._k=0;c._t=0};
  const enter=async c=>{c._want=1;if(matchMedia("(prefers-reduced-motion:reduce)").matches)return;if(!c._C&&!c._load){c._load=true;try{const it=findItem(c.dataset.cab),C=it&&await cabFor(it);if(C&&c._want&&c.isConnected){c._C=C;c._tex=Tri.gl.createTexture();const v=document.createElement("video");v.muted=true;v.loop=true;v.playsInline=true;v.src="/gamevideo/"+it.id;v.onerror=()=>{};v.play().catch(()=>{});c._v=v}else if(C)cabFree(C)}catch(e){console.warn("cabinet",e)}c._load=false}if(c._C)run(c)};
  const add=c=>{if(c._on)return;c._on=1;tiles.add(c);const t=c.closest(".card,.detail-poster")||c.parentNode;t.addEventListener("pointerenter",()=>enter(c));t.addEventListener("pointerleave",()=>{c._want=0});see=see||new IntersectionObserver(l=>l.forEach(e=>{const q=e.target;if(e.isIntersecting){q._in=1;queue=queue.then(()=>triCalm(q)).then(()=>q._in?rest(q):0)}else{q._in=0;if(!q._C&&q.width>1){q.width=q.height=1;q.parentNode&&q.parentNode.classList.remove("c3ok")}}}),{rootMargin:"400px"});see.observe(c)};
  shelfRedo("canvas[data-cab]","c3ok",()=>see,c=>{c._C=null;c._tex=null;if(c._v){c._v.pause();c._v=null}});const scan=r=>{if(r.nodeType!==1)return;if(r.matches("canvas[data-cab]"))add(r);r.querySelectorAll("canvas[data-cab]").forEach(add)};new MutationObserver(l=>{for(const m of l)m.addedNodes.forEach(scan)}).observe(document.documentElement,{childList:true,subtree:true});return {tiles}})();
// Runs both parts, then launch(); a click, a key or a controller button skips.
let goBusy=false;
async function goInside(item,path,launch){
  const vid=item._vid,wantIn=vid?true:goSet("tf-goin")&&GO_IN[item.system]&&!matchMedia("(prefers-reduced-motion:reduce)").matches,wantBoot=vid?true:goSet("tf-boot");
  if(goBusy)return;
  if(document.hidden||!wantIn&&!wantBoot)return launch();
  goBusy=true;
  const el=document.createElement("div"),l=sysLook(item.system),back=document.activeElement;el.id="goIn";el.style.setProperty("--ac",(SYSART[item.system]||{}).accent||"#6b7280");el.tabIndex=-1;
  el.innerHTML=`<p class="go-skip">Press anything to skip</p>`;document.body.appendChild(el);el.focus({preventScroll:true});
  const quiet=[...document.querySelectorAll("video,audio")].filter(v=>!v.paused&&!v.muted);quiet.forEach(v=>v.muted=true);
  let skip=false,down=null;const left={stop:null},jump=e=>{if(e){e.preventDefault();e.stopPropagation()}if(skip)return;skip=true;goHush();if(left.stop)left.stop()};
  const key=e=>{if(/^(Shift|Control|Alt|Meta|Audio|Media)/.test(e.key)||e.repeat){e.stopPropagation();return}jump(e)};
  const away=()=>{if(document.hidden)jump()};document.addEventListener("visibilitychange",away);
  document.addEventListener("keydown",key,true);el.addEventListener("pointerdown",jump);
  const pads=()=>{let any=false;for(const p of navigator.getGamepads?navigator.getGamepads():[])if(p&&p.buttons.some(b=>b.pressed))any=true;if(down===false&&any)jump();down=any;if(!skip&&el.isConnected)setTimeout(pads,60)};pads();
  const base=document.createElement("div");base.className="go-room";el.appendChild(base);
  try{
    if(wantIn){
      const s=await (vid?goVideo3D(base,item):goScene3D(base,item,path)).catch(e=>{console.warn("3D scene",e);base.innerHTML="";return null})||(vid?{len:0,sounds:[],draw(){},fit(){}}:goScene(base,item,path)),imgs=[...base.querySelectorAll("img")];
      await Promise.race([Promise.all(imgs.map(i=>i.complete?0:new Promise(r=>{i.addEventListener("load",r);i.addEventListener("error",r)}))),new Promise(r=>setTimeout(r,2500))]);
      const photo=base.querySelector(".go-photo img");
      if((s.three||photo&&photo.naturalWidth)&&!skip){
        base.classList.add("on");addEventListener("resize",s.fit);const t0=performance.now(),snd=[...s.sounds];
        await new Promise(r=>{const f=()=>{const t=(performance.now()-t0)/1000;if(skip||!el.isConnected||t>=s.len)return r();while(snd.length&&t>=snd[0][0])goSay(vid?"video":item.system,snd.shift()[1],s.heard=s.heard||{});s.draw(t);requestAnimationFrame(f)};left.stop=r;setTimeout(r,(s.len+3)*1000);f()});left.stop=null;
        removeEventListener("resize",s.fit);if(s.three)setTimeout(()=>s.free(),900);
        if(!skip){base.style.transformOrigin="50% 55%";base.classList.add("dive");await new Promise(r=>{left.stop=r;setTimeout(r,480)});left.stop=null}
      }
    }
    base.remove();
    if(wantBoot&&!skip){const p=goBoot(el,vid||item.system,left);if(skip&&left.stop)left.stop();await p}
  }catch(e){console.warn("start-up scene",e)}
  document.removeEventListener("keydown",key,true);document.removeEventListener("visibilitychange",away);
  el.querySelectorAll(".go-tv,.go-room,.go-skip").forEach(x=>x.remove());el.insertAdjacentHTML("beforeend",`<p class="go-wait">${esc(item.title)}</p>`);
  let ok=false;try{ok=await launch()}catch(e){}
  // stay dark while the emulator's window comes up
  await new Promise(r=>setTimeout(r,ok?1600:0));el.classList.add("bye");quiet.forEach(v=>v.muted=false);setTimeout(()=>el.remove(),350);goBusy=false;
  if(back&&back.isConnected)back.focus({preventScroll:true});return ok;
}

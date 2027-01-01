// ---- the boombox: a tape or a CD is put in first, and only then does it play
// An album from before there were CDs (they came out in 1982) is always a tape; after that it is up to you.
let mxIn="",mxDiscs=localStorage.getItem("tf-mx-format")==="cd",mxBoomOn=localStorage.getItem("tf-boombox")!=="0",mxBoomBusy=false;
const mxYear=t=>{const y=/\b(19[2-9]\d|20\d\d)\b/.exec(t||"");return y?+y[1]:0};
const mxIsCD=(k,year)=>mxDiscs&&k!=="playlist"&&!(year&&year<1983);
// the disc, printed with its cover
async function mxDisc(item){const art=await mxPicOf(item.im);return triDisc(vCan(1024,1024,x=>{x.fillStyle="#e9ebef";x.fillRect(0,0,1024,1024);if(art)vFit(x,art,0,0,1024,1024);else vText(x,item.title,512,230,760,84,"#1f2c6b")}),"cd")}
// item: {key,title,by,im,mk}; the scene draws itself at any moment t, in seconds
// the big black one plays tapes; the round silver one plays CDs, and the tapes of who chose CDs
const mxBoomOf=()=>mxDiscs?"own-boombox-cd":"own-boombox-tapes";
// figures as an LCD shows them: seven strokes each, a little slanted
const LCD7={0:119,1:36,2:93,3:109,4:46,5:107,6:123,7:37,8:127,9:111,A:63,B:122,C:83,D:124,E:91,F:27,G:115,H:62,I:36,L:82,N:55,O:119,P:31,R:24,S:107,T:90,U:118,"-":8," ":0};
function lcdText(x,s,l,t,h,w,ink){
  const g=h*.085,k=h*.115;x.save();x.transform(1,0,-.09,1,0,0);x.translate(h*.09+t*.09,0);x.fillStyle=ink;
  const bar=(ax,ay,bx,by)=>{const hz=ay===by,o=k/2;x.beginPath();if(hz){x.moveTo(ax+g*.4,ay);x.lineTo(ax+o+g*.4,ay-o);x.lineTo(bx-o-g*.4,ay-o);x.lineTo(bx-g*.4,ay);x.lineTo(bx-o-g*.4,ay+o);x.lineTo(ax+o+g*.4,ay+o)}else{x.moveTo(ax,ay+g*.4);x.lineTo(ax+o,ay+o+g*.4);x.lineTo(ax+o,by-o-g*.4);x.lineTo(ax,by-g*.4);x.lineTo(ax-o,by-o-g*.4);x.lineTo(ax-o,ay+o+g*.4)}x.fill()};
  for(const c of s){if(c===":"){x.fillRect(l,t+h*.27,k,k);x.fillRect(l,t+h*.64,k,k);l+=k*2.3;continue}
    const m=LCD7[c]||0,a=l,b=l+w,y=t,z=t+h/2,e=t+h;if(m&1)bar(a,y,b,y);if(m&2)bar(a,y,a,z);if(m&4)bar(b,y,b,z);if(m&8)bar(a,z,b,z);if(m&16)bar(a,z,a,e);if(m&32)bar(b,z,b,e);if(m&64)bar(a,e,b,e);l+=w*1.42}
  x.restore()}
async function mxBoomScene(host,item,cd){
  const M=await Tri.load(mxBoomOf());if(!M||!Tri.gl)return null;const F=M.fit,mm=F.k;Tri.table();await Tri.wood;
  const media=cd?await mxDisc(item):await mxCassette(item);
  if(!media||!Tri.gl)return null;
  const cv=document.createElement("canvas");cv.className="go-3d";host.appendChild(cv);const fit=()=>{const d=Math.min(devicePixelRatio||1,1.5);cv.width=Math.round(host.clientWidth*d);cv.height=Math.round(host.clientHeight*d)};fit();
  // the display: dark figures on a pale glass, counting the seconds once it plays
  const INK="rgba(16,20,18,.92)",quad=(b,d)=>{const [x0,x1,y0,y1,z,q]=b,zb=q===undefined?z:q;return vQuads(triMat({T:[vCan(1000,Math.round(1000*Math.hypot(y1-y0,z-zb)/(x1-x0)),d),null,null,null],s:.3,a:3,e:[0,0,0]}),[[[[x0,y0,zb],[x1,y0,zb],[x1,y1,z],[x0,y1,z]].map(v=>v.map(c=>c/VS)),[0,0,1]]],"lcd")};
  const main=s=>quad(F.lcd,(x,w,h)=>{x.font="italic 800 "+Math.round(h*.17)+"px 'Arial Black',Arial";x.fillStyle=INK;if(F.badge){x.fillRect(300,h*.05,400,h*.2);x.fillStyle="#aeb39f";x.textAlign="center";x.textBaseline="middle";x.fillText(F.badge,500,h*.155)}lcdText(x,s,F.badge?110:60,h*.34,h*.52,F.badge?h*.27:h*.26,INK)});
  const name=F.lcd2?quad(F.lcd2,(x,w,h)=>{const t=item.title.toUpperCase();x.fillStyle=INK;x.textBaseline="middle";x.font="700 "+Math.round(h*.30)+"px Consolas,monospace";let s=t;while(s.length>3&&x.measureText(s).width>910)s=s.slice(0,-2)+"\u2026";x.fillText(s,45,h*.62);x.font="700 "+Math.round(h*.17)+"px Consolas,monospace";x.fillText("STEREO",45,h*.24)}):[];
  const wait=main(cd?"OPEN":"TAPE"),play=cd?[main("01 00:00"),main("01 00:01"),main("01 00:02")]:[main("TAPE")];
  const ax=(y,z,a)=>Tri.all(Tri.move(0,y,z),Tri.turn("x",a),Tri.move(0,-y,-z)),PI=Math.PI,about=(x,y,a)=>Tri.all(Tri.move(x,y,0),Tri.turn("z",a),Tri.move(-x,-y,0)),TK=100.4*mm,DK=60*mm,len=cd?5.0:4.9,go=3.62;
  const at=(a,k)=>goSpan(a[0],a[1],a[2])*k;let last=0;
  const draw=t=>{last=t;const N={},run=Math.max(0,t-go-.12),on=t>go+.1,push=goSpan(t,go-.14,go)-goSpan(t,go+.25,go+.5)*.35;if(F.tilt)N[cd?"play":"tplay"]=Tri.move(0,-1.6*mm*push,-.8*mm*push);else N.pow=Tri.move(0,-.6*mm*push,-5*mm*push);N.vol=about(F.vol[0],F.vol[1],-.9);
    let P;const hover=Math.sin(t*2.1)*.010,look=[0,.30,1.55];
    if(cd){const a=-1.12*(goSpan(t,.55,1.2)-goSpan(t,2.75,3.3));N.lid=ax(F.lid[0],F.lid[1],a);const s=run*run*7<14?run*run*7:14+(run-1.414)*20,c=F.disc,T=F.tilt||0,up=[c[0],c[1]+(T?.50:.62),c[2]+(T?.42:.10)];N.spin=Tri.all(Tri.move(0,c[1],F.spin),Tri.turn("x",T),Tri.turn("y",-s),Tri.turn("x",-T),Tri.move(0,-c[1],-F.spin));
      const h=[look[0],look[1]+.10+hover,look[2]],q0=Q.mul(Q.ax("x",PI/2-.30),Q.ax("y",Math.sin(t*1.5)*.14)),q1=Q.ax("x",.16+T),q2=Q.ax("x",T),k1=goSpan(t,1.05,1.95),k2=Math.pow(goSpan(t,1.95,2.62),1.3),p=k2>0?goMix(up,c,k2):goMix(h,up,k1),q=k2>0?Q.mix(q1,q2,Math.min(1,k2*1.6)):Q.mix(q0,q1,k1);P=Tri.mul(Q.mat(Q.mul(q,Q.ax("y",-s)),p,DK),Tri.id())}
    else{const a=.46*(goSpan(t,.6,1.1)-goSpan(t,2.75,3.2)),[hy,hz]=F.door,D=ax(hy,hz,a);N.door=D;const turn=run*2.4;N.reelL=about(F.reels[0],F.reels[2],-turn);N.reelR=about(F.reels[1],F.reels[2],-turn*1.7);
      const c=F.deck,k1=goSpan(t,1.05,1.95),k2=Math.pow(goSpan(t,1.95,2.62),1.25),up=1-k2,slot=[c[0],c[1]+.44*up,c[2]],cs=Math.cos(a),sn=Math.sin(a),dy=slot[1]-hy,dz=slot[2]-hz,w=[slot[0],hy+dy*cs-dz*sn,hz+dy*sn+dz*cs],h=[look[0],look[1]+hover,look[2]],q0=Q.mul(Q.ax("x",-.16),Q.ax("y",Math.sin(t*1.5)*.20)),q1=Q.ax("x",a);P=k1<1?Q.mat(Q.mix(q0,q1,k1),goMix(h,w,k1),TK*(1+.12*(1-k1))):Q.mat(q1,w,TK)}
    const beat=on?Math.pow(Math.abs(Math.sin(run*PI*1.9)),6)*.012:0;N.cone=Tri.move(0,0,beat);
    const near=goSpan(t,1.2,2.1)-goSpan(t,3.0,3.55),asp=cv.width/cv.height,cam={yaw:.20-.34*goSpan(t,.2,4.6),pitch:(cd?.30:.16)+(cd?.30:.02)*near,dist:(F.dist||5.9)*(1-(cd?.25:.37)*near)*(asp<1.3?1.3/asp:1),at:goMix(F.at||[0,.16,0],cd?[0,F.tilt?.12:.34,0]:[F.deck[0]*.7,-.06,.2],near),fov:24,floor:-105*mm,real:1};
    Tri.paint(cv,[{parts:[...M.parts,...[on?play[Math.min(play.length-1,Math.floor(run))]:wait].flat(),...(on?[name].flat():[])],nodes:N,glow:on?1:0},{parts:media,M:P}],cam)};
  draw(0);
  return {draw,len,go,sounds:cd?[[.6,"lid"],[2.58,"in"],[3.26,"shut"],[go,"press"]]:[[.62,"lid"],[2.56,"in"],[3.14,"shut"],[go,"press"]],fit:()=>{fit();draw(last)},free(){nFree(media);nFree([wait,...play,name].flat())}};
}
// Puts the album in and then runs act(), which starts the music. What plays now is paused meanwhile.
async function mxPutIn(item,act){
  const has=await triList();if(!mxBoomOn||mxIn===item.key||!has.has(mxBoomOf())||!Tri.start()||document.hidden||matchMedia("(prefers-reduced-motion:reduce)").matches){mxIn=item.key;return act()}
  if(mxBoomBusy)return;mxBoomBusy=true;if(dawnNow.playing){dawnNow.pos=mxPos();dawnNow.at=Date.now();dawnNow.playing=false;mxBar();dawnSend("toggle")}
  const el=document.createElement("div"),back=document.activeElement;el.id="goIn";el.className="mxboom";el.tabIndex=-1;el.setAttribute("role","status");el.innerHTML=`<div class="go-room"></div><p class="go-skip">Press anything to skip</p>`;document.body.appendChild(el);el.focus({preventScroll:true});
  let skip=false,done=false,stop=null;const jump=e=>{if(e&&e.type==="keydown"&&(/^(Shift|Control|Alt|Meta|Audio|Media)/.test(e.key)||e.repeat))return;if(e){e.preventDefault();e.stopPropagation()}skip=true;goHush();if(stop)stop()},start=()=>{if(done)return;done=true;mxIn=item.key;act()};
  document.addEventListener("keydown",jump,true);el.addEventListener("pointerdown",jump);let s=null;
  try{s=await mxBoomScene(el.firstChild,item,item.cd);
    if(s&&!skip){el.firstChild.classList.add("on");addEventListener("resize",s.fit);const t0=performance.now(),snd=[...s.sounds],heard={};
      await new Promise(r=>{stop=r;setTimeout(r,(s.len+3)*1000);const f=()=>{const t=(performance.now()-t0)/1000;if(skip||!el.isConnected||t>=s.len)return r();while(snd.length&&t>=snd[0][0])goSay(item.cd?"PlayStation":"Boombox",snd.shift()[1],heard);if(t>=s.go)start();s.draw(t);requestAnimationFrame(f)};f()});removeEventListener("resize",s.fit)}
  }catch(e){console.warn("boombox",e)}
  start();document.removeEventListener("keydown",jump,true);el.classList.add("bye");setTimeout(()=>{el.remove();if(s)s.free()},360);mxBoomBusy=false;if(back&&back.isConnected)back.focus({preventScroll:true});
}

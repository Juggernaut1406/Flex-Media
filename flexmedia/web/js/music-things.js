// ---- what an album is when it is a thing: its real cover, its disc, tape, record or cartridge
// Scans of the real ones come from the PC, which asks once for each album and keeps them. Until one is there,
// the cover that is known already is used.
const mxReals=new Map(),mxWant=[];let mxAsking=false;
const mxRk=i=>[i.fmt,i.title,i.by].join("|");
const mxAskFor=async(i,have)=>{try{return await (await fetch("/api/music/cover?"+new URLSearchParams({t:i.title,by:i.by,f:i.fmt,...(have?{have:1}:{})}))).json()}catch(e){return null}};
function mxReal(item){
  if(item.mk!=="album"||!item.by)return {};const k=mxRk(item),h=mxReals.get(k);if(h)return h;mxReals.set(k,{wait:true});
  // the ones that are here already come at once; the others wait their turn, the last one seen first
  mxAskFor(item,true).then(j=>{if(j&&j.ok)mxCame(item,j);else if(j){mxWant.push(item);mxAskOn()}else mxReals.delete(k)});return mxReals.get(k)}
function mxCame(i,j){const u=w=>j[w]?`/musiccover/${j.id}-${w}.jpg`:"",r={front:u("front"),back:u("back"),medium:u("medium")};mxReals.set(mxRk(i),r);
  if(r.front||r.back||r.medium)for(const p of document.querySelectorAll(".e3mx[data-eb]")){const t=mxTapes.get(p.dataset.eb);if(t&&mxRk(t)===mxRk(i))boxCards.redo(p,t.id)}}
async function mxAskOn(){if(mxAsking)return;mxAsking=true;while(mxWant.length){const i=mxWant.pop(),j=await mxAskFor(i);if(j&&j.ok)mxCame(i,j);else mxReals.set(mxRk(i),{})}mxAsking=false}
// Where the round thing lies in a scan: the middle and the radius, or null when it is not one disc seen straight on
function mxRound(im,least=70){
  const S=200,c=document.createElement("canvas");c.width=c.height=S;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0,S,S);const d=x.getImageData(0,0,S,S).data,px=(a,b)=>{const o=(b*S+a)*4;return [d[o],d[o+1],d[o+2]]},far=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]),q=[px(3,3),px(S-4,3),px(3,S-4),px(S-4,S-4)];
  if(Math.max(im.width/im.height,im.height/im.width)>1.12||q.some(p=>far(p,q[0])>110))return null;
  const bg=q[0].map((v,i)=>q.reduce((s,p)=>s+p[i],0)/4),edge=(ax,rev)=>{const out=[];for(let l=S*.42;l<=S*.58;l+=4){let n=0;for(let k=0;k<S*.4;k++){const a=rev?S-1-k:k,p=ax?px(Math.round(l),a):px(a,Math.round(l));n=far(p,bg)>least?n+1:0;if(n>2){out.push(k-2);break}}}out.sort((a,b)=>a-b);return out.length>5?out[2]:null},L=edge(0,0),R=edge(0,1),T=edge(1,0),B=edge(1,1);
  const less=()=>least>40?mxRound(im,34):null;if([L,R,T,B].some(v=>v===null))return less();const w=(S-L-R)*im.width/S,h=(S-T-B)*im.height/S;if(Math.abs(w/h-1)>.035||w<im.width*.5)return less();
  return {x:(L+(S-L-R)/2)*im.width/S,y:(T+(S-T-B)/2)*im.height/S,r:(w+h)/4,dark:bg[0]*.3+bg[1]*.59+bg[2]*.11<62}}
// The label of a record in a scan: the scan is of the label alone, or of the whole record, which is black around it
function mxLabel(im){
  const c=mxRound(im);if(!c){const k=im.width/im.height;return k>.9&&k<1.12?{x:im.width/2,y:im.height/2,r:Math.min(im.width,im.height)*.497}:null}if(c.dark)return {...c,r:c.r*.99};
  const S=160,q=document.createElement("canvas");q.width=q.height=S;const x=q.getContext("2d",{willReadFrequently:true});x.drawImage(im,c.x-c.r,c.y-c.r,c.r*2,c.r*2,0,0,S,S);const d=x.getImageData(0,0,S,S).data;let n=0,lit=0;for(let a=0;a<S;a++)for(let b=0;b<S;b++){const r=Math.hypot(a-S/2,b-S/2)/(S/2);if(r<.42||r>.92)continue;const o=(a*S+b)*4,v=Math.max(d[o],d[o+1],d[o+2]),w=Math.min(d[o],d[o+1],d[o+2]);n++;if(v>105||v-w>46)lit++}
  return lit/n>.05?{...c,r:c.r*.995}:{...c,r:c.r*.3311}}
const mxArtOf=async(item,real=mxReal(item))=>(real.front&&await picOf(real.front))||await mxPicOf(item.im);
const mxInk=t=>t[0]*.3+t[1]*.59+t[2]*.11>140?"#17181b":"#f4f3ee";
const mxCut=(im,c,r)=>x=>{x.imageSmoothingQuality="high";x.drawImage(im,c.x-r,c.y-r,r*2,r*2,0,0,1024,1024)};
// words that follow a circle
function mxRing(x,t,r,mid,px,font,col){x.save();x.translate(512,512);x.font=`${font} ${px}px "Segoe UI",Arial`;x.fillStyle=col;x.textAlign="center";x.textBaseline="middle";const w=x.measureText(t).width*1.06;let a=mid-w/2/r;for(const c of t){const k=x.measureText(c).width*1.06;a+=k/2/r;x.save();x.rotate(a);x.fillText(c,0,-r);x.restore();a+=k/2/r}x.restore()}
// the printed side of a CD: the real one, or one laid out as they were
async function mxDisc(item){
  const real=mxReal(item),scan=real.medium&&await picOf(real.medium),c=scan&&mxRound(scan);
  if(c)return triDisc(vCan(1024,1024,mxCut(scan,c,c.r*1.004)),"cd",true);
  const art=await mxArtOf(item,real),tone=mxTone(art),plain=item.mk!=="album",dull=Math.max(...tone)-Math.min(...tone)<34,col=plain||dull?[214,217,223]:tone,ink=mxInk(col),face='800 $px "Segoe UI",Arial,sans-serif';
  return triDisc(vCan(1024,1024,x=>{x.fillStyle=`rgb(${col})`;x.fillRect(0,0,1024,1024);const g=x.createLinearGradient(0,0,1024,1024);g.addColorStop(0,"rgba(255,255,255,.10)");g.addColorStop(1,"rgba(0,0,0,.14)");x.fillStyle=g;x.fillRect(0,0,1024,1024);
    x.textAlign="center";x.textBaseline="middle";x.fillStyle=ink;
    if(plain){const [l,f]=mxLines(x,item.title,620,84,'700 $px "Segoe Print","Comic Sans MS",cursive',2);x.fillStyle="#1d2a63";l.forEach((t,i)=>x.fillText(t,512,232+(i-(l.length-1)/2)*f*1.15));x.fillStyle="#5b5f69";x.font='700 30px "Segoe UI",Arial';x.fillText("CD-R  700 MB  80 MIN",512,800);return}
    const [l,f]=mxLines(x,item.title,600,86,face,2);l.forEach((t,i)=>x.fillText(t,512,(l.length>1?206:222)+i*f*1.08));const [b,h]=mxLines(x,item.by,520,46,'600 $px "Segoe UI",Arial,sans-serif',1);x.globalAlpha=.88;x.font=`600 ${h}px "Segoe UI",Arial`;x.fillText(b[0]||"",512,792);x.globalAlpha=.8;
    x.font='600 23px "Segoe UI",Arial';x.fillText("STEREO",258,486);x.fillText("DIGITAL AUDIO",778,486);x.fillRect(184,512,148,2);x.fillRect(704,512,148,2);x.font='500 20px "Segoe UI",Arial';x.fillText("SIDE ONE ONLY",258,536);x.fillText("44.1 KHZ / 16 BIT",778,536);x.globalAlpha=.72;
    mxRing(x,"ALL RIGHTS RESERVED. UNAUTHORIZED COPYING, PUBLIC PERFORMANCE AND BROADCASTING OF THIS RECORD PROHIBITED.",484,Math.PI,15.5,"500",ink)}),"cd")}
// a record: black, with its own label; the label turns with it
async function mxRecord(item){
  const M=await Tri.load("own-record");if(!M||!Tri.gl)return null;const real=mxReal(item),scan=real.medium&&await picOf(real.medium),c=scan&&mxLabel(scan);let T;
  if(c)T=vCan(1024,1024,mxCut(scan,c,c.r));
  else{const art=await mxArtOf(item,real),tone=mxTone(art),hand=item.mk==="playlist",col=hand?[238,232,214]:tone.map(v=>Math.round(v*.86)),ink=mxInk(col),F='800 $px "Segoe UI",Arial,sans-serif';
    T=vCan(1024,1024,x=>{x.fillStyle=`rgb(${col})`;x.fillRect(0,0,1024,1024);x.strokeStyle=ink;x.globalAlpha=.5;x.lineWidth=3;x.beginPath();x.arc(512,512,486,0,7);x.stroke();x.globalAlpha=.10;x.lineWidth=7;x.beginPath();x.arc(512,512,330,0,7);x.stroke();x.globalAlpha=1;x.fillStyle=ink;x.textAlign="center";x.textBaseline="middle";
      const [l,f]=mxLines(x,item.title,hand?700:720,92,hand?'700 $px "Segoe Print",cursive':F,2);l.forEach((t,i)=>x.fillText(t,512,214+i*f*1.1));x.font='700 40px "Segoe UI",Arial';x.fillText("SIDE 1",196,492);x.fillText("STEREO",828,492);x.font='600 27px "Segoe UI",Arial';x.globalAlpha=.85;x.fillText("33\u2153 RPM",196,540);x.fillText("LONG PLAY",828,540);x.globalAlpha=1;
      const [b,h]=mxLines(x,item.by||"Mixed for you",640,56,'700 $px "Segoe UI",Arial,sans-serif',1);x.font=`700 ${h}px "Segoe UI",Arial`;x.fillText(b[0],512,752);x.globalAlpha=.7;mxRing(x,"ALL RIGHTS OF THE PRODUCER AND OF THE OWNER OF THE RECORDED WORK RESERVED",452,Math.PI,19,"500",ink)})}
  const m=triMat({T:[T,null,null,null],s:.44});return M.parts.map(p=>({...p,keep:true,own:false,lab:p.node==="label",mat:/^label/.test(p.node)?m:p.mat.n==="groove"?{...p.mat,disc:-1}:p.mat}))}
// the paper on a sleeve, a case or a cartridge: real scans where there are some
async function mxSheet(item,E,M,small){
  const real=mxReal(item),art=(real.front&&await picOf(real.front))||await mxPicOf(item.im);if(!art)return null;const bk=real.back&&await picOf(real.back),W=small?(E.art>1.6?1300:1100):E.art>1.6?2200:1800,H=Math.round(W/E.art),tone=mxTone(art),k=Math.min(1,92/Math.max(40,tone[0]*.3+tone[1]*.59+tone[2]*.11)),col=tone.map(v=>Math.round(v*k)),U=M.fit.uv,t8=E.c==="t8",R=f=>[f.r[0]*W,(1-f.r[3])*H,(f.r[2]-f.r[0])*W,(f.r[3]-f.r[1])*H],F='800 $px "Segoe UI",Arial,sans-serif',paper=t8?"#efe9da":`rgb(${col})`,ink=t8?"#1c1d22":"#f4f3ee";
  return vCan(W,H,x=>{x.imageSmoothingQuality="high";x.fillStyle=`rgb(${col})`;x.fillRect(0,0,W,H);const line=(t,X,Y,w,f,font=F,al="center",n=1)=>{const [l,g]=mxLines(x,t,w,f,font,n);x.textAlign=al;x.textBaseline="middle";l.forEach((q,i)=>x.fillText(q,X,Y+i*g*1.12));return l.length*g*1.12};
    const [a,b,w,h]=R(U.front);
    if(t8){ // the picture over the top two thirds, the four programs below it
      const ph=Math.round(h*.715);x.fillStyle=paper;x.fillRect(a,b,w,h);vFit(x,art,a,b,w,ph);x.fillStyle=`rgb(${col})`;x.fillRect(a,b+ph,w,h*.088);x.fillStyle="#fff";line(item.title,a+w/2,b+ph+h*.046,w*.92,h*.047);x.fillStyle=ink;const y=b+ph+h*.088;if(item.by)line(item.by,a+w*.045,y+h*.037,w*.60,h*.034,'700 $px "Segoe UI",Arial,sans-serif',"left");
      x.textAlign="left";for(let i=0;i<4;i++){const yy=y+h*(.080+.0275*i);x.font=`700 ${h*.018}px "Segoe UI",Arial`;x.fillText("PROGRAM "+(i+1),a+w*.045,yy);x.fillStyle="rgba(28,29,34,.34)";x.fillRect(a+w*.27,yy+h*.005,w*(.36-.05*(i%3)),h*.0026);x.fillStyle=ink}x.textAlign="right";x.font=`800 ${h*.060}px "Arial Black",Arial`;x.fillText("8",a+w*.955,y+h*.075);x.font=`700 ${h*.0165}px "Segoe UI",Arial`;x.fillText("STEREO TRACK",a+w*.955,y+h*.125);x.fillText("CARTRIDGE",a+w*.955,y+h*.148)}
    else vFit(x,art,a,b,w,h);
    {const [a,b,w,h]=R(U.back);x.fillStyle=t8?paper:`rgb(${col})`;x.fillRect(a,b,w,h);if(bk&&!t8)vFit(x,bk,a,b,w,h);else{if(!t8){x.save();x.beginPath();x.rect(a,b,w,h);x.clip();x.globalAlpha=.16;x.filter="blur(26px)";const s=Math.max(w/art.width,h/art.height)*1.15;x.drawImage(art,a+w/2-art.width*s/2,b+h/2-art.height*s/2,art.width*s,art.height*s);x.restore()}
      x.fillStyle=ink;const q=line(item.title,a+w*.06,b+h*.085,w*.86,h*.050,F,"left",2);if(item.by)line(item.by,a+w*.06,b+h*.085+q,w*.8,h*.032,'600 $px "Segoe UI",Arial,sans-serif',"left");x.globalAlpha=.30;for(let i=0;i<11;i++)x.fillRect(a+w*.06,b+h*(.30+i*.048),w*(.24+.14*Math.abs(Math.sin(i*2.1+item.title.length))),h*.006);x.globalAlpha=.75;x.font=`600 ${h*.017}px "Segoe UI",Arial`;x.textAlign="left";x.fillText("\u2117 All rights reserved",a+w*.06,b+h*.945);x.globalAlpha=1}}
    for(const s of [U.left,U.right]){if(!s)continue;const [a,b,w,h]=R(s);x.fillStyle=`rgb(${col})`;x.fillRect(a,b,w,h);x.save();x.translate(a+w/2,b+h/2);x.rotate(Math.PI/2);x.fillStyle="#f4f3ee";line(item.by?item.by+"  \u00b7  "+item.title:item.title,0,0,h*.92,w*(E.c==="lp"?.72:.52),F);x.restore()}})}

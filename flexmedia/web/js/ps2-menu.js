// ---- PlayStation 2: its own menu, live. Glass that bends what is behind it, the clock of twelve rods, the seven lights, the gray browser
const ps2Menu=(()=>{
  let G=null;const mix={home:1,sys:0,br:0},turn=[];
  const mul=(a,b)=>{const r=[];for(let c=0;c<3;c++)for(let i=0;i<3;i++)r.push(a[i]*b[c*3]+a[3+i]*b[c*3+1]+a[6+i]*b[c*3+2]);return r},
    rx=a=>{const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,c,s,0,-s,c]},ry=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,0,-s,0,1,0,s,0,c]},rz=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,s,0,-s,c,0,0,0,1]},
    at=(m,v)=>[0,1,2].map(i=>m[i]*v[0]+m[3+i]*v[1]+m[6+i]*v[2]);
  function gl(){
    if(G)return G;const c=document.createElement("canvas"),g=c.getContext("webgl2",{antialias:true,alpha:true,premultipliedAlpha:true});G={c,g};if(!g)return G;
    c.addEventListener("webglcontextlost",e=>{e.preventDefault();G=null});
    const prog=(v,f)=>{const p=g.createProgram();for(const [t,x] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const s=g.createShader(t);g.shaderSource(s,"#version 300 es\nprecision highp float;\n"+x);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))console.error("glass",g.getShaderInfoLog(s));g.attachShader(p,s)}g.linkProgram(p);return p};
    const P=prog(`layout(location=0) in vec3 a;layout(location=1) in vec3 n;uniform mat3 M;uniform vec3 C,D;uniform vec2 F;out vec3 Q,N,V;
void main(){Q=a*D;N=n;vec3 w=M*Q+C;V=transpose(M)*w;gl_Position=vec4(w.x*F.x,w.y*F.y,0.,-w.z);}`,`in vec3 Q,N,V;uniform mat3 M;uniform vec3 D,T,L;uniform float A;out vec4 o;
float pane(vec3 d,vec3 c,vec3 u,vec2 s){float k=dot(d,c);if(k<.01)return 0.;vec2 q=abs(vec2(dot(d,u),dot(d,cross(c,u)))/k)/s;return smoothstep(1.,.82,q.x)*smoothstep(1.,.82,q.y);}
vec3 env(vec3 d){vec3 c=mix(vec3(.035,.035,.075),vec3(.30,.30,.44),smoothstep(-.9,.9,d.y+.35*d.x));
 c+=vec3(1.05,1.12,1.25)*pane(d,normalize(vec3(-.5,.75,.45)),normalize(vec3(.83,.55,0.)),vec2(.55,.34));c+=vec3(.35,.55,.95)*pane(d,normalize(vec3(.85,.1,-.5)),vec3(0.,1.,0.),vec2(.7,.3));
 c+=vec3(.55,.5,.75)*pane(d,normalize(vec3(-.3,-.8,-.5)),normalize(vec3(.9,-.35,0.)),vec2(.6,.25));return c+vec3(.20,.22,.34)*pane(d,normalize(vec3(.1,.2,-1.)),vec3(1.,0.,0.),vec2(.5,.9));}
float edge(vec3 p){vec3 e=D-abs(p);float a=min(e.x,min(e.y,e.z)),c=max(e.x,max(e.y,e.z)),m=e.x+e.y+e.z-a-c,w=min(D.x,min(D.y,D.z));return smoothstep(.16*w,.02*w,m);}
void main(){vec3 d=normalize(V),n=normalize(N);float f=.05+.75*pow(1.-max(dot(-d,n),0.),4.);vec3 c=env(M*reflect(d,n))*f,q=Q,r=refract(d,n,1./1.34),e=vec3(0.),path=vec3(1.);float len=0.,l=edge(Q)*.62;
 for(int i=0;i<4;i++){vec3 t=(sign(r)*D-q)/(r+vec3(1e-5)*(step(0.,r)*2.-1.));float k=min(t.x,min(t.y,t.z));q+=r*k;len+=k;vec3 m=k==t.x?vec3(sign(r.x),0.,0.):k==t.y?vec3(0.,sign(r.y),0.):vec3(0.,0.,sign(r.z));l+=edge(q)*(i==0?.34:.12);
  vec3 x=refract(r,-m,1.34);if(dot(x,x)>.01||i==3){e=env(M*(dot(x,x)>.01?x:r));break;}r=reflect(r,-m);}
 vec3 tint=pow(T,vec3(.45+min(len/max(D.x,D.z),3.)*.32));c+=e*tint*(1.-f);c+=l*mix(vec3(.62,.72,.95),T,.45)*.55;c+=L*(.30+.9*l+.5*dot(e,vec3(.33)));c=1.-exp(-c*1.05);
 float a=clamp(.42+.6*dot(c,vec3(.33)),0.,1.)*A;o=vec4(c*a,a);}`),
    B=prog(`layout(location=0) in vec3 a;out vec2 p;uniform vec2 Z;void main(){p=a.xy*Z;gl_Position=vec4(a.xy,0.,1.);}`,`in vec2 p;uniform vec3 W;uniform vec3 O;out vec4 o;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}float ns(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){float t=O.z;vec2 q=p-O.xy;float n=ns(p*1.7+vec2(t*.05,-t*.03))*.6+ns(p*3.9-vec2(t*.07,t*.02))*.28+ns(p*8.+t*.05)*.12,r=length(q),a=atan(q.y,q.x);
 vec3 hm=vec3(.002,.004,.012)+vec3(.010,.030,.095)*exp(-r*1.5)*(.5+n);
 vec3 sy=mix(vec3(.060,.045,.135),vec3(.215,.175,.390),n*.85+.25*exp(-r*.9))*(1.-.30*smoothstep(.6,2.2,r));sy+=vec3(.05,.05,.11)*pow(.5+.5*sin(a*12.+1.57),3.)*exp(-r*1.3);
 float s=clamp(.5+.30*p.x-.22*p.y+.35*(n-.5),0.,1.);vec3 br=mix(vec3(.052,.054,.060),vec3(.225,.232,.245),s);
 o=vec4(hm*W.x+sy*W.y+br*W.z+(h(gl_FragCoord.xy)-.5)/255.,1.);}`);
    const v=[];for(let x=0;x<3;x++)for(const s of [-1,1]){const y=(x+1)%3,z=(x+2)%3;for(const [i,j] of s>0?[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]:[[-1,-1],[1,1],[1,-1],[-1,-1],[-1,1],[1,1]]){const p=[0,0,0],n=[0,0,0];p[x]=n[x]=s;p[y]=i;p[z]=j;v.push(...p,...n)}}
    v.push(-1,-1,0,0,0,0,3,-1,0,0,0,0,-1,3,0,0,0,0);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(v),g.STATIC_DRAW);for(const k of [0,1]){g.enableVertexAttribArray(k);g.vertexAttribPointer(k,3,g.FLOAT,false,24,k*12)}
    g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.enable(g.CULL_FACE);const U=(p,n)=>Object.fromEntries(n.map(k=>[k,g.getUniformLocation(p,k)]));
    return Object.assign(G,{P,B,u:U(P,["M","C","D","F","T","L","A"]),b:U(B,["Z","W","O"])})}
  // things: [turned how, where, half its size, tint, its own light, how solid]; in heights of the picture
  function glass(g,list,asp,Z){g.useProgram(G.P);g.uniform2f(G.u.F,2*Z/asp,2*Z);for(const [m,c,d,t,l,a] of list.sort((a,b)=>a[1][2]-b[1][2])){g.uniformMatrix3fv(G.u.M,false,m);g.uniform3f(G.u.C,c[0],c[1],c[2]-Z);g.uniform3fv(G.u.D,d);g.uniform3fv(G.u.T,t);g.uniform3fv(G.u.L,l);g.uniform1f(G.u.A,a);g.drawArrays(g.TRIANGLES,0,36)}}
  const light=(g,x,y,r,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r*5);q.addColorStop(0,`rgba(245,250,255,${a})`);q.addColorStop(.12,`rgba(190,216,255,${a*.9})`);q.addColorStop(.34,`rgba(70,120,255,${a*.30})`);q.addColorStop(1,"rgba(40,70,255,0)");g.fillStyle=q;g.fillRect(x-r*5,y-r*5,r*10,r*10)};
  const TEAL=[.34,.86,.92],CLEAR=[.90,.90,1],BLUE=[.20,.52,1];
  function draw(o){
    const {W,H,t,dt}=o,L=gl(),g=L.g,x2=o.g;if(!g)return;const cat=document.documentElement.dataset.cat||"home",to=cat==="home"?"home":/^(games|media)$/.test(cat)?"br":"sys",asp=W/H,Z=2.1;
    for(const k in mix)mix[k]+=((k===to?1:0)-mix[k])*(dt?Math.min(1,dt*3.2):1);
    const bar=$("ps2Bar"),bw=bar?bar.clientWidth:0,bh=bar?bar.clientHeight:0,bk=Math.min(2,devicePixelRatio||1),BW=Math.round(bw*bk),BH=Math.round(bh*bk),cw=Math.max(W,BW),ch=Math.max(H,BH);if(L.c.width!==cw||L.c.height!==ch){L.c.width=cw;L.c.height=ch}
    const cx=.10*asp,cy=.05,D=new Date(),sec=D.getSeconds()+D.getMilliseconds()/1000,hr=D.getHours()%12+D.getMinutes()/60;
    g.viewport(0,ch-H,W,H);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.useProgram(L.B);g.uniform2f(L.b.Z,asp,1);g.uniform3f(L.b.W,mix.home,mix.sys,mix.br);g.uniform3f(L.b.O,cx*2,cy*2,t);g.drawArrays(g.TRIANGLES,36,3);
    const all=[],wr=mul(ry(Math.sin(t*.13)*.34),rx(-.16+Math.sin(t*.10+1)*.20)),vis=mix.sys*.86+mix.br*.16;
    if(vis>.01){
      for(let i=0;i<12;i++){const a=-i*Math.PI/6,m=mul(wr,rz(a)),now=Math.max(0,1-Math.abs(((hr-i+18)%12)-6)),s=((sec/5-i)%12+12)%12,sw=Math.exp(-s*1.1),p=at(mul(m,rx(.42)),[0,.55,0]),q=mul(mul(m,rx(.42)),ry(t*.22+i));
        all.push([q,[p[0]+cx,p[1]+cy,p[2]],[.030,.215,.030],TEAL,[.02+.10*sw+.14*now,.10+.38*sw+.42*now,.13+.46*sw+.60*now],vis])}
      for(let i=0;i<7;i++){const a=i*.8976+t*.10,r=.27+.05*Math.sin(t*.31+i*2.1),one=i===Math.floor(t/9)%7,p=at(wr,[Math.cos(a)*r*1.25-.10,Math.sin(a)*r,.22+.20*Math.sin(t*.23+i*1.7)]),s=.062+.008*(i%3);
        all.push([mul(mul(rx(t*.31+i*1.3),ry(t*.24+i*2.2)),rz(i)),[p[0]+cx,p[1]+cy,p[2]],[s,s,s],one?BLUE:CLEAR,one?[.04,.22,.62]:[0,0,.01],vis])}}
    glass(g,all,asp,Z);x2.drawImage(L.c,0,0,W,H,0,0,W,H);
    // the seven lights, each with its tail
    x2.save();x2.globalCompositeOperation="lighter";const big=mix.home,nv=$("nav"),nr=nv&&nv.getBoundingClientRect(),lx=nr&&nr.width>120?((nr.left+nr.width/2)/innerWidth-.5)*asp:-.38*asp,al=.25+.75*big-.18*mix.br;
    for(let i=0;i<7;i++){const pos=d=>{const a=(t-d)*(.95+.06*Math.sin(i*1.9))+i*.8976,b=.5*Math.sin((t-d)*.21),r=.30+.035*Math.sin((t-d)*.7+i*1.4),x=Math.cos(a)*r,y=Math.sin(a)*r*(.72+.22*Math.sin((t-d)*.17));const k=1-.38*big,ox=cx+(lx-cx)*big,oy=cy+(.02-cy)*big;return [W*.5+(ox+(x*Math.cos(b)-y*Math.sin(b))*k)*H,H*.5-(oy+(x*Math.sin(b)+y*Math.cos(b))*(k+.28*big))*H]};
      for(let k=13;k>0;k--){const [x,y]=pos(k*.045);light(x2,x,y,H*.0062*(1-k/16),al*.20*(1-k/14))}const [x,y]=pos(0);light(x2,x,y,H*.0095,al*(.86+.14*Math.sin(t*5+i)))}x2.restore();
    // the sections, as cubes of the same glass
    if(bar&&BW){if(bar.width!==BW||bar.height!==BH){bar.width=BW;bar.height=BH}const n=+bar.dataset.n,ba=BW/BH,box=bar.parentNode,on=[...box.querySelectorAll("[data-k]")].findIndex(e=>e.classList.contains("on")),L2=[];
      for(let i=0;i<n;i++){const k=turn[i]=(turn[i]||0)+((i===on?1:0)-(turn[i]||0))*(dt?Math.min(1,dt*7):1),s=.205+.075*k,a=t*(.35+.5*k)+i*.9;L2.push([mul(rx(.50+.10*Math.sin(t*.5+i)),ry(a)),[((i+.5)/n-.5)*ba,.03*k,k*.01],[s,s,s],CLEAR.map((c,j)=>c+(BLUE[j]-c)*k),[.03*k,.18*k,.52*k],.55+.45*k])}
      g.viewport(0,ch-BH,BW,BH);g.clear(g.COLOR_BUFFER_BIT);glass(g,L2,ba,5);const b=bar.getContext("2d");b.clearRect(0,0,BW,BH);b.drawImage(L.c,0,0,BW,BH,0,0,BW,BH);
      if(on>=0){b.globalCompositeOperation="lighter";for(let i=0;i<4;i++){const a=t*1.7+i*1.571;light(b,(on+.5)/n*BW+Math.cos(a)*BH*.42,BH*.47+Math.sin(a)*BH*.13+Math.sin(a*.5+i)*BH*.16,BH*.022,.8)}b.globalCompositeOperation="source-over"}
      const e=$("ps2Date"),s=Math.floor(sec);if(e&&e._s!==s){e._s=s;const z=v=>String(v).padStart(2,"0");e.textContent=`${z(D.getMonth()+1)}/${z(D.getDate())}/${D.getFullYear()}   ${D.getHours()%12||12}:${z(D.getMinutes())}:${z(s)} ${D.getHours()<12?"AM":"PM"}`}}}
  return {draw}})();
window.ps2Menu=ps2Menu;
CONUI.ps2={at:"b",html:L=>`<div class="prow" style="width:${L.length*118}px"><canvas id="ps2Bar" data-n="${L.length}" aria-hidden="true"></canvas>${conRow(L)}</div><p id="ps2Date" aria-hidden="true"></p><p class="hint"><button data-cstep="1" aria-label="Next section"><u style="color:#d77fb4">\u25a1</u>Next</button><button data-cok><u style="color:#8fa6e8">\u2715</u>Enter</button><button data-cback><u style="color:#e0605c">\u25cb</u>Back</button><button data-cgo="settings"><u style="color:#4fc79a">\u25b3</u>Options</button></p>`};

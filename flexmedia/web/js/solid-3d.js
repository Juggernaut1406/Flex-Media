// ---- real 3D: consoles, discs and cartridges on one shared graphics canvas
const TRI_VS=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 t;layout(location=3) in vec3 vc;uniform mat4 VP,M;uniform mat3 NM;uniform vec4 st;out vec3 wp,wn,vk,op;out vec2 uv;
void main(){op=p;vec4 w=M*vec4(p,1.);wp=w.xyz;wn=NM*n;uv=t*st.xy+st.zw;vk=vc;gl_Position=VP*w;}`;
const TRI_FS=`#version 300 es
precision highp float;in vec3 wp,wn,vk,op;in vec2 uv;out vec4 o;uniform sampler2D tx,nm,mg,em;uniform ivec4 has;uniform vec4 col;uniform vec3 emic,eye;uniform float metal,smoothn,cut,amode,boost,quick,fade,disc,real,ground;uniform highp sampler2DShadow s0,s1;uniform mat4 L0,L1;
const float PI=3.14159;vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
float rect(vec3 r,vec3 d,vec3 u,float w,float h,float s){vec3 v=normalize(cross(d,u));u=cross(v,d);float z=dot(r,d);if(z<=0.)return 0.;vec2 q=vec2(dot(r,v),dot(r,u))/z;return smoothstep(w+s,w-s*.2,abs(q.x))*smoothstep(h+s,h-s*.2,abs(q.y));}
vec3 studio(vec3 r,float ro){float s=.05+ro*1.6;vec3 c=mix(vec3(.09,.095,.11),vec3(.20,.21,.24),smoothstep(-.4,1.,r.y));
 c+=vec3(1.5,1.46,1.4)*rect(r,normalize(vec3(-.55,.95,.55)),vec3(0,0,1),.62,.34,s)/(1.+ro*2.4);
 c+=vec3(1.1,1.15,1.25)*rect(r,normalize(vec3(1.,.35,.35)),vec3(0,1,0),.22,.9,s)/(1.+ro*2.);
 c+=vec3(.32,.31,.30)*rect(r,normalize(vec3(.1,.5,-1.)),vec3(0,1,0),1.1,.25,s)/(1.+ro*2.);return c;}
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float shd(highp sampler2DShadow s,mat4 L,vec3 p,float rad,float bias){vec3 c=(L*vec4(p,1.)).xyz*.5+.5;if(any(lessThan(c,vec3(.002)))||any(greaterThan(c,vec3(.998))))return 1.;float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2832,r=0.;for(int i=0;i<20;i++){float t=sqrt((float(i)+.5)/20.)*rad,f=a+float(i)*2.39996;r+=texture(s,vec3(c.xy+vec2(cos(f),sin(f))*t,c.z-bias));}return r/20.;}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
float fadeg=1.;
void main(){vec4 b=(has.x>0?texture(tx,ground>.5?wp.xz*vec2(.34,.62)+vec2(.2,.37):uv):vec4(1))*col;
 if(quick>.5){float i=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);b.rgb=mix(pow(vk,vec3(1./2.2)),b.rgb,b.a*i);b.a=1.;}
 if(amode>.5&&amode<1.5&&b.a<cut)discard;
 vec3 a=max(lin(b.rgb),vec3(.006)),n=normalize(wn),v=normalize(eye-wp);if(dot(n,v)<-.02)n=-n;
 if(has.y>0){vec3 dp1=dFdx(wp),dp2=dFdy(wp);vec2 d1=dFdx(uv),d2=dFdy(uv);vec3 p2=cross(dp2,n),p1=cross(n,dp1),T=p2*d1.x+p1*d2.x,B=p2*d1.y+p1*d2.y;float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));vec3 m;m.xy=texture(nm,uv).rg*2.-1.;m.z=sqrt(max(0.,1.-dot(m.xy,m.xy)));n=normalize(T*iv*m.x+B*iv*m.y+n*m.z);}
 if(abs(disc)<.001&&amode<1.5&&metal<.5&&smoothn<.74){vec3 g=op*260.;float fw=length(fwidth(g)),k=(1.-smoothstep(.45,1.5,fw))*.085;if(k>.001)n=normalize(n+k*(vec3(vn(g),vn(g+31.7),vn(g+71.3))-.5));}
 float me=metal,sm=smoothn;vec3 spc=vec3(-1);if(has.z==1){vec4 q=texture(mg,uv);me=q.r;sm=q.a*smoothn;}else if(has.z==3){vec4 q=texture(mg,uv);spc=lin(q.rgb);sm=q.a*smoothn;}
 float ro=clamp(1.-min(sm,.74),.2,1.);ro*=ro;float nv=max(dot(n,v),1e-3);vec3 F0=mix(vec3(.04),a,me);if(spc.r>=0.)F0=min(spc,vec3(.35));vec3 dc=a*(1.-me),L=vec3(0);
 float key=1.,ao=1.;if(real>.5){sm=clamp(sm+(vn(op*9.)*.6+vn(op*31.)*.4-.5)*.10*step(disc,0.),.05,1.);ro=clamp(1.-min(sm,.78),.18,1.);ro*=ro;vec3 q=wp+normalize(wn)*(dot(wn,eye-wp)<0.?-.008:.008);key=shd(s0,L0,q,.0075,.0012);ao=shd(s1,L1,q,.050,.0016)*.65+shd(s1,L1,q,.014,.0016)*.35;}
 vec3 ld[3],lc[3];ld[0]=normalize(vec3(-.55,.95,.6));ld[1]=normalize(vec3(1.,.4,.45));ld[2]=normalize(vec3(.1,.55,-1.));lc[0]=vec3(2.9,2.84,2.74);lc[1]=vec3(.62,.65,.72);lc[2]=vec3(.16);
 for(int i=0;i<3;i++){float nl=max(dot(n,ld[i]),0.);vec3 h=normalize(v+ld[i]);float nh=max(dot(n,h),0.),a2=ro*ro+1e-4,dd=nh*nh*(a2-1.)+1.;float D=a2/(PI*dd*dd),k=ro*.5+.0001,G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);vec3 F=F0+(1.-F0)*pow(1.-max(dot(h,v),0.),5.);L+=(dc/PI*(1.-F)+min(D*G,3.)*F)*lc[i]*nl*(i==0?mix(1.,key*1.16,real):i==1?mix(1.,.75,real):1.);}
 float hemi=.5+.5*n.y;L+=dc*mix(mix(vec3(.17,.17,.18),vec3(.52,.53,.56),hemi),mix(vec3(.150,.105,.080),vec3(.46,.47,.50),hemi)*mix(.30,1.,ao),real);vec3 F=F0+(max(vec3(.55-ro*.5),F0)-F0)*pow(1.-nv,5.);L+=studio(reflect(-v,n),ro)*F*(1.-.6*ro)*.42*mix(1.,mix(.35,1.25,ao),real);
 if(disc<-.5){ // a record: the groove runs round it, so each lamp draws a bright fan from the middle outward; bands between the songs
  vec2 q=uv*2.-1.;float r=length(q);vec3 dp1=dFdx(wp),dp2=dFdy(wp);vec3 G=cross(dp2,n)*dFdx(r)+cross(n,dp1)*dFdy(r);vec3 T=normalize(cross(n,normalize(G+1e-9))+1e-6);
  float w=r*151.,fw=fwidth(w),id=floor(w*1.9),rn=h31(vec3(id,3.,7.)),g=.55;for(int i=0;i<5;i++){float c=64.+float(i)*16.3+3.*sin(float(i)*2.3);g*=1.-.85*smoothstep(.75+fw,.25,abs(w-c));}float lead=smoothstep(145.4,146.4,w)+1.-smoothstep(60.,61.,w);float amp=mix(g*(1.1+.9*mix(rn,.5,clamp(fw,0.,1.))+.35*sin(w*.9)+.25*sin(w*.23+1.)),.18,clamp(lead,0.,1.));
  for(int i=0;i<3;i++){float nl=max(dot(n,ld[i]),0.);vec3 h=normalize(v+ld[i]);float th=dot(T,h);float s=pow(max(1.-th*th,0.),190.)*.75+pow(max(1.-th*th,0.),26.)*.14;L+=lc[i]*s*amp*.085*nl*(i==0?mix(1.,key,real):1.);}}
 if(disc>0.){ // the rainbow of a disc: grooves run round it and split the light
  vec2 q=uv*2.-1.;float r=length(q);vec3 tg=normalize(cross(n,vec3(0.,.02,1.)));vec3 h=normalize(v+ld[0]);vec2 dv=normalize(q+1e-5);float ang=atan(q.y,q.x);float w=pow(abs(sin(ang*1.+dot(v,vec3(2.1,1.3,.7))*2.6)),18.)+.8*pow(abs(sin(ang+1.15+dot(v,vec3(-1.4,2.,1.1))*2.2)),26.);L+=disc*(hue(r*1.7+w*.15+dot(h,vec3(1.)))*.55+.45)*w*smoothstep(.36,.42,r);}
 L+=has.w>0?lin(texture(em,uv).rgb)*emic:emic;L*=boost;L=(L*(2.51*L+.03))/(L*(2.43*L+.59)+.14);if(ground>.5){float r=length(wp.xz*vec2(.80,1.));fadeg=1.-smoothstep(1.15,3.1,r);L=mix(L*.55,L,fadeg);}float al=(ground>.5?mix(.0,.90,fadeg):amode>2.5?b.a:amode>1.5?clamp(b.a+F.x,0.,1.):1.)*fade;o=vec4(pow(clamp(L,0.,1.),vec3(1./2.2))*al,al);}`;
const Tri={gl:null,bad:false,models:{},tex:new Map(),
  // column-major 4x4, the way the graphics card wants them
  mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},
  id(){return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])},
  move(x,y,z){const m=Tri.id();m[12]=x;m[13]=y;m[14]=z;return m},
  size(x,y=x,z=x){const m=Tri.id();m[0]=x;m[5]=y;m[10]=z;return m},
  turn(ax,a){const c=Math.cos(a),s=Math.sin(a),m=Tri.id();if(ax==="x"){m[5]=c;m[6]=s;m[9]=-s;m[10]=c}else if(ax==="y"){m[0]=c;m[2]=-s;m[8]=s;m[10]=c}else{m[0]=c;m[1]=s;m[4]=-s;m[5]=c}return m},
  all(...l){return l.reduce((a,b)=>Tri.mul(a,b))},
  start(){
    if(Tri.gl||Tri.bad)return Tri.gl;
    try{
      const c=document.createElement("canvas"),g=c.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true,powerPreference:"high-performance"});if(!g)throw 0;
      const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(x));return x},p=g.createProgram();
      g.attachShader(p,sh(g.VERTEX_SHADER,TRI_VS));g.attachShader(p,sh(g.FRAGMENT_SHADER,TRI_FS));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p));
      const u={};for(let i=0,n=g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i<n;i++){const a=g.getActiveUniform(p,i).name;u[a]=g.getUniformLocation(p,a)}
      Tri.gl=g;Tri.p=p;Tri.u=u;Tri.aniso=g.getExtension("EXT_texture_filter_anisotropic");
      c.addEventListener("webglcontextlost",()=>{if(Tri.gl!==g)return;Tri.gl=null;Tri.gen++;Tri.models={};Tri.tex.clear();Tri.sh=null;Tri.tb=undefined;Tri.wood=null;vKitP=null;vMade={};nSleeve=null;cabMade.base=null;dispatchEvent(new Event("tri-lost"));console.warn("3D started over")});
    }catch(e){Tri.bad=true;console.warn("3D is not available",e);if(Tri.gen>1)setTimeout(()=>{Tri.bad=false},4000)}
    return Tri.gl;
  },
  texture(img){
    const g=Tri.gl,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);if(Tri.aniso)g.texParameterf(g.TEXTURE_2D,Tri.aniso.TEXTURE_MAX_ANISOTROPY_EXT,8);return t;
  },
  mesh(v,ix){
    const g=Tri.gl,a=g.createVertexArray();g.bindVertexArray(a);const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,v,g.STATIC_DRAW);
    [[3,0],[3,12],[2,24],[3,32]].forEach(([n,o],i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,44,o)});
    const e=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,e);g.bufferData(g.ELEMENT_ARRAY_BUFFER,ix,g.STATIC_DRAW);g.bindVertexArray(null);return {a,n:ix.length,b,e,gen:Tri.gen};
  },
  gen:1,
  async load(slug){
    if(Tri.models[slug])return Tri.models[slug];
    return Tri.models[slug]=(async()=>{
      if(!Tri.start())return null;
      const r=await fetch("/model/"+slug+".json");if(!r.ok)return null;
      const j=await r.json(),buf=await (await fetch("/model/"+slug+".bin")).arrayBuffer(),pics={};
      const pic=async q=>{if(!q)return null;const k=q[0];if(!(k in pics))pics[k]=createImageBitmap(new Blob([new Uint8Array(buf,q[0],q[1])],{type:"image/webp"}),{premultiplyAlpha:"none",colorSpaceConversion:"none",imageOrientation:"flipY"}).then(b=>{const t=Tri.gl&&Tri.texture(b);b.close();return t});return pics[k]};
      const mats=await Promise.all(j.mats.map(async m=>({...m,T:await Promise.all([pic(m.t),pic(m.nm),pic(m.mr),pic(m.em)])})));if(!Tri.gl)return null;
      return {size:j.size,fit:j.fit,parts:j.prims.map(p=>({node:p.node,mat:mats[p.mat],lo:p.lo,hi:p.hi,...Tri.mesh(new Float32Array(buf,p.v[0],p.v[1]/4),new Uint32Array(buf,p.i[0],p.n))}))};
    })().catch(e=>{console.warn("model",slug,e);return null});
  },
  // ---- like a photograph: a table to stand on, soft shadows from one big lamp, dark corners, a faint mirror image
  ortho(dir,R){const l=Math.hypot(...dir),z=dir.map(v=>v/l),up=Math.abs(z[1])>.95?[0,0,-1]:[0,1,0];let x=[up[1]*z[2]-up[2]*z[1],up[2]*z[0]-up[0]*z[2],up[0]*z[1]-up[1]*z[0]];const m=Math.hypot(...x);x=x.map(v=>v/m);const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]],D=4;return new Float32Array([x[0]/R,y[0]/R,-z[0]/D,0,x[1]/R,y[1]/R,-z[1]/D,0,x[2]/R,y[2]/R,-z[2]/D,0,0,0,0,1])},
  shade(){ // two pictures of depth, seen from the lamp and from straight above
    const g=Tri.gl;if(Tri.sh)return Tri.sh;const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);return x},p=g.createProgram();
    g.attachShader(p,sh(g.VERTEX_SHADER,"#version 300 es\nlayout(location=0) in vec3 p;uniform mat4 L,M;void main(){gl_Position=L*M*vec4(p,1.);}"));g.attachShader(p,sh(g.FRAGMENT_SHADER,"#version 300 es\nprecision mediump float;void main(){}"));g.linkProgram(p);
    const S=2048,maps=[0,1].map(()=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texStorage2D(g.TEXTURE_2D,1,g.DEPTH_COMPONENT24,S,S);for(const [a,b] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE],[g.TEXTURE_COMPARE_FUNC,g.LEQUAL]])g.texParameteri(g.TEXTURE_2D,a,b);const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,t,0);g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);return {t,f}});g.bindFramebuffer(g.FRAMEBUFFER,null);
    return Tri.sh={p,S,maps,L:[Tri.ortho([-.55,.95,.6],2.5),Tri.ortho([0.02,1,.03],2.5)],uL:g.getUniformLocation(p,"L"),uM:g.getUniformLocation(p,"M")}},
  table(){if(Tri.tb!==undefined)return Tri.tb;Tri.tb=null;const u=/url\("?(data:[^")]+)/.exec(getComputedStyle(document.documentElement).getPropertyValue("--wh"));const n=8,v=[-n,0,-n,0,1,0,0,0,1,1,1,n,0,-n,0,1,0,1,0,1,1,1,n,0,n,0,1,0,1,1,1,1,1,-n,0,n,0,1,0,0,1,1,1,1];const m={node:"table",mat:triMat({c:[.29,.125,.085,1],s:.62}),...Tri.mesh(new Float32Array(v),new Uint32Array([0,2,1,0,3,2]))};Tri.wood=!u?Promise.resolve():picOf(u[1]).then(i=>{if(i&&Tri.gl){const t=Tri.texture(i);Tri.gl.bindTexture(Tri.gl.TEXTURE_2D,t);m.mat.T[0]=t}});return Tri.tb=m},
  // things: [{parts, M, nodes:{name:matrix}, fade}]; cam: {yaw,pitch,dist,at,fov}
  render(w,h,things,cam,boost=1.25){
    const g=Tri.gl;if(!g)return null;const c=g.canvas;if(c.width<w||c.height<h){c.width=Math.max(c.width,w);c.height=Math.max(c.height,h)}
    const at=cam.at||[0,0,0],cy=Math.cos(cam.yaw||0),sy=Math.sin(cam.yaw||0),cp=Math.cos(cam.pitch||0),sp=Math.sin(cam.pitch||0),d=cam.dist,e=[at[0]+d*sy*cp,at[1]+d*sp,at[2]+d*cy*cp],f=[-sy*cp,-sp,-cy*cp],r=[cy,0,-sy],up=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]].map(x=>x);
    const V=new Float32Array([r[0],up[0],-f[0],0,r[1],up[1],-f[1],0,r[2],up[2],-f[2],0,-(r[0]*e[0]+r[1]*e[1]+r[2]*e[2]),-(up[0]*e[0]+up[1]*e[1]+up[2]*e[2]),f[0]*e[0]+f[1]*e[1]+f[2]*e[2],1]),q=1/Math.tan((cam.fov||24)*Math.PI/360),n=.05,z=60,P=new Float32Array([q*h/w,0,0,0,0,q,0,0,0,0,(z+n)/(n-z),-1,0,0,2*z*n/(n-z),0]);
    const U=Tri.u,real=(cam.floor!==undefined||!!cam.real)&&(Tri.q||1)>.62,stand=real&&cam.floor!==undefined,SH=Tri.shade(),fy=cam.floor||0;
    if(real){g.disable(g.SCISSOR_TEST);g.enable(g.DEPTH_TEST);g.depthMask(true);g.useProgram(SH.p);SH.maps.forEach((q,i)=>{g.bindFramebuffer(g.FRAMEBUFFER,q.f);g.viewport(0,0,SH.S,SH.S);g.clear(g.DEPTH_BUFFER_BIT);g.uniformMatrix4fv(SH.uL,false,SH.L[i]);for(const t of things){if(t.hide||(t.fade!==undefined&&t.fade<.5))continue;for(const p of t.parts){if(p.gen!==Tri.gen||p.mat.a>=2)continue;g.uniformMatrix4fv(SH.uM,false,t.nodes&&t.nodes[p.node]?Tri.mul(t.M||Tri.id(),t.nodes[p.node]):t.M||Tri.id());g.bindVertexArray(p.a);g.drawElements(g.TRIANGLES,p.n,g.UNSIGNED_INT,0)}}});g.bindFramebuffer(g.FRAMEBUFFER,null)}
    g.viewport(0,c.height-h,w,h);g.enable(g.SCISSOR_TEST);g.scissor(0,c.height-h,w,h);g.clearColor(0,0,0,0);g.depthMask(true);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);g.useProgram(Tri.p);g.uniformMatrix4fv(U.VP,false,Tri.mul(P,V));g.uniform3fv(U.eye,e);g.uniform1f(U.boost,boost);["tx","nm","mg","em","s0","s1"].forEach((k,i)=>g.uniform1i(U[k],i));g.uniform1f(U.real,real?(stand?1:.52):0);g.uniform1f(U.ground,0);g.uniformMatrix4fv(U.L0,false,SH.L[0]);g.uniformMatrix4fv(U.L1,false,SH.L[1]);SH.maps.forEach((q,i)=>{g.activeTexture(g.TEXTURE4+i);g.bindTexture(g.TEXTURE_2D,q.t)});
    const flip=stand?Tri.all(Tri.move(0,2*fy,0),Tri.size(1,-1,1)):null,tb=stand?Tri.table():null;
    for(const pass of stand?[-1,0,1]:[0,1]){if(pass===0&&tb){g.clear(g.DEPTH_BUFFER_BIT);const m=tb.mat;g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.uniform1f(U.ground,1);g.uniformMatrix4fv(U.M,false,Tri.move(0,fy-.001,0));g.uniformMatrix3fv(U.NM,false,[1,0,0,0,1,0,0,0,1]);m.T.forEach((x,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,x||null)});g.uniform4i(U.has,m.T[0]?1:0,0,0,0);g.uniform4fv(U.col,m.c);g.uniform3fv(U.emic,m.e);g.uniform1f(U.metal,0);g.uniform1f(U.smoothn,m.s);g.uniform1f(U.cut,0);g.uniform1f(U.amode,0);g.uniform4fv(U.st,m.st);g.uniform1f(U.quick,0);g.uniform1f(U.fade,1);g.uniform1f(U.disc,0);g.bindVertexArray(tb.a);g.drawElements(g.TRIANGLES,tb.n,g.UNSIGNED_INT,0);g.uniform1f(U.ground,0);g.disable(g.BLEND)}
      for(const t of things){if(t.hide)continue;for(const p of t.parts){if(p.gen!==Tri.gen)continue;const m=p.mat,clear=m.a>=2||(t.fade!==undefined&&t.fade<1);if(pass<0?clear:clear!==!!pass)continue;
        const M0=t.nodes&&t.nodes[p.node]?Tri.mul(t.M||Tri.id(),t.nodes[p.node]):t.M||Tri.id(),M=pass<0?Tri.mul(flip,M0):M0;
        if(pass>0){g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false)}
        g.uniformMatrix4fv(U.M,false,M);g.uniformMatrix3fv(U.NM,false,[M[0],M[1],M[2],M[4],M[5],M[6],M[8],M[9],M[10]]);
        m.T.forEach((x,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,x||null)});
        g.uniform4i(U.has,m.T[0]?1:0,m.T[1]?1:0,m.T[2]?m.mm:0,m.T[3]?1:0);g.uniform4fv(U.col,m.c);g.uniform3fv(U.emic,p.node==="led"&&t.glow!==undefined?m.e.map(q=>q*t.glow):m.e);g.uniform1f(U.metal,m.m);g.uniform1f(U.smoothn,m.s);g.uniform1f(U.cut,m.cut||0);g.uniform1f(U.amode,clear?Math.max(m.a,2):m.a);g.uniform4fv(U.st,m.st);g.uniform1f(U.quick,m.q?1:0);g.uniform1f(U.fade,t.fade===undefined?1:t.fade);g.uniform1f(U.disc,m.disc||0);
        g.bindVertexArray(p.a);g.drawElements(g.TRIANGLES,p.n,g.UNSIGNED_INT,0)}}
      g.depthMask(true);g.disable(g.BLEND)}
    g.bindVertexArray(null);return c;
  },
  // where a point of the scene lands in the picture
  spot(cam,p,w,h){const at=cam.at||[0,0,0],cy=Math.cos(cam.yaw||0),sy=Math.sin(cam.yaw||0),cp=Math.cos(cam.pitch||0),sp=Math.sin(cam.pitch||0),d=cam.dist,e=[p[0]-at[0]-d*sy*cp,p[1]-at[1]-d*sp,p[2]-at[2]-d*cy*cp],f=[-sy*cp,-sp,-cy*cp],r=[cy,0,-sy],u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]],dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],z=dt(e,f),q=h/2/Math.tan((cam.fov||24)*Math.PI/360);return [w/2+dt(e,r)/z*q,h/2-dt(e,u)/z*q,q/z]},
  // draws straight into a page canvas
  paint(cv,things,cam,boost,ss){const w=cv.width,h=cv.height;const t0=performance.now();ss=Math.min((Tri.ss?Tri.ss(w*h,ss):ss||(w*h<2.4e6?2:w*h<4.2e6?1.6:1.25))*(Tri.q||1),8192/Math.max(w,h,1),Math.sqrt(2.2e7/Math.max(1,w*h)));const W=Math.round(w*ss),H=Math.round(h*ss),c=Tri.render(W,H,things,cam,boost);if(!c)return false;if(Bab.dry)return true;const x=cv.getContext("2d");x.clearRect(0,0,w,h);x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";x.drawImage(c,0,0,W,H,0,0,w,h);Tri.slow=performance.now()-t0>22?(Tri.slow||0)+1:Math.max(0,(Tri.slow||0)-1);if(Tri.slow>14&&!(Bab.scene&&Bab.slower())){Tri.q=Math.max(.5,(Tri.q||1)*.8);Tri.slow=0}return true}
};
// turning things: small rotation helpers, so nothing ever bends on the way
const Q={ax:(a,t)=>{const s=Math.sin(t/2);return a==="x"?[s,0,0,Math.cos(t/2)]:a==="y"?[0,s,0,Math.cos(t/2)]:[0,0,s,Math.cos(t/2)]},
  mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
  mix(a,b,k){let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=b.map(x=>-x);d=-d}if(d>.9995)return a.map((x,i)=>x+(b[i]-x)*k);const t=Math.acos(d),s=Math.sin(t);return a.map((x,i)=>(x*Math.sin((1-k)*t)+b[i]*Math.sin(k*t))/s)},
  mat([x,y,z,w],p,s){return new Float32Array([(1-2*(y*y+z*z))*s,2*(x*y+z*w)*s,2*(x*z-y*w)*s,0,2*(x*y-z*w)*s,(1-2*(x*x+z*z))*s,2*(y*z+x*w)*s,0,2*(x*z+y*w)*s,2*(y*z-x*w)*s,(1-2*(x*x+y*y))*s,0,p[0],p[1],p[2],1])}};
const triMat=o=>({T:[null,null,null,null],mm:0,c:[1,1,1,1],e:[0,0,0],m:0,s:.4,a:0,cut:.5,st:[1,1,0,0],q:false,...o});
const hexRGB=(h,a=1)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).concat(a);
const shelfRedo=(sel,ok,see,clear)=>addEventListener("tri-lost",()=>{const L=[...document.querySelectorAll(sel)].filter(c=>c.parentNode);for(const c of L){try{clear(c)}catch(e){}c._busy=false;c.parentNode.classList.remove(ok)}setTimeout(()=>{const s=see();if(s)for(const c of L)if(c.isConnected){s.unobserve(c);s.observe(c)}},900)});
let lostSoon=0;document.addEventListener("contextlost",e=>{if(e.target.matches&&e.target.matches("canvas[data-vid],canvas[data-nes],canvas[data-cab],canvas[data-kart],canvas[data-con]")){clearTimeout(lostSoon);lostSoon=setTimeout(()=>dispatchEvent(new Event("tri-lost")),350)}},true);
const picOf=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u});
// ---- EmuVR's own cartridges and discs, for who has them (posters/models/kart-*): the game's label goes onto their label
const EMU_KART={n64:"n64",nes:"nes",snes:"snes",gb:"gb",gba:"gba",gg:"gg",genesis:"genesis",ds:"ds",n3ds:"n3ds",switch:"switch",vita:"vita",umd:"umd"};
const emuHex=(h,k=1)=>{const c=hexRGB(h);return [c[0]*k,c[1]*k,c[2]*k,1]};
// a DS cover without the strip down its side
const vCan2s=(art,c)=>{const o=document.createElement("canvas");o.width=Math.round(art.width-c);o.height=art.height;o.getContext("2d").drawImage(art,-c,0);return o};
// a picture from its line c down, filling w by h
const vCan2=(art,c,w,h)=>{const o=document.createElement("canvas");o.width=w;o.height=h;const H=art.height-c,k=Math.max(w/art.width,h/H);o.getContext("2d").drawImage(art,0,c,art.width,H,(w-art.width*k)/2,(h-H*k)*.3,art.width*k,H*k);return o};
async function emuCart(slug,item){
  const base=EMU_KART[slug];if(!base)return null;const has=await triList();if(!has.has("kart-"+base))return null;
  const sh=cartShell(item),shell=(/--shell:(#[0-9a-f]{6})/i.exec(sh.css)||[])[1],gold=shell===SHELL.gold,clear=/cc-clear/.test(sh.cls),tn=/--tint:(\d+),(\d+),(\d+)/.exec(sh.css),stem=String(item.rom_stem||"");
  let n="kart-"+base;
  if(gold&&has.has(n+"gold"))n+="gold";else if(slug==="gb"&&clear&&has.has("kart-gbcclear"))n="kart-gbcclear";
  else if(slug==="snes"&&/\((?:Japan|Europe|Germany|France|Spain|Italy|Australia)/i.test(stem)&&!/USA|World/i.test(stem)&&has.has("kart-snesjp"))n="kart-snesjp";
  const got=item.label&&await picOf("/labelart/"+item.id),art=got||slug==="nes"&&await picOf("/n64front/"+item.id)||await picOf("/poster/"+item.id),M=await Tri.load(n);if(!M||!Tri.gl)return null;
  // the label as wide and as tall as it really is, also where it folds over the top edge
  const L=M.parts.filter(p=>p.node==="label"),lo=[0,1,2].map(i=>Math.min(...L.map(p=>p.lo[i]))),hi=[0,1,2].map(i=>Math.max(...L.map(p=>p.hi[i]))),w=hi[0]-lo[0],h=hi[1]-lo[1]+(hi[2]-lo[2])*(n==="kart-umd"?0:1),res=1100/Math.max(w,h);
  const fix=(TRI_CARTS[slug]||[])[6],ok=got&&(fix||Math.abs(Math.log(got.width/got.height/(w/h)))<.5);
  const T=vCan(Math.round(w*res),Math.round(h*res),(x,W,H)=>{x.fillStyle="#131315";x.fillRect(0,0,W,H);if(n==="kart-umd"){x.translate(W,0);x.scale(-1,1)}if(art){if(ok&&fix)x.drawImage(art,0,fix[1]*W,W,H*fix[0]);else if(ok)x.drawImage(art,0,0,W,H);else if(base==="ds"){const c=art.width*.115;vFit(x,vCan2s(art,c),0,0,W,H)}else vFit(x,art,0,0,W,H)}const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,"rgba(255,255,255,.08)");g.addColorStop(.45,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,W,H)});
  const lm=triMat({T:[T,null,null,null],s:slug==="n3ds"?.5:.42}),s2=item.system==="Nintendo Switch 2";let first=true;
  const paint=p=>{const m=p.mat;if(p.node==="label")return lm;
    if(n==="kart-gbcclear"&&p.node==="shell"){const c=tn?[tn[1]/255,tn[2]/255,tn[3]/255]:[.80,.83,.90];return {...m,c:[c[0]*.8,c[1]*.8,c[2]*.8,.34],a:2,s:.86}}
    const calm=!m.T[0]&&m.s>.6?{...m,s:.42}:m;
    if(s2&&(p.node==="body"||p.node==="shell"))return {...calm,c:[1,.16,.17,1]};
    if(p.node!=="shell"||!shell||gold&&/gold$/.test(n))return calm;
    return {...calm,c:emuHex(shell,m.q?1.25:slug==="gba"?1.5:1.3).map((v,i)=>i<3?v:1),s:gold?.6:calm.s,m:gold?.4:0}};
  const parts=M.parts.map(p=>({...p,keep:true,own:false,lab:p.node==="label"&&first?(first=false,true):false,mat:paint(p)}));
  if(base==="switch"){ // a real card: dark grey (a Switch 2's is red), its picture under a red strip
    for(const p of parts)if(p.node!=="label")p.mat=triMat({c:s2?[.62,.03,.05,1]:[.075,.078,.085,1],s:.5});
    const t=vCan(620,980,(x,w,h)=>{x.beginPath();x.roundRect(0,0,w,h,34);x.clip();x.fillStyle="#131315";x.fillRect(0,0,w,h);if(art){const c=got?0:art.height*.115;x.drawImage(vCan2(art,c,w,h*.87),0,h*.13)}x.fillStyle="#e60012";x.fillRect(0,0,w,h*.13);x.fillStyle="#fff";x.textAlign="center";x.textBaseline="middle";x.font="800 46px 'Segoe UI',Arial";x.fillText(s2?"NINTENDO SWITCH 2":"NINTENDO SWITCH",w/2,h*.068,w*.86)}),b=hi[0]-.02,y0=lo[1]+.02,y1=hi[1]-.01,z=hi[2]+.004;
    for(let i=parts.length-1;i>=0;i--)if(parts[i].node==="label")parts.splice(i,1);
    parts.push(vQuads(triMat({T:[t,null,null,null],s:.42,a:1,cut:.5}),[[[[-b,y0,z],[b,y0,z],[b,y1,z],[-b,y1,z]].map(v=>v.map(c=>c/VS)),[0,0,1]]],"label"))}
  if(n==="kart-umd"){ // the white window in the middle, as it is printed on every UMD
    for(const p of parts)if(/Corrogate/.test(p.mat.n)&&p.hi[0]-p.lo[0]<.5)p.mat={...p.mat,T:[null,null,null,null],c:[.95,.95,.96,1],m:0,s:.35};
    const t=vCan(512,512,x=>{x.fillStyle="#f6f6f8";x.beginPath();x.arc(256,256,252,0,7);x.fill();x.textAlign="center";x.fillStyle="#3f6fb5";x.font="300 168px 'Segoe UI Light','Segoe UI',Arial";x.fillText("UMD",256,272);x.fillStyle="#6d6f76";x.font="400 36px 'Segoe UI',Arial";x.fillText("UNIVERSAL MEDIA DISC",256,328,400)}),r=.2165/VS,X=-.0015/VS,Y=-.0035/VS,z=.0264/VS;
    parts.push(vQuads(triMat({T:[t,null,null,null],s:.35,a:1,cut:.5}),[[[[X-r,Y-r,z],[X+r,Y-r,z],[X+r,Y+r,z],[X-r,Y+r,z]],[0,0,1]]],"body"))}
  return {parts:[...parts.filter(p=>p.mat.a<2),...parts.filter(p=>p.mat.a>=2)],h:M.size[1]/M.size[0],emu:n};
}
// A disc, drawn to its real measures: 12 cm across (a GameCube's 8), 1.2 mm thick, a 15 mm hole, a clear middle with its
// stacking ring, a mirror band, the printed face, a clear rim, and the colour of its own kind underneath.
const DISC_UNDER={cd:[.80,.81,.85],dvd:[.74,.73,.82],bd:[.17,.24,.60],ps1:[.022,.022,.030],ps2:[.16,.28,.74]};
const discKind=item=>item.kind!=="game"?(mvFormat(item)==="bd"?"bd":"dvd"):{"PlayStation":"ps1","PlayStation 2":"ps2","Nintendo GameCube":"gc","Xbox":"dvd","Xbox 360":"dvd","Wii":"dvd"}[item.system]||"cd";
function triDisc(tex,kind,scan){
  const n=200,gc=kind==="gc",q=gc?.55:1,hole=gc?.1875:.125,hub=gc?.285:.30,band=gc?.37:.383,u=DISC_UNDER[kind]||DISC_UNDER.dvd,dark=kind==="ps1",tint=dark?[.045,.045,.055,.94]:kind==="ps2"?[.26,.38,.80,.55]:[.84,.87,.92,.34];
  // turned round its axis from a profile of [radius, height]; the picture lies flat on it from above
  const turn=(pr,mat,lab)=>{const v=[],ix=[],m=pr.length;pr.forEach(([r,y],k)=>{const a=pr[Math.max(0,k-1)],b=pr[Math.min(m-1,k+1)];let nr=-(b[1]-a[1]),ny=b[0]-a[0];const l=Math.hypot(nr,ny)||1;nr/=l;ny/=l;for(let i=0;i<=n;i++){const t=i/n*Math.PI*2,c=Math.cos(t),s=Math.sin(t);v.push(c*r,y,s*r,c*nr,ny,s*nr,c*r*.5+.5,-s*r*.5+.5,1,1,1)}});
    for(let k=0;k<m-1;k++)for(let i=0;i<n;i++){const a=k*(n+1)+i,b=a+n+1;ix.push(a,a+1,b,a+1,b+1,b)}return {node:"disc",lab,mat,...Tri.mesh(new Float32Array(v),new Uint32Array(ix))}};
  const H=.01,clear=triMat({c:tint,s:.86,a:2}),silver=dark?triMat({c:[.10,.10,.12,1],m:.6,s:.8}):triMat({c:[.86,.87,.90,1],m:.85,s:.84}),s0=scan?hub:band;
  return [turn([[s0,H],[.5,H],[.75,H],[.972,H]],triMat({T:[tex,null,null,null],s:.44,disc:.03}),true),...(scan?[]:[turn([[hub,H],[band,H]],silver)]),
    turn([[.972,-H],[.75,-H],[.5,-H],[band,-H]],triMat({c:[...u,1],m:.78,s:.80,disc:dark?.42:kind==="bd"||kind==="ps2"?.75:.95})),turn([[band,-H],[hub,-H]],silver),
    turn([[.972,H],[.986,H],[.994,H*.86],[1,H*.4],[1,-H*.4],[.994,-H*.86],[.986,-H],[.972,-H]],triMat({c:dark?[.06,.06,.07,1]:kind==="ps2"?[.42,.52,.84,1]:[.84,.87,.92,1],s:.84})),
    turn([[hole,-H*.7],[hole,H*.7],[hole+.006,H],[hub-.03*q,H],[hub-.022*q,H*1.35],[hub-.008*q,H*1.35],[hub,H]],clear),turn([[hub,-H],[hole+.006,-H],[hole,-H*.7]],clear)];
}
// Cartridges: [width/height, thickness, body colour, label box %, shell photo crop, outline %]
const TRI_CARTS={
 nes:[.894,.142,"#6c6d70",[40.5,.7,45.8,66.8],[1,1,0,0],[0,0,100,0,100,81.4,94.2,81.4,94.2,100,6,100,6,81.4,0,81.4],[1.10,-.158]],
 snes:[1.541,.147,"#aeadb7",[19.4,.4,61.8,43.4],[1.087,1.1574,.525,.301],[16.3,.3,83.5,.3,83.5,3.9,99,3.9,99.8,60,99.8,99.6,.2,99.6,.4,60,1.1,3.9,16.3,3.9],[1.13,-.056]],
 n64:[1.436,.164,"#9a9ca2",[25.6,7.6,50.2,84.6],[1.0304,1.536,.576,.516],[.5,15,6,10.8,18.9,5.3,31.7,2,51,.3,70.4,2.6,83.3,6.4,96.1,13.4,99.7,18,99.3,98.6,1.2,99.6,.2,18]],
 genesis:[1.525,.17,"#141417",[10.7,2.2,77.8,90],[1,1,0,0],null],gb:[.84,.14,"#93949b",[13.1,26.7,74.2,60.2],[1.3966,1.466,.5,.525],[1.6,.2,90.6,.2,91.8,3.8,99.8,5,99.8,39,99.3,98.6,98,99.7,2,99.7,.7,98.6,.2,39,.2,1.3]],
 gba:[1.816,.15,"#6a6b73",[12.3,20.6,75.4,67.4],[1.087,1.185,.5,.282],[.2,4,2.7,.8,97.3,.8,99.8,4,99.8,18.4,98.1,20,97,99.7,3,99.7,1.9,20,.2,18.4]],
 gg:[.97,.14,"#17181b",[9,16,82.4,60],[1,1,0,0],null],ds:[.94,.115,"#232428",[7,6,86,87],null,null],n3ds:[.94,.115,"#e3e7ee",[7,6,86,81],null,null],switch:[.68,.155,"#2a2b2f",[8,21,84,69],null,null],vita:[.81,.09,"#101114",[7,7,86,77],null,null]};
async function triCart(slug,item){
  const D=TRI_CARTS[slug],[ar,dep,body,lab,crop,line,fix]=D,W=1024,H=Math.round(W/ar),cv=document.createElement("canvas");cv.width=W;cv.height=H;const x=cv.getContext("2d"),sh=cartShell(item),tint=(/--shell:(#[0-9a-f]{6})/i.exec(sh.css)||[])[1],own=tint||(item.system==="Nintendo Switch 2"?"#d5232b":body);
  x.fillStyle=own;x.fillRect(0,0,W,H);
  const shell=crop&&await picOf("/cartshell/"+(slug==="gbc"?"gb":slug));
  if(shell){const w=W*crop[0],h=H*crop[1];if(tint)x.filter="grayscale(1) brightness(1.75)";x.drawImage(shell,(W-w)*crop[2],(H-h)*crop[3],w,h);x.filter="none";if(tint){x.globalCompositeOperation="multiply";x.fillStyle=tint;x.fillRect(0,0,W,H);x.globalCompositeOperation="source-over"}}
  let art=item.label&&await picOf("/labelart/"+item.id),real=!!art;if(!art)art=await picOf("/poster/"+item.id);
  const [lx,ly,lw,lh]=lab.map((v,i)=>v/100*(i%2?H:W));
  if(art){x.save();x.beginPath();x.roundRect(lx,ly,lw,lh,W*.012);x.clip();x.fillStyle="#121214";x.fillRect(lx,ly,lw,lh);
    if(real&&fix)x.drawImage(art,lx,ly+fix[1]*lw,lw,lh*fix[0]);else if(real)x.drawImage(art,lx,ly,lw,lh);else{const k=Math.max(lw/art.width,lh/art.height),w=art.width*k,h=art.height*k;x.drawImage(art,lx+(lw-w)/2,ly+(lh-h)*.25,w,h)}x.restore()}
  const h=1/ar,out=[];
  if(line)for(let i=0;i<line.length;i+=2)out.push([line[i]/100-.5,(.5-line[i+1]/100)*h]);
  else{const r=.05;for(const [cx,cy,a0] of [[.5-r,h/2-r,0],[-.5+r,h/2-r,1],[-.5+r,-h/2+r,2],[.5-r,-h/2+r,3]])for(let i=0;i<=5;i++){const a=(a0+i/5)*Math.PI/2;out.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}}
  // go round the same way whichever way the outline was written down
  let area=0;out.forEach((p,i)=>{const q=out[(i+1)%out.length];area+=p[0]*q[1]-q[0]*p[1]});if(area<0)out.reverse();
  const z=dep/2,b=.012,face=(s)=>{const v=[0,0,s*z,0,0,s,.5,.5,1,1,1],ix=[];out.forEach(([px,py])=>v.push(px*(1-b),py*(1-b),s*z,0,0,s,px+.5,py/h+.5,1,1,1));for(let i=0;i<out.length;i++){const a=i+1,c=(i+1)%out.length+1;s>0?ix.push(0,a,c):ix.push(0,c,a)}return Tri.mesh(new Float32Array(v),new Uint32Array(ix))};
  const v=[],ix=[];out.forEach((p,i)=>{const q=out[(i+1)%out.length],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1,nx=dy/l,ny=-dx/l,R=[[p,1-b,z,.6],[q,1-b,z,.6],[p,1,z-b,0],[q,1,z-b,0],[p,1,-z+b,0],[q,1,-z+b,0],[p,1-b,-z,-.6],[q,1-b,-z,-.6]],o=v.length/11;for(const [c,k,zz,nz] of R)v.push(c[0]*k,c[1]*k,zz,nx,ny,nz,.02,.5,1,1,1);for(let j=0;j<6;j+=2)ix.push(o+j,o+j+2,o+j+1,o+j+1,o+j+2,o+j+3)});
  const c=hexRGB(own);return {parts:[{node:"c",mat:triMat({T:[Tri.texture(cv),null,null,null],s:.42}),...face(1)},{node:"c",mat:triMat({c,s:.3}),...face(-1)},{node:"c",mat:triMat({c,s:.34}),...Tri.mesh(new Float32Array(v),new Uint32Array(ix))}],h};
}
// Where it all goes, measured on the models. y: up, z: towards you.
// lid/tray: the moving part, o: where the disc or the cartridge ends up,
// r: a disc's radius or a cartridge's width, by its real size next to the console's.
const TRI_IN={
 "PlayStation":{m:"ps1",t:"lid",o:[0,.0572,-.022],r:.33,hinge:[.0908,-.4895],open:1.3,cam:[.42,.62,5.1]},
 "Sega Dreamcast":{m:"dreamcast",t:"lid",o:[0,.1326,-.0564],r:.4233,hinge:[.2046,-.6349],open:1.15,cam:[.42,.62,5.2]},
 "Sega Saturn":{m:"saturn",t:"lid",o:[0,.0863,.033],r:.33,hinge:[.150,-.368],open:1.2,cam:[.42,.62,5.1]},
 "Nintendo GameCube":{m:"gamecube",t:"lid",o:[0,.352,.172],r:.314,hinge:[.33,-.47],open:1.22,cam:[.42,.66,5.4]},
 "PlayStation 2":{m:"ps2",t:"tray",o:[.324,.142,.06],r:.33,out:.92,cam:[-.42,.5,5.2]},
 "Xbox":{m:"xbox",t:"tray",o:[-.3392,.1230,.3113],r:.3038,out:.665,cam:[.42,.5,5.2]},
 "Xbox 360":{m:"xbox360",t:"tray",o:[.034,.342,.366],r:.373,out:.80,side:1,cam:[.72,.2,5.6]},
 "Wii":{m:"wii",t:"slot",o:[.058,.11,.1],r:.36,side:1,cam:[.72,.16,5.6]},
 "Nintendo Entertainment System":{m:"nes",t:"nes",o:[-.19,.175,.115],r:.70,cam:[.36,.36,5.2]},
 "Super Nintendo":{m:"snes",t:"top",o:[0,.215,-.115],r:.84,deep:.20,flap:[.222,-.176,"lid"],cam:[.4,.42,5.6]},
 "Nintendo 64":{m:"n64",t:"top",o:[0,.139,-.2595],r:.678,deep:.20,cam:[.4,.44,5.4]},
 "Sega Genesis":{m:"genesis",t:"top",o:[.172,.12,-.23],r:.575,deep:.13,flap:[.13,-.28,"flap"],cam:[.4,.46,5.2]},
 "Game Boy":{m:"gb",t:"back",o:[0,.835,-.096],r:.643,cam:[.4,.12,5.6]},"Game Boy Color":{m:"gbc",t:"back",o:[0,.84,-.035],r:.70,cam:[.4,.12,5.6]},
 "Game Boy Advance":{m:"gba",t:"back",o:[0,.4995,-.0607],r:.6785,cam:[.4,.16,5]},"Sega Game Gear":{m:"gamegear",t:"back",o:[0,.46,-.08],r:.56,cam:[.4,.16,5]},
 "Nintendo DS":{m:"ds",t:"rear",o:[.117,-.351,-.4144],r:.3218,cam:[.5,.4,5]},"Nintendo 3DS":{m:"n3ds",t:"rear",o:[-.2006,-.2516,-.3176],r:.2758,cam:[.5,.42,4.4]},
 "PlayStation Portable":{m:"psp",t:"umd",o:[0,.0138,-.072],r:.688,hinge:[-.3388,-.0953],cam:[.4,.12,5]},
 "PlayStation Vita":{m:"vita",t:"slotin",o:[-.2829,.410,-.0223],r:.2176,cam:[-.4,.22,4.8]},"Nintendo Switch":{m:"switch",t:"slotin",o:[.45,.385,0],r:.161,cam:[-.4,.22,4.8]},
 "Nintendo Switch 2":{m:"switch2",t:"slotin",o:[.42,.39,0],r:.141,cam:[-.4,.22,4.8]},
 "Arcade":{m:"arcade",t:"coin",o:[-.044,-.2515,.2836],r:.0122,cam:[.35,.1,4.6]}
};
// the power button and the light that comes on: b: where the button is, go: how it
// moves, l: the lights [x,y,z,size], c: their colour, v: from where you see it
const TRI_ON={
 "Nintendo Entertainment System":{b:[-.43,-.12,.6],go:[0,0,-.022],l:[[-.538,-.124,.584,1]],c:"#ff2a1c",v:[.05,.12]},
 "Super Nintendo":{b:[-.26,.17,.28],go:[0,0,-.03],l:[[-.508,-.002,.722,.7]],c:"#ff2a1c",v:[-.1,.45]},
 "Nintendo 64":{b:[-.3975,.1582,.3435],go:[0,.004,-.045],l:[[0,-.0842,.5353,1]],c:"#ff2a1c",v:[-.05,.35]},
 "Nintendo GameCube":{b:[-.424,.4,-.19],go:[0,-.03,0],l:[[-.08,.398,.585,.8],[0,.398,.585,.9],[.08,.398,.585,.8]],c:"#ff8a1e",v:[-.15,.62]},
 "Wii":{b:[-.06,.48,.55],go:[0,0,-.012],l:[[-.073,.482,.556,.7]],c:"#46ff6a",v:[.1,.1]},
 "Sega Genesis":{b:[-.36,.08,.26],go:[-.05,0,0],l:[[.178,.15,.335,1]],c:"#ff2a1c",v:[.05,.62]},
 "Sega Saturn":{b:[-.3984,.1945,.5331],go:[0,-.010,0],l:[[-.2308,.1835,.5732,.8]],c:"#46ff6a",v:[-.12,.5]},
 "Sega Dreamcast":{b:[-.5185,.1669,.5474],go:[0,-.014,0],l:[[0,.2143,.5643,1.5]],c:"#ff4a10",v:[-.12,.5]},
 "PlayStation":{b:[-.5775,.121,.341],go:[0,-.014,0],up:.009,l:[[-.5885,.099,.517,.8]],c:"#46ff6a",v:[-.15,.55]},
 "PlayStation 2":{b:[.737,.162,.49],go:[0,0,-.014],l:[[.757,.181,.514,.8]],c:"#46ff6a",v:[.12,.08]},
 "Xbox":{b:[0,-.1195,.6810],go:[0,0,-.010],l:[[0,-.0020,.6774,1.2]],c:"#8dff3c",v:[.05,.12]},
 "Xbox 360":{b:[.0186,-.25,.83],go:[0,0,-.012],l:[[.0186,-.2516,.835,1.5]],c:"#7dff3c",v:[.25,.05]},
 "Game Boy":{b:[-.358,.84,0],go:[.04,0,0],l:[[-.379,.447,.180,.8]],c:"#ff2a1c",v:[-.18,.12]},
 "Game Boy Color":{b:[.46,.38,.06],go:[0,.06,0],l:[[-.39,.557,.147,1]],c:"#ff2a1c",v:[.18,.05]},
 "Game Boy Advance":{l:[[.5511,.3202,.138,.8]],c:"#46ff6a",v:[.05,.08]},
 "Sega Game Gear":{b:[.694,.44,-.075],go:[-.03,0,0],l:[[-.418,.149,.114,1]],c:"#ff2a1c",v:[-.1,.12]},
 "Nintendo DS":{b:[-.549,-.2506,-.2691],go:[0,-.004,0],l:[[.2584,-.2575,.3159,.8]],c:"#46ff6a",v:[.15,.5]},
 "Nintendo 3DS":{b:[.3352,-.1922,.2098],go:[0,-.004,0],l:[[.3494,-.2257,.2990,.7]],c:"#39a8ff",v:[.1,.32]},
 "PlayStation Portable":{b:[.853,-.2296,.0318],go:[.0098,.0238,0],l:[[.8492,-.1376,.1239,.7]],c:"#46ff6a",v:[.98,.06]},
 "PlayStation Vita":{b:[-.6132,.4154,-.0099],go:[0,-.006,0],l:[[-.7002,-.2146,.0935,.7]],c:"#5db4ff",v:[-.05,.1]},
 "Nintendo Switch":{s:[-.575,.575,-.31,.325,.056],l:[],v:[-.05,.1]},
 "Nintendo Switch 2":{s:[-.655,.655,-.355,.352,.058],l:[],v:[-.05,.1]}
};
let triHave=null;
// the names of the models; who wants to draw waits for the engine too
const triList=()=>babReady().then(triNames);
const triNames=()=>triHave||(triHave=fetch("/api/models").then(r=>r.json()).then(j=>new Set(j.models||[])).catch(()=>new Set()));
async function triSystem(name){const s=name in TRI_IN?TRI_IN[name].m:sysSlug(name);if(!(await triList()).has(s))return null;const m=await Tri.load(s);if(m&&m.fit&&!m.fitted){m.fitted=true;if(TRI_IN[name])Object.assign(TRI_IN[name],m.fit.i||{});if(TRI_ON[name])Object.assign(TRI_ON[name],m.fit.on||{});if(TRI_PAD[name])Object.assign(TRI_PAD[name],m.fit.pad||{})}return m}
// ---- the controllers are plugged in first. k: console units for one millimetre, at: where the ports are,
// c: the cable's colour, x: where the cable leaves the controller (mm), one for each player
let goPlayers=1;
const TRI_PAD={
 "Nintendo Entertainment System":{m:"nes",k:.00585,c:"#1d1d1f",x:[-21,12,-33],at:[[.383,-.10,.571],[.493,-.10,.571]]},
 "Super Nintendo":{m:"snes",k:.00615,c:"#1b1b1d",x:[0,9,-30],at:[[-.261,0,.750],[.26,0,.750]]},
 "Nintendo 64":{m:"n64",k:.00570,c:"#1b1b1d",x:[0,34,-70],at:[[-.370,-.047,.622],[-.209,-.047,.628],[.207,-.047,.628],[.368,-.047,.622]]},
 "Sega Genesis":{m:"genesis",k:.00550,c:"#19191b",x:[0,13,-36],at:[[.30,-.077,.602],[.474,-.077,.602]]},
 "Nintendo GameCube":{m:"gamecube",k:.0074,c:"#2a2a2d",x:[0,40,-40],at:[[-.315,.065,.698],[-.099,.065,.698],[.096,.065,.698],[.313,.065,.698]]},
 "Sega Saturn":{m:"saturn",k:.00555,c:"#19191b",x:[0,14,-36],at:[[-.17,-.132,.621],[.168,-.132,.621]]},
 "Sega Dreamcast":{m:"dreamcast",k:.00706,c:"#807f90",x:[0,34,58],at:[[-.328,-.068,.674],[-.11,-.068,.674],[.109,-.068,.674],[.326,-.068,.674]]},
 "PlayStation":{m:"ps1",k:.00598,c:"#6d6b69",x:[0,34,-44],at:[[-.196,-.05,.546],[.196,-.05,.546]]},
 "PlayStation 2":{m:"ps2",k:.00545,c:"#19191b",x:[0,38,-44],at:[[-.579,.032,.509],[-.296,.032,.509]]},
 "Xbox":{m:"xbox",k:.00469,c:"#19191b",x:[0,34,-52],at:[[-.47,-.086,.606],[-.294,-.086,.617],[.294,-.086,.617],[.47,-.086,.606]]},
 "Xbox 360":{m:"xbox360",k:.0062,air:1,led:[[0,44,-29]],lc:"#8dff3c",r:1.5},
 "Wii":{m:"wii",k:.0078,air:1,led:[[-7.5,31,55]],lc:"#5cc8ff",r:.8},
 "Nintendo Switch":{joy:1},"Nintendo Switch 2":{joy:2}
};
async function goPads(system,con,flo,n){
  const D=TRI_PAD[system],E=x=>x<=0?0:x>=1?1:x*x*(3-2*x),sp=(t,a,b)=>E((t-a)/(b-a)),mv=Tri.move;if(!D)return null;
  if(D.joy){ // the two halves slide down their rails; on the second Switch they jump onto their magnets
    if(!con.parts.some(p=>p.node==="jl"))return null;const pos=(t,a)=>{const k=D.joy===1?1-sp(t,a,a+.75):1-Math.pow(sp(t,a,a+.6),2.2);return k};
    return {len:2.35,sounds:D.joy===1?[[.55,"slide"],[1.18,"plug2"],[1.0,"slide"],[1.68,"plug2"]]:[[.95,"plug2"],[1.45,"plug2"]],things:()=>[],nodes(t){const L=pos(t,.45),R=pos(t,.95);return D.joy===1?{jl:mv(0,.80*L,0),jr:mv(0,.80*R,0)}:{jl:mv(-.42*L,.03*L,.02*L),jr:mv(.42*R,.03*R,.02*R)}},cam:(t,c)=>{const k=1-sp(t,1.6,2.35);return {...c,yaw:c.yaw+(-.16-c.yaw)*k*.8,pitch:c.pitch+(.16-c.pitch)*k,dist:c.dist+(5.0-c.dist)*k,at:c.at.map((v,i)=>v+([0,.14,0][i]-v)*k)}},free(){}}}
  const L=await triList();if(!L.has("pad-"+D.m)||!D.air&&!L.has("plug-"+D.m))return null;const P=await Tri.load("pad-"+D.m),J=D.air?null:await Tri.load("plug-"+D.m);if(!P||!D.air&&!J)return null;const K=D.k*1000,mm=D.k;
  if(D.air){ // no cable: held up, its button pressed, its light comes on
    const q=t=>{const u=1-sp(t,0,.6)+sp(t,1.75,2.35);return [u,Math.sin(t*2)*.03]};let M;const wii=system==="Wii";
    return {len:2.4,sounds:[[.95,system==="Xbox 360"?"beep360":"press"]],nodes:()=>null,
      things(t,c){const [u,w]=q(t),f=[Math.sin(c.yaw)*Math.cos(c.pitch),Math.sin(c.pitch),Math.cos(c.yaw)*Math.cos(c.pitch)],d=c.dist*.36;M=Tri.all(mv(c.at[0]+f[0]*d,c.at[1]+f[1]*d-.10-u*1.9,c.at[2]+f[2]*d),Q.mat(Q.mul(Q.mul(Q.ax("y",c.yaw+w+(wii?.22:-.10)),Q.ax("x",-c.pitch)),Q.ax("x",wii?1.18:1.02)),[0,0,0],K*(wii?.80:.74)),mv(0,-.03,0));const dn=sp(t,.9,.98)-sp(t,1.1,1.2);return [{parts:P.parts,M:Tri.mul(mv(0,-.006*dn,0),M)}]},
      cam:(t,c)=>c,glow(t){const k=sp(t,.98,1.06)*(1-sp(t,1.8,2.1));if(!k||!M)return [];return D.led.map(v=>{const p=v.map(a=>a/1000);return [[M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12],M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13],M[2]*p[0]+M[6]*p[1]+M[10]*p[2]+M[14]],D.r,D.lc,k]})},free(){}}}
  n=Math.max(1,Math.min(n||1,D.at.length));const lo=flo===undefined?-.3:flo,W=P.size[0]*K,dep=P.size[2]*K,plugL=.040*K,rad=2.15*mm,mat=triMat({c:hexRGB(D.c),s:.42}),N=64,S=9;
  // every controller lies on the table in front of its port, the first one lined up with the first port
  const ports=D.at.slice(0,n),mid=(n-1)/2,cx=n===1?ports[0][0]*.45:0,pads=ports.map((p,i)=>({p,x:cx+(i-mid)*W*1.14,z:p[2]+.80+dep/2+(n>2?.10*Math.abs(i-mid):0),yaw:n===1?(p[0]>0?.14:-.14):(mid-i)*-.10,t0:.35+i*.8}));
  const cord=pads.map(()=>{const ix=[];for(let i=0;i<N;i++)for(let j=0;j<S;j++){const a=i*(S+1)+j,b=a+S+1;ix.push(a,b,a+1,a+1,b,b+1)}return {node:"cord",mat,...Tri.mesh(new Float32Array((N+1)*(S+1)*11),new Uint32Array(ix))}});
  const curve=(P,u)=>{const m=P.length-1,f=Math.min(m-1e-6,Math.max(0,u*m)),i=Math.floor(f),t=f-i,g=q=>P[Math.max(0,Math.min(m,q))],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);return [0,1,2].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t))};
  const tube=(m,P)=>{const v=new Float32Array((N+1)*(S+1)*11),C=[];for(let i=0;i<=N;i++){const c=curve(P,i/N);C.push(c)}for(let q=0;q<26;q++)for(let i=2;i<N-1;i++)for(let k=0;k<3;k++)C[i][k]+=((C[i-1][k]+C[i+1][k])/2-C[i][k])*.55;for(const c of C)c[1]=Math.max(c[1],lo+rad);let up=[0,1,0];
    for(let i=0;i<=N;i++){const a=C[Math.max(0,i-1)],b=C[Math.min(N,i+1)],T=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...T)||1;T.forEach((_,k)=>T[k]/=l);const d=up[0]*T[0]+up[1]*T[1]+up[2]*T[2];up=up.map((q,k)=>q-T[k]*d);let u=Math.hypot(...up);if(u<.05){up=[1,0,0];u=1}up=up.map(q=>q/u);const s=[T[1]*up[2]-T[2]*up[1],T[2]*up[0]-T[0]*up[2],T[0]*up[1]-T[1]*up[0]];
      for(let j=0;j<=S;j++){const h=j/S*6.28319,x=Math.cos(h),y=Math.sin(h),o=(i*(S+1)+j)*11,nn=[0,1,2].map(k=>up[k]*x+s[k]*y);for(let k=0;k<3;k++){v[o+k]=C[i][k]+nn[k]*rad;v[o+3+k]=nn[k]}v[o+6]=.5;v[o+7]=.5;v[o+8]=v[o+9]=v[o+10]=1}}
    const g=Tri.gl;g.bindBuffer(g.ARRAY_BUFFER,m.b);g.bufferData(g.ARRAY_BUFFER,v,g.DYNAMIC_DRAW);g.bindBuffer(g.ARRAY_BUFFER,null)};
  const end=pads[n-1].t0+1.55,len=end+.95;let still=false;
  const things=t=>{const o=[];pads.forEach((q,i)=>{const w=t-q.t0,[x,y,z]=q.p,a=sp(w,0,.85),b=Math.pow(sp(w,.98,1.42),1.5),sd=q.x<x?-1:1;
      // it lies by the controller, is lifted, lined up, and pushed home
      const A=[x+sd*.16*(1-a),lo+.09+(y-lo-.09)*a+.10*Math.sin(a*Math.PI),z+.50+(.17-.50)*a-.17*b],q0=Q.mul(Q.ax("y",sd*.55*(1-a)),Q.ax("x",-.22*(1-a)));
      const Mp=Q.mat(q0,A,K);o.push({parts:J.parts,M:Mp});const S0=Math.sin(q.yaw),C0=Math.cos(q.yaw),R=(u,v,s)=>[q.x+(u*C0+s*S0)*mm,lo+v*mm,q.z+(-u*S0+s*C0)*mm];
      o.push({parts:P.parts,M:Tri.all(mv(q.x,lo,q.z),Q.mat(Q.ax("y",q.yaw),[0,0,0],K))});
      if(!still||t<len){const bk=v=>[Mp[8]*v/K+A[0],Mp[9]*v/K+A[1],Mp[10]*v/K+A[2]],r0=bk(plugL-.012),r1=bk(plugL+.07),front=D.x[2]>0,e0=R(D.x[0],D.x[1],D.x[2]),e1=R(D.x[0]+(front?0:0),Math.max(6,D.x[1]*.55),D.x[2]+(front?26:-17)),g=lo+rad,s1=sd*(W*.5+.05);
        const mids=front?[[r1[0]+sd*.05,g,r1[2]+.12],[q.x-sd*(W*.62+.03),g,q.z-dep*.35],[q.x-sd*(W*.60),g,q.z+dep*.42],[q.x-sd*W*.22,g,q.z+dep*.66]]:[[r1[0]+sd*.04,g+.01,r1[2]+.10],[r1[0]-sd*.20,g,(r1[2]+e1[2])/2-.03],[e1[0]+sd*.17,g,(r1[2]+e1[2])/2+.08],[e1[0]+sd*.06,g,e1[2]-.05]];
        tube(cord[i],[r0,r1,...mids,e1,e0])}
      o.push({parts:[cord[i]]})});if(t>=len)still=true;return o};
  return {wired:1,len,sounds:pads.map(q=>[q.t0+1.36,"plug"]),things,nodes:()=>null,
    cam(t,c){const k=sp(t,.15,1.15)-sp(t,end,len),q=pads.map(z=>z.p),f=Math.max(0,Math.min(n-1,(t-pads[0].t0-.95)/.8)),i=Math.floor(f),a=q[i],b=q[Math.min(n-1,i+1)],u=E(f-i),at=[a[0]+(b[0]-a[0])*u,a[1]+.02,a[2]+.10],side=pads[0].x<=ports[0][0]?.62:-.62,wide={yaw:n>2?.12:.30,pitch:.46,dist:4.9+Math.max(0,n-1)*.62+(n>2?(W-.7)*2.2:0),at:[cx*.5,lo+.14,pads[0].p[2]+.32]},h=1-sp(t,end,len),m=(x,y,s)=>x+(y-x)*s,base={yaw:m(c.yaw,wide.yaw,h),pitch:m(c.pitch,wide.pitch,h),dist:m(c.dist,wide.dist,h),at:c.at.map((v,j)=>m(v,wide.at[j],h))};
      return {...c,yaw:m(base.yaw,side,k),pitch:m(base.pitch,.36,k),dist:m(base.dist,1.95+n*.10,k),at:base.at.map((v,j)=>m(v,at[j],k))}},
    free(){nFree(cord)}};
}
// the scene: returns the same kind of thing the photo one does
async function goScene3D(host,item,path){
  const G=TRI_IN[item.system];if(!G)return null;const con=G.t==="coin"?await cabFor(item):await triSystem(item.system);if(!con)return null;Tri.table();await Tri.wood;if(G.t==="coin"){const c=con.coin&&con.coin[0];G.o=c?c.slice():[-.03,-.2,((con.parts||[]).reduce((a,p)=>Math.max(a,p.hi?p.hi[2]:0),0)||.3)*.75]}
  const s=item.system,cv=document.createElement("canvas");cv.className="go-3d";host.appendChild(cv);
  let part,pack=null,disc=/^(lid|tray|slot)$/.test(G.t);
  if(disc){const ds=jewelDiscs(item),d=ds.find(x=>x.path===path)||ds[0],img=await picOf(item.label?"/labelart/"+d.id:"/jewel/front/"+item.id),c=document.createElement("canvas");c.width=c.height=1024;const x=c.getContext("2d");
    x.fillStyle="#d5d8df";x.fillRect(0,0,1024,1024);if(img){const k=item.label?Math.max(1024/img.width,1024/img.height):Math.max(1024/img.width,1024/img.height);x.drawImage(img,(1024-img.width*k)/2,(1024-img.height*k)/2,img.width*k,img.height*k)}
    if(!item.label){x.fillStyle="#e9ecf2";x.beginPath();x.arc(512,512,185,0,7);x.fill()}
    part={parts:triDisc(Tri.texture(c),discKind(item),!!item.label),h:2}}
  else if(G.t==="umd")part=await realCart("umd",item);
  else if(G.t==="coin"){ // a real quarter: heads, tails and a reeded edge
    const side=async u=>{const i=await picOf(u),c=document.createElement("canvas");c.width=c.height=512;const x=c.getContext("2d");x.fillStyle="#a9abaf";x.fillRect(0,0,512,512);if(i)x.drawImage(i,0,0,512,512);x.globalCompositeOperation="multiply";const g=x.createRadialGradient(200,170,40,256,256,300);g.addColorStop(0,"#fff");g.addColorStop(1,"#c9c4ba");x.fillStyle=g;x.fillRect(0,0,512,512);x.globalCompositeOperation="source-over";for(let k=0;k<60;k++){x.strokeStyle=`rgba(${k%2?"255,255,255":"40,36,30"},${Math.random()*.16})`;x.lineWidth=.6+Math.random();x.beginPath();const a=Math.random()*512,b=Math.random()*512;x.moveTo(a,b);x.lineTo(a+Math.random()*60-30,b+Math.random()*60-30);x.stroke()}return Tri.texture(c)};
    const [A,B]=await Promise.all([side(QUARTER.a),side(QUARTER.b)]),n=96,H=.072,face=s=>{const v=[],ix=[];for(const [r,y,ny,nr] of [[0,H-.012,1,0],[.90,H-.012,1,0],[.93,H,.9,-.3],[.985,H,.9,.4],[1,H-.02,.3,.95]])for(let i=0;i<=n;i++){const a=i/n*6.28319,X=Math.cos(a),Z=Math.sin(a);v.push(X*r,y*s,Z*r,X*nr,ny*s,Z*nr,.5+X*r*.5,.5-Z*r*.5*s,1,1,1)}for(let k=0;k<4;k++)for(let i=0;i<n;i++){const a=k*(n+1)+i,b=a+n+1;s>0?ix.push(a,b,a+1,a+1,b,b+1):ix.push(a,a+1,b,a+1,b+1,b)}return Tri.mesh(new Float32Array(v),new Uint32Array(ix))},w=[],wi=[];
    for(let i=0;i<=n*2;i++){const a=i/(n*2)*6.28319,q=a+(i%2?.35:-.35),X=Math.cos(a),Z=Math.sin(a);w.push(X,H-.02,Z,Math.cos(q),0,Math.sin(q),.5,.5,1,1,1,X,-H+.02,Z,Math.cos(q),0,Math.sin(q),.5,.5,1,1,1)}for(let i=0;i<n*2;i++){const a=i*2;wi.push(a,a+2,a+1,a+1,a+2,a+3)}
    const m=T=>triMat({T:[T,null,null,null],m:.55,s:.70});part={parts:[{node:"c",mat:m(A),...face(1)},{node:"c",mat:m(B),...face(-1)},{node:"c",mat:triMat({c:[.72,.60,.50,1],m:.8,s:.6}),...Tri.mesh(new Float32Array(w),new Uint32Array(wi))}],h:2}}
  else{const pak=CART_PAKS[s]||CASE_CARTS[s]||(s==="Nintendo 64"?["n64"]:/Switch/.test(s)?["switch"]:s==="PlayStation Vita"?["vita"]:null),slug=pak&&(pak[0]==="gbc"?"gb":pak[0]);if(!slug||!TRI_CARTS[slug])return cv.remove(),null;part=await realCart(slug,item);if(!part)return cv.remove(),null;if(slug==="nes")pack=nesBox(item,await picOf("/n64front/"+item.id),true)}
  const X=a=>Q.ax("x",a),Y=a=>Q.ax("y",a),Z=a=>Q.ax("z",a),PI=Math.PI,o=G.o,r=G.r,h=disc?0:part.h*r,cam0=G.cam;
  const mk=(p,q,k=r)=>({p,q,k}),blend=(a,b,k)=>({p:goMix(a.p,b.p,k),q:Q.mix(a.q,b.q,k),k:a.k+(b.k-a.k)*k});
  const faceCam=(yaw,pitch,extra)=>Q.mul(Q.mul(Y(yaw),X(-pitch)),extra||[0,0,0,1]);
  const camAt=t=>({yaw:cam0[0],pitch:cam0[1],dist:cam0[2],at:[0,.1,0]});
  let len=4.4,sounds=[],draw;const nodes={},hinge=(n,y,z,a)=>nodes[n]=Tri.all(Tri.move(0,y,z),Tri.turn("x",a),Tri.move(0,-y,-z));
  // held up for a look first, near you and turned to face you
  const hold=(cam,size=1.55,rise=.30)=>{const [yw,pt,d]=cam,f=[Math.sin(yw)*Math.cos(pt),Math.sin(pt),Math.cos(yw)*Math.cos(pt)],n=d*.36;return mk([f[0]*n,.1+f[1]*n+rise,f[2]*n],faceCam(yw,pt,disc?X(PI/2):undefined),r*(disc?.62:.66)*size/ (disc?1:1))};
  let camF=camAt,pose;
  const H=hold(cam0),wob=t=>({p:[H.p[0],H.p[1]+Math.sin(t*2.2)*.012,H.p[2]],q:Q.mul(H.q,disc?Q.mul(X(Math.sin(t*1.9)*.10),Z(Math.sin(t*1.5+.6)*.14)):Q.mul(Y(Math.sin(t*1.9)*.22),X(Math.sin(t*1.5)*.08))),k:H.k});
  if(G.t==="lid"){
    const C=mk(o,[0,0,0,1]),Ch=mk([o[0],o[1]+.036,o[2]],X(.035)),B=mk([o[0],o[1]+.52,o[2]+.10],X(.24)),lift=x=>hinge("lid",G.hinge[0],G.hinge[1],-G.open*x);sounds=[[.7,"lid"],[2.72,"in"],[3.25,"shut"]];len=4.6;
    draw=t=>{lift(goSpan(t,.7,1.35)-goSpan(t,2.95,3.4));const a=Math.max(0,t-3.3);pose=t<1.15?wob(t):t<2.05?blend(wob(t),B,goSpan(t,1.15,1.95)):t<2.56?blend(B,Ch,goSpan(t,1.95,2.5)):blend(Ch,C,Math.pow(goSpan(t,2.62,2.76),1.6));pose={...pose,q:Q.mul(pose.q,Y(-a*a*9))};if(G.spin)nodes.spin=Tri.all(Tri.move(G.spin[0],0,G.spin[1]),Tri.turn("y",-a*a*9),Tri.move(-G.spin[0],0,-G.spin[1]))};
    camF=t=>({yaw:cam0[0]-.10*goSpan(t,.3,3.2),pitch:cam0[1]+.10*goSpan(t,1,2.4)-.16*goSpan(t,3.2,4.5),dist:cam0[2]-.7*goSpan(t,.9,2.6)+.5*goSpan(t,3.2,4.5),at:[0,.1,0]});
  }else if(G.t==="tray"&&item.digital){ // a downloaded game has no disc: the console just comes on
    len=.9;draw=()=>{pose={...mk(o,[0,0,0,1]),hide:true}};camF=()=>({yaw:cam0[0],pitch:cam0[1],dist:cam0[2],at:[0,.1,0]});
  }else if(G.t==="tray"){
    const out=G.out,sd=G.side?Z(-PI/2):[0,0,0,1],C=mk([o[0],o[1],o[2]+out],sd),B=mk(G.side?[o[0]+.42,o[1]+.1,o[2]+out+.25]:[o[0],o[1]+.42,o[2]+out+.10],G.side?Q.mul(sd,X(.1)):X(.22));sounds=[[.45,"tray"],[2.55,"in"],[2.95,"tray"],[3.6,"shut"]];len=4.7;
    draw=t=>{const k=goSpan(t,.45,1.2)-goSpan(t,2.95,3.65);nodes.tray=Tri.move(0,0,out*k);pose=t<1.15?wob(t):t<2.0?blend(wob(t),B,goSpan(t,1.15,2.0)):blend(B,C,Math.pow(goSpan(t,2.0,2.58),1.3));if(t>2.9)pose={...C,p:[o[0],o[1],o[2]+out*k]}};
    camF=t=>({yaw:cam0[0],pitch:cam0[1]+(G.side?0:.12)*goSpan(t,.8,2.2)-.08*goSpan(t,3.2,4.6),dist:cam0[2]-.5*goSpan(t,.9,2.4)+.3*goSpan(t,3.4,4.6),at:[0,.05,.22*(goSpan(t,.4,1.4)-goSpan(t,3,4))]});
  }else if(G.t==="slot"){
    const sd=Z(-PI/2),B=mk([o[0],o[1],1.45],sd),C=mk([o[0],o[1],o[2]],sd);sounds=[[2.1,"tray"],[2.9,"in"]];len=4.3;
    draw=t=>{const a=goSpan(t,1.0,1.95),b=goSpan(t,2.0,2.95);pose=t<1.0?wob(t):t<2.0?blend(wob(t),B,a):blend(B,C,b);if(t>3)pose.hide=true};
    camF=t=>({yaw:cam0[0]-.12*goSpan(t,.9,2.6),pitch:cam0[1],dist:cam0[2]-.4*goSpan(t,.9,2.5),at:[0,.08,.15*(1-goSpan(t,2.8,4))]});
  }else if(G.t==="nes"){
    const flat=Q.mul(Y(PI),X(-PI/2)),B=mk([o[0],o[1]+.03,1.12],Q.mul(X(.10),flat)),C=mk([o[0],o[1],o[2]],flat),dn=a=>Tri.all(Tri.move(0,.16,-.23),Tri.turn("x",a),Tri.move(0,-.16,.23));sounds=[[.6,"lid"],[2.65,"in"],[3.1,"on"],[3.7,"shut"]];len=4.8;
    draw=t=>{hinge("lid",.268,.345,-1.12*(goSpan(t,.6,1.15)-goSpan(t,3.4,3.85)));const p=.075*(goSpan(t,2.95,3.15)-.12*goSpan(t,3.15,3.3));nodes.cradle=dn(p);if(t<1.0)pose=wob(t);else if(t<2.05){const w=wob(t),a=goSpan(t,1.0,1.55),b=goSpan(t,1.4,2.05),m=goSpan(t,1.0,2.05),tl=Q.mix(w.q,Q.mul(Y(0),X(-PI/2+.1)),a);pose={p:goMix(w.p,B.p,m).map((v,i)=>i===1?v+.16*Math.sin(m*PI):v),q:Q.mix(Q.mul(Y(PI*b),tl),B.q,goSpan(t,1.8,2.05)),k:w.k+(B.k-w.k)*m}}else pose=blend(B,C,goSpan(t,2.05,2.72));if(t>2.7)pose.pre=dn(p)};
    camF=t=>({yaw:cam0[0]-.12*goSpan(t,1,3),pitch:cam0[1]+.10*goSpan(t,1,2.2)-.10*goSpan(t,2.6,3.4),dist:cam0[2]-.85*goSpan(t,1,2.6)+.3*goSpan(t,3.6,4.7),at:[-.06*goSpan(t,1,2),.12,.12]});
  }else if(G.t==="top"){
    const C=mk([o[0],o[1]-G.deep+h/2,o[2]],[0,0,0,1]),B=mk([o[0],o[1]+h/2+.12,o[2]],[0,0,0,1]);sounds=[[2.55,"in"],[3.15,"on"]];len=4.2;
    draw=t=>{const k=goSpan(t,2.0,2.6);pose=t<1.05?wob(t):t<1.95?blend(wob(t),B,goSpan(t,1.05,1.95)):blend(B,C,Math.pow(k,1.5));if(G.flap)nodes[G.flap[2]]=Tri.all(Tri.move(0,G.flap[0],G.flap[1]),Tri.turn("x",1.5*goSpan(t,2.12,2.35)),Tri.move(0,-G.flap[0],-G.flap[1]))};
    camF=t=>({yaw:cam0[0]-.14*goSpan(t,1,3),pitch:cam0[1]+.06*goSpan(t,1,2.4),dist:cam0[2]-.8*goSpan(t,1,2.6),at:[0,.16,0]});
  }else if(G.t==="back"||G.t==="umd"){ // round to the back to watch it go in, then to the front again
    const umd=G.t==="umd",bk=Y(PI),yb=PI-.42,C=mk(umd?o:[o[0],o[1]-h/2+(s==="Game Boy Advance"?.0:.0),o[2]],bk),B=mk(umd?[0,.62,-.42]:[o[0],o[1]+h/2+.04,o[2]],umd?Q.mul(X(-.25),bk):bk);
    const Hb=(()=>{const c=[yb,.2,cam0[2]],w=hold(c);return w})(),wb=t=>({p:[Hb.p[0],Hb.p[1]+Math.sin(t*2.2)*.012,Hb.p[2]],q:Q.mul(Hb.q,Y(Math.sin(t*1.9)*.18)),k:Hb.k});
    sounds=umd?[[.9,"lid"],[2.72,"in"],[3.3,"shut"]]:[[2.75,"in"]];len=umd?5:4.8;
    // a PSP's door swings out from the bottom; the UMD slides down into the door, and both close together
    const [hy,hz]=G.hinge||[0,0],open=-.62,door=(p,a)=>{const y=p[1]-hy,z=p[2]-hz,c=Math.cos(a),s=Math.sin(a);return [p[0],hy+y*c-z*s,hz+y*s+z*c]};
    draw=t=>{if(!umd){pose=t<1.3?wb(t):t<2.15?blend(wb(t),B,goSpan(t,1.3,2.15)):blend(B,C,Math.pow(goSpan(t,2.15,2.85),1.3));return}
      const a=open*(goSpan(t,.9,1.4)-goSpan(t,2.98,3.4)),up=u=>mk(door([o[0],o[1]+1.02*(1-u),o[2]],a),Q.mul(X(a),bk));hinge("lid",hy,hz,a);
      pose=t<1.25?wb(t):t<2.05?blend(wb(t),up(0),goSpan(t,1.25,2.05)):up(Math.pow(goSpan(t,2.05,2.85),1.2))};
    camF=t=>{const f=goSpan(t,umd?3.4:3.1,umd?4.7:4.4);return {yaw:yb+(2*PI+cam0[0]*.4-yb)*f,pitch:(umd?.34:.24)*(1-f)+.08*f,dist:cam0[2]+((G.up||0)*2.6-.35)*goSpan(t,1.1,2.1)*(1-f),at:[0,umd?.05:(.14+(G.up||0)*goSpan(t,1.1,2.1))*(1-f),0]}};
  }else if(G.t==="rear"||G.t==="front"){
    const back=G.t==="rear",q=back?Q.mul(Y(PI),X(PI/2)):X(PI/2),d=back?-1:1,C=mk([o[0],o[1],o[2]-d*h*.48],q),B=mk([o[0],o[1],o[2]+d*(h*.5+.22)],q),yb=back?PI-.5:cam0[0];
    const pb=-.62,Hb=hold([yb,pb,cam0[2]],1.9,.05),wb=t=>({p:[Hb.p[0],Hb.p[1]+Math.sin(t*2.2)*.012,Hb.p[2]],q:Q.mul(Hb.q,Y(Math.sin(t*1.9)*.2)),k:Hb.k});sounds=[[2.75,"in"]];len=back?4.8:4.2;
    draw=t=>{pose=t<1.2?wb(t):t<2.1?blend(wb(t),B,goSpan(t,1.2,2.1)):blend(B,C,Math.pow(goSpan(t,2.1,2.8),1.3))};
    camF=t=>{const f=goSpan(t,3.05,back?4.4:4.0);return {yaw:yb+(back?(2*PI+.3-yb)*f:0),pitch:pb*(1-f)+cam0[1]*f,dist:cam0[2]-.9*goSpan(t,1.2,2.5)*(1-f),at:[o[0]*.5*(1-f),-.1*(1-f),0]}};
  }else if(G.t==="slotin"){
    const C=mk([o[0],o[1]-h/2-.004,o[2]],[0,0,0,1]),B=mk([o[0],o[1]+h/2+.10,o[2]],[0,0,0,1]),HH=hold(cam0,2.6),w=t=>({p:[HH.p[0],HH.p[1]+Math.sin(t*2.2)*.012,HH.p[2]],q:Q.mul(HH.q,Y(Math.sin(t*1.9)*.24)),k:HH.k});sounds=[[2.65,"in"]];len=4;
    draw=t=>{pose=t<1.1?w(t):t<2?blend(w(t),B,goSpan(t,1.1,2)):blend(B,C,Math.pow(goSpan(t,2,2.7),1.3))};
    camF=t=>{const k=goSpan(t,1.1,2.2)-goSpan(t,2.9,3.9);return {yaw:cam0[0]*(1-.5*goSpan(t,2.8,3.9)),pitch:cam0[1]+.1*k,dist:cam0[2]-1.05*k,at:[o[0]*.45*k,.12+.20*k,0]}};
  }else{ // a quarter at its real size: turned over in the hand, lined up with the slot, pushed in edge first
    const c0=con.coin&&con.coin[0]||[],flat=c0[3]==="h",free=con.free,rr=Math.min(.01213,(c0[4]||.03)*.485),q0=flat?[0,0,0,1]:Q.mul(Y(PI/2),X(PI/2)),yw=flat?.38:.66,pt=flat?.46:.12,
      at=z=>({...mk([o[0],o[1],o[2]+z],q0),k:rr}),A=at(rr+.012),B=at(rr-.0005),C=at(-rr-.013),
      w=t=>({p:[o[0]+(flat?.012:.030),o[1]+(flat?.030:.010)+Math.sin(t*2.3)*.0006,o[2]+.078],q:Q.mul(faceCam(yw,pt,X(PI/2)),Z(goSpan(t,.45,1.35)*PI*2+Math.sin(t*2)*.10)),k:rr});
    sounds=free?[]:[[2.2,"coin"]];len=free?3:4.8;
    draw=t=>{pose=t<1.4?w(t):t<1.95?blend(w(1.4),A,goSpan(t,1.4,1.95)):t<2.2?blend(A,B,goSpan(t,1.95,2.18)):blend(B,C,Math.pow(Math.min(1,Math.max(0,(t-2.2)/.52)),1.25));if(free||t>2.76)pose.hide=true};
    camF=t=>{const k=free?0:goSpan(t,0,1.0),u=free?goSpan(t,.5,2.7):goSpan(t,3.15,4.5),a=[o[0]*k,(o[1]+.002)*k,(o[2]+.014)*k],b=[0,.36,.08];return {yaw:.42+(yw-.42)*k+(.12-yw*k-.42*(1-k))*u,pitch:.10+(pt-.10)*k+(.07-pt*k-.10*(1-k))*u,dist:5.4+(.235-5.4)*k+(1.75-(5.4+(.235-5.4)*k))*u,at:a.map((v,i)=>v+(b[i]-v)*u)}};
  }
  const low=/^(lid|tray|top|nes)$/.test(G.t)?con.parts.reduce((a,p)=>p.lo?Math.min(a,p.lo[1]):a,9):undefined,flo=low===9?undefined:low;
  const fit=()=>{const d=Math.min(devicePixelRatio||1,2);cv.width=Math.round(host.clientWidth*d);cv.height=Math.round(host.clientHeight*d)};fit();
  // It goes in slowly, seen from close by: a stretch of the clock and a step nearer.
  const near=/^(slotin|coin)$/.test(G.t)?0:1,wA=1.95,wB=2.95,sl=G.t==="coin"?1:1.7,wide=(wB-wA)*(sl-1),toT=w=>w<wA?w:w<wA+(wB-wA)*sl?wA+(w-wA)/sl:w-wide,toW=t=>t<wA?t:t<wB?wA+(t-wA)*sl:t+wide;
  const on=TRI_ON[s],L0=toW(len),auto=!!(on&&goSet("tf-pads")&&(TRI_PAD[s]||{}).air&&(await triList()).has("pad-"+TRI_PAD[s].m)),full=L0+(on?auto?.6:2.15:0),spotAt=G.t==="tray"?[o[0],o[1],o[2]+G.out*.8]:G.t==="nes"?[o[0],o[1],o[2]+.5]:o;sounds=sounds.map(([a,b])=>[toW(a),b]);if(on&&!auto)sounds.push([L0+.68,s==="Xbox 360"?"beep360":"press"]);if(s==="Xbox 360")sounds.unshift([.32,"beep360"]);
  // an NES game starts in its box: the flap comes up, the sleeve rises, the cartridge is drawn out of it
  const PRE=pack?2.75:0;if(pack)sounds=[[.35,"lid"],[.95,"slide"],[1.55,"slide"],...sounds.map(([a,b])=>[a+PRE,b])];
  const opening=w=>{const k=goSpan(w,.35,1.95)*.999,g=H.k*.80,m=rotv(H.q,[.05,-.62,0]),dn=Math.pow(goSpan(w,1.95,2.7),1.6),G=Q.mat(Q.mul(H.q,Q.ax("y",-.34+.10*Math.sin(w))),[H.p[0]+m[0],H.p[1]+m[1]-dn*2.6,H.p[2]+m[2]],g),O=nesOpen(pack,null,G,k),G0=Q.mat(Q.mul(H.q,Q.ax("y",-.34+.10*Math.sin(w))),[H.p[0]+m[0],H.p[1]+m[1],H.p[2]+m[2]],g),A=nesOpen(pack,null,G0,k).cart,u=goSpan(w,1.95,2.72),e=wob0(),from={p:[A[12],A[13],A[14]],q:Q.mul(H.q,Q.ax("y",-.34+.10*Math.sin(w))),k:g},P=blend(from,e,u);return {things:O.things.slice(0,2),cart:Q.mat(P.q,P.p,P.k),show:k>.02}};
  const rotv=(q,v)=>{const m=Q.mat(q,[0,0,0],1);return [m[0]*v[0]+m[4]*v[1]+m[8]*v[2],m[1]*v[0]+m[5]*v[1]+m[9]*v[2],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]]},wob0=()=>wob(0);
  // first the controllers; what goes in comes up once they are plugged in
  const PD=goSet("tf-pads")?await goPads(s,con,flo,goPlayers).catch(e=>{console.warn("controllers",e);return null}):null,PL=PD?PD.len:0;let wt=0;sounds=PD?[...PD.sounds,...sounds.map(([a,b])=>[a+PL,b])]:sounds;
  const shot=(L,c)=>{if(PD){const k=goSpan(wt,PL-.75,PL),nn=PD.nodes(wt);if(nn)L[0]={...L[0],nodes:{...L[0].nodes,...nn}};if(wt<PL){const a=c.dist;c=PD.cam(wt,c);if(cv.width/cv.height<1.2)c.dist*=c.dist===a?1:1;for(const q of L.slice(1)){q.M=Tri.mul(Tri.move(0,-1.9*(1-k),0),q.M||Tri.id());if(k<=0)q.hide=true}}L=[...L,...PD.things(wt,c)]}Tri.paint(cv,L,c);
    if(PD&&PD.glow&&wt<PL){const x=cv.getContext("2d");for(const [v,r,col,a] of PD.glow(wt)){const [X,Y,u]=Tri.spot(c,v,cv.width,cv.height),R=u*.055*r,g=x.createRadialGradient(X,Y,0,X,Y,R);g.addColorStop(0,"#ffffff");g.addColorStop(.10,col);g.addColorStop(.32,col+"80");g.addColorStop(1,col+"00");x.save();x.globalAlpha=a;x.fillStyle=g;x.beginPath();x.arc(X,Y,R,0,7);x.fill();x.restore()}}};
  let last=0;const paint=W=>{last=W;wt=W;let w=Math.max(0,W-PL);
    if(w<PRE){draw(0);const c=camF(0),asp=cv.width/cv.height;c.floor=flo;c.real=1;c.dist*=asp<1.2?1.2/asp:1;c.fov=24;const o=opening(w);shot([{parts:con.parts,nodes,glow:0},...o.things,{parts:part.parts,M:o.cart,hide:!o.show}],c);return}
    w-=PRE;const t=Math.min(toT(w),len);draw(t);const M=Q.mat(pose.q,pose.p,pose.k),c=camF(t),asp=cv.width/cv.height,p=on&&!auto?goSpan(w,L0-.15,L0+.55):0,lit=auto?goSpan(wt,1.04,1.18):on?goSpan(w,L0+.80,L0+.92):0;
    if(near){const k=goSpan(t,1.45,2.15)-goSpan(t,G.t==="tray"?3.0:2.9,3.5);c.dist*=1-.34*k;c.at=goMix(c.at,spotAt,.62*k)}
    if(on){const f=on.l.length?on.b?goMix(on.b,on.l[0],.5):on.l[0]:c.at,wide=on.b&&on.l.length?Math.hypot(...on.b.map((v,i)=>v-on.l[0][i])):on.l.length?.3:1.6;c.yaw+=(on.v[0]+Math.round((c.yaw-on.v[0])/(2*PI))*2*PI-c.yaw)*p;c.pitch+=((PD&&PD.wired?Math.max(on.v[1],.40):on.v[1])-c.pitch)*p;c.dist+=(Math.min(4.6,1.75+wide*2.1)-c.dist)*p;c.at=goMix(c.at,f,p*(on.l.length?1:0));if(on.go&&!auto){const k=goSpan(w,L0+.58,L0+.78)-(Math.abs(on.go[2])>.025||Math.hypot(...on.go)>.028||s==="Sega Genesis"?0:goSpan(w,L0+1.08,L0+1.34));nodes.pow=Tri.move(...on.go.map((v,i)=>v*k+(i===1?(on.up||0)*(1-k):0)))}}
    c.floor=flo;c.real=1;c.dist*=asp<1.2?1.2/asp:1;c.fov=24;shot([{parts:con.parts,nodes,glow:lit},{parts:part.parts,M:pose.pre?Tri.mul(pose.pre,M):M,hide:pose.hide}],c);
    if(lit>0){const x=cv.getContext("2d"),W=cv.width,H=cv.height;x.save();
      if(on.s){const [a,b,d,e,z]=on.s,q=[[a,e,z],[b,e,z],[b,d,z],[a,d,z]].map(v=>Tri.spot(c,v,W,H));x.globalAlpha=lit;x.beginPath();q.forEach((v,i)=>i?x.lineTo(v[0],v[1]):x.moveTo(v[0],v[1]));x.closePath();const g=x.createLinearGradient(q[0][0],q[0][1],q[2][0],q[2][1]);g.addColorStop(0,"#fdfdff");g.addColorStop(1,"#dfe6f2");x.shadowColor="#dfe9ff";x.shadowBlur=H*.05;x.fillStyle=g;x.fill()}
      x.shadowBlur=0;x.globalAlpha=1;
      for(const [a,b,d,k] of on.l){const [X,Y,u]=Tri.spot(c,[a,b,d],W,H),R=u*.062*k*(1+.25*(1-lit));const g=x.createRadialGradient(X,Y,0,X,Y,R);g.addColorStop(0,"#ffffff");g.addColorStop(.07,on.c);g.addColorStop(.17,on.c+"e0");g.addColorStop(.36,on.c+"5a");g.addColorStop(1,on.c+"00");x.globalAlpha=lit;x.fillStyle=g;x.beginPath();x.arc(X,Y,R,0,7);x.fill()}
      x.restore()}};
  paint(0);
  return {draw:paint,len:full+PRE+PL,sounds,fit:()=>{fit();paint(last)},three:true,free(){const g=Tri.gl;if(!g)return;if(PD)PD.free();if(pack)nFree(pack.parts);for(const p of part.parts){if(p.keep)continue;g.deleteVertexArray(p.a);g.deleteBuffer(p.b);g.deleteBuffer(p.e);if(p.mat.T[0])g.deleteTexture(p.mat.T[0])}}};
}
// ---- the consoles on the Games page
let triSpin=null;
// each one stands on a wooden shelf, in front of a painted wall that its color shines on
function tintHex(c){c=(c||"").trim();if(/^#[0-9a-f]{6}$/i.test(c))return c;if(/^#[0-9a-f]{3}$/i.test(c))return "#"+[...c.slice(1)].map(x=>x+x).join("");const n=(c.match(/[\d.]+/g)||[120,130,150]).slice(0,3).map(x=>Math.round(+x).toString(16).padStart(2,"0"));return "#"+n.join("")}
function triWall(){
  if(triWall.w&&triWall.w.gen===Tri.gen)return triWall.w;
  const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d",{willReadFrequently:true});x.fillStyle="#1d1d1f";x.fillRect(0,0,256,256);const q=x.createRadialGradient(128,150,4,128,150,128);q.addColorStop(0,"#ffffff");q.addColorStop(.3,"#c9c9cc");q.addColorStop(.65,"#5d5d60");q.addColorStop(1,"rgba(29,29,31,0)");x.fillStyle=q;x.fillRect(0,0,256,256);
  const d=x.getImageData(0,0,256,256);for(let i=0;i<d.data.length;i+=4){const n=(Math.random()-.5)*5;for(let k=0;k<3;k++)d.data[i+k]+=n}x.putImageData(d,0,0);
  const w=3.4,h=2.6,v=[-w,-h,0,0,0,1,0,0,1,1,1,w,-h,0,0,0,1,1,0,1,1,1,w,h,0,0,0,1,1,1,1,1,1,-w,h,0,0,0,1,0,1,1,1,1];
  return triWall.w={node:"wall",mat:triMat({c:[1,1,1,1],s:.18,T:[Tri.texture(c),null,null,null]}),...Tri.mesh(new Float32Array(v),new Uint32Array([0,1,2,0,2,3]))}}
function triStage(m,yaw,ac=[.5,.5,.6]){
  if(!m.box){const lo=[9,9,9],hi=[-9,-9,-9];for(const p of m.parts)if(p.lo)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p.lo[i]);hi[i]=Math.max(hi[i],p.hi[i])}m.box={lo,hi}}
  const {lo,hi}=m.box,c=Math.cos(yaw),s=Math.sin(yaw),hx=(hi[0]-lo[0])/2,hz=(hi[2]-lo[2])/2,w=triWall();g=(ac[0]+ac[1]+ac[2])/3;w.mat.c=[...ac.slice(0,3).map(v=>.10+.52*(v*.74+g*.26)),1];
  return {floor:lo[1],foot:[hx*.94,hz*.94,c,-s],things:[{parts:m.parts,M:new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1].map((v,i)=>i===2?s*1:i===8?-s:v))},{parts:[w],M:Tri.move(0,lo[1]+1.0,-Math.hypot(hx,hz)-.35),back:true}]}}
function triShelf(root){
  const tiles=[...root.querySelectorAll(".systile canvas[data-con]")];if(!tiles.length)return;
  const VIEW={wii:[.62,.16,4.9],xbox360:[.62,.16,5.7],arcade:[.5,.12,5],gb:[.42,.1,5.3],gbc:[.42,.1,5.3],gba:[.34,.2,4.7],gamegear:[.3,.2,4.7],psp:[.34,.18,4.7],vita:[.34,.18,4.7],switch:[.34,.18,4.7],switch2:[.34,.18,4.7],ds:[.4,.42,4.8],n3ds:[.4,.42,4.8]};
  const paint=(cv,add=0,near=0)=>{const m=cv._m;if(!m)return;const v=VIEW[cv.dataset.con]||[.52,.40,4.75],S=triStage(m,v[0]+add,cv._ac);Tri.paint(cv,S.things,{yaw:0,pitch:Math.max(.2,v[1]),dist:v[2]*(1-.05*near),fov:(cv._f||25)*.88,at:[0,.03,0],floor:S.floor,real:1,foot:S.foot},1.32)};
  const size=cv=>{const d=Math.min(devicePixelRatio||1,2),w=Math.round(cv.clientWidth*d),h=Math.round(cv.clientHeight*d);if(!w)return false;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}const a=w/h;cv._f=a>1.45?24:24*1.45/a;return true};
  const ready=async cv=>{if(cv._on)return;cv._on=true;const m=await triSystem(cv.dataset.name);if(!cv.isConnected)return;if(!m){cv.closest(".con3").classList.add("flat");return}cv._m=m;cv._ac=hexRGB(tintHex(getComputedStyle(cv).getPropertyValue('--ac')));if(size(cv)){await triSoon(()=>paint(cv));if(!cv.isConnected)return;paint(cv);cv.closest(".con3").classList.add("ok")}};
  let line=Promise.resolve();const see=new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting){see.unobserve(e.target);line=line.then(()=>triCalm(e.target)).then(ok=>ok?ready(e.target):e.target.isConnected&&see.observe(e.target)).catch(()=>{}).then(()=>new Promise(r=>setTimeout(r,8)))}}),{rootMargin:"300px"});tiles.forEach(c=>see.observe(c));const redo=()=>{if(!tiles[0].isConnected)return removeEventListener("tri-lost",redo);setTimeout(()=>tiles.forEach(c=>{if(c._on){c._on=false;c._m=null;ready(c)}}),1200)};addEventListener("tri-lost",redo);
  const calm=matchMedia("(prefers-reduced-motion:reduce)");
  const go=(cv,on)=>{cv._want=on?1:0;if(on)triSpin=cv;if(cv._run||!cv._m||calm.matches)return;cv._run=true;let last=performance.now(),a=cv._a||0,k=cv._k||0;
    const f=now=>{if(!cv.isConnected){cv._run=false;return}const dt=Math.min(.05,(now-last)/1000);last=now;k+=(cv._want-k)*Math.min(1,dt*6);
      if(cv._want)a+=dt*1.15*k;else{const home=Math.round(a/(2*Math.PI))*2*Math.PI;a+=(home-a)*Math.min(1,dt*4.5);if(Math.abs(home-a)<.002&&k<.01){a=0;k=0;cv._a=0;cv._k=0;paint(cv);cv._run=false;return}}
      cv._a=a;cv._k=k;paint(cv,a,k);requestAnimationFrame(f)};requestAnimationFrame(f)};
  tiles.forEach(cv=>{const t=cv.closest(".systile");t.addEventListener("pointerenter",()=>go(cv,true));t.addEventListener("pointerleave",()=>go(cv,false));t.addEventListener("focus",()=>{if(t.matches(":focus-visible"))go(cv,true)});t.addEventListener("blur",()=>go(cv,false))});
  let tm=0;const again=()=>{if(!tiles[0].isConnected){removeEventListener("resize",again);return}clearTimeout(tm);tm=setTimeout(()=>tiles.forEach(c=>{if(c._m&&size(c))paint(c,c._a||0,c._k||0)}),140)};addEventListener("resize",again);
}
// ---- movies and shows: the tape or disc comes out of its case and goes into its player.
// Both players are made here from scratch, a made-up brand, measured in millimetres.
const VU=1/215;let VS=VU;
const vCan=(w,h,f)=>{const c=document.createElement("canvas");c.width=w;c.height=h;f(c.getContext("2d",{willReadFrequently:true}),w,h);return Tri.texture(c)};
const vMat=(c,o={})=>triMat({c:typeof c==="string"?hexRGB(c):[1,1,1,1],s:.5,...(typeof c==="string"?{}:{T:[c,null,null,null]}),...o});
const V4=[[0,0],[1,0],[1,1],[0,1]];
// flat pieces: each is four corners (mm), a direction, and what part of the picture it shows
function vQuads(mat,list,node="body"){const v=[],ix=[];for(const [q,n,uv=V4] of list){const o=v.length/11;q.forEach((p,i)=>v.push(p[0]*VS,p[1]*VS,p[2]*VS,...n,uv[i][0],uv[i][1],1,1,1));ix.push(o,o+1,o+2,o,o+2,o+3)}return {node,mat,...Tri.mesh(new Float32Array(v),new Uint32Array(ix))}}
function vBox(mat,[x0,x1],[y0,y1],[z0,z1],faces="xXyYzZ",node="body",uv){
  const F={Z:[[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1]],z:[[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],[0,0,-1]],X:[[[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0]],x:[[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0]],Y:[[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[0,1,0]],y:[[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,-1,0]]};
  return vQuads(mat,[...faces].map(f=>[...F[f],uv]),node)}
// the inside of a box, seen from its open front
const vHole=(mat,x,y,z,node)=>vQuads(mat,[[[[x[0],y[0],z[0]],[x[1],y[0],z[0]],[x[1],y[1],z[0]],[x[0],y[1],z[0]]],[0,0,1]],[[[x[0],y[0],z[1]],[x[0],y[0],z[0]],[x[0],y[1],z[0]],[x[0],y[1],z[1]]],[1,0,0]],[[[x[1],y[0],z[0]],[x[1],y[0],z[1]],[x[1],y[1],z[1]],[x[1],y[1],z[0]]],[-1,0,0]],[[[x[0],y[0],z[1]],[x[1],y[0],z[1]],[x[1],y[0],z[0]],[x[0],y[0],z[0]]],[0,1,0]],[[[x[0],y[1],z[0]],[x[1],y[1],z[0]],[x[1],y[1],z[1]],[x[0],y[1],z[1]]],[0,-1,0]]],node);
// a front panel with an opening in it; the picture runs across the whole panel
function vPanel(mat,[X0,X1],[Y0,Y1],z,[hx0,hx1],[hy0,hy1]){const U=x=>(x-X0)/(X1-X0),W=y=>(y-Y0)/(Y1-Y0),r=(a,b,c,d)=>[[[a,c,z],[b,c,z],[b,d,z],[a,d,z]],[0,0,1],[[U(a),W(c)],[U(b),W(c)],[U(b),W(d)],[U(a),W(d)]]];return vQuads(mat,[r(X0,X1,hy1,Y1),r(X0,X1,Y0,hy0),r(X0,hx0,hy0,hy1),r(hx1,X1,hy0,hy1)])}
// a slab with round corners and a small bevel, thickness along z
function vSlab(w,h,d,r,front,side,back,node="body",b=1.2,at=[0,0,0]){
  const o=[],N=7;for(const [cx,cy,a0] of [[w/2-r,h/2-r,0],[-w/2+r,h/2-r,1],[-w/2+r,-h/2+r,2],[w/2-r,-h/2+r,3]])for(let i=0;i<=N;i++){const a=(a0+i/N)*Math.PI/2;o.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r,Math.cos(a),Math.sin(a)])}
  const z=d/2,P=(x,y,zz)=>[(x+at[0])*VS,(y+at[1])*VS,(zz+at[2])*VS],out=[];
  const face=(s,m)=>{if(!m)return;const v=[...P(0,0,s*z),0,0,s,.5,.5,1,1,1],ix=[];o.forEach(([x,y,nx,ny])=>{const X=x-nx*b,Y=y-ny*b;v.push(...P(X,Y,s*z),0,0,s,s*X/w+.5,Y/h+.5,1,1,1)});for(let i=0;i<o.length;i++){const a=i+1,c=(i+1)%o.length+1;s>0?ix.push(0,a,c):ix.push(0,c,a)}out.push({node,mat:m,...Tri.mesh(new Float32Array(v),new Uint32Array(ix))})};face(1,front);face(-1,back);
  const v=[],ix=[],K=[[b,z,.7],[0,z-b,0],[0,-z+b,0],[b,-z,-.7]];o.forEach(([x,y,nx,ny])=>K.forEach(([q,zz,nz])=>v.push(...P(x-nx*q,y-ny*q,zz),nx*(1-Math.abs(nz)*.4),ny*(1-Math.abs(nz)*.4),nz,.5,.5,1,1,1)));for(let i=0;i<o.length;i++)for(let k=0;k<3;k++){const a=i*4+k,c=((i+1)%o.length)*4+k;ix.push(a,a+1,c,c,a+1,c+1)}out.push({node,mat:side,...Tri.mesh(new Float32Array(v),new Uint32Array(ix))});return out}
// a knob: a short cylinder with a rounded rim, pointing at you
function vKnob(cap,rim,[x,y,z],r,d,node="body"){const n=56,b=Math.min(1.6,d*.35),v=[(x)*VS,y*VS,(z+d)*VS,0,0,1,.5,.5,1,1,1],ix=[],w=[],wi=[];for(let i=0;i<=n;i++){const a=i/n*6.28319,c=Math.cos(a),s=Math.sin(a);v.push((x+c*(r-b))*VS,(y+s*(r-b))*VS,(z+d)*VS,0,0,1,c*.5+.5,s*.5+.5,1,1,1);for(const [q,zz,nz] of [[r-b,z+d,.8],[r,z+d-b,.1],[r,z,0]])w.push((x+c*q)*VS,(y+s*q)*VS,zz*VS,c,s,nz,.5,.5,1,1,1)}for(let i=1;i<=n;i++)ix.push(0,i,i+1);for(let i=0;i<n;i++)for(let k=0;k<2;k++){const a=i*3+k;wi.push(a,a+1,a+3,a+3,a+1,a+4)}
  return [{node,mat:cap,...Tri.mesh(new Float32Array(v),new Uint32Array(ix))},{node,mat:rim,...Tri.mesh(new Float32Array(w),new Uint32Array(wi))}]}
const vPony=(x,t,X,Y,h,c,al="left")=>{x.save();x.fillStyle=c;x.textAlign=al;x.textBaseline="middle";x.font=`700 ${h}px Rockwell,"Roboto Slab",Georgia,serif`;x.letterSpacing=h*.05+"px";x.translate(X,Y);x.scale(1.22,1);x.fillText(t,0,0);x.restore()};
const vTxt=(x,t,X,Y,h,c,al="center",w=600)=>{x.save();x.fillStyle=c;x.textAlign=al;x.textBaseline="middle";x.font=`${w} ${h}px "Segoe UI",Arial,sans-serif`;x.letterSpacing=h*.08+"px";x.fillText(t,X,Y);x.restore()};
const vIcon=(x,k,X,Y,s,c)=>{x.save();x.translate(X,Y);x.fillStyle=c;const tri=(a,d)=>{x.beginPath();x.moveTo(a-d*s*.5,-s*.6);x.lineTo(a+d*s*.6,0);x.lineTo(a-d*s*.5,s*.6);x.fill()};if(k==="play")tri(0,1);if(k==="ff"){tri(-s*.45,1);tri(s*.55,1)}if(k==="rw"){tri(s*.45,-1);tri(-s*.55,-1)}if(k==="stop")x.fillRect(-s*.5,-s*.5,s,s);if(k==="pause"){x.fillRect(-s*.5,-s*.55,s*.34,s*1.1);x.fillRect(s*.16,-s*.55,s*.34,s*1.1)}if(k==="eject"){x.beginPath();x.moveTo(-s*.65,s*.1);x.lineTo(0,-s*.65);x.lineTo(s*.65,s*.1);x.fill();x.fillRect(-s*.65,s*.3,s*1.3,s*.24)}if(k==="rec"){x.beginPath();x.arc(0,0,s*.5,0,7);x.fill()}x.restore()};
// seven-segment figures, the way a vacuum display draws them
function vSeg(x,t,X,Y,h,c){const S={0:"abcdef",1:"bc",2:"abged",3:"abgcd",4:"fgbc",5:"afgcd",6:"afgedc",7:"abc",8:"abcdefg",9:"abcdfg",P:"abefg",L:"def",A:"abcefg",Y:"bcdfg",O:"abcdef",N:"ceg",D:"bcdeg",I:"ef",S:"afgcd",C:"adef",E:"adefg",T:"defg",R:"eg","-":"g"},w=h*.52,k=h*.095;x.save();x.shadowColor=c;x.shadowBlur=0;x.strokeStyle=x.fillStyle=c;x.lineWidth=k;x.lineCap="round";x.transform(1,0,-.10,1,X+h*.05,Y);let p=0;for(const ch of t){if(ch===":"){x.beginPath();x.arc(p+k,-h*.18,k*.62,0,7);x.arc(p+k,h*.18,k*.62,0,7);x.fill();p+=w*.55;continue}if(ch===" "){p+=w*.8;continue}const g=k*.75,L={a:[g,-h/2,w-g,-h/2],b:[w,-h/2+g,w,-g],c:[w,g,w,h/2-g],d:[g,h/2,w-g,h/2],e:[0,g,0,h/2-g],f:[0,-h/2+g,0,-g],g:[g,0,w-g,0]};x.beginPath();for(const s of S[ch]||""){const l=L[s];x.moveTo(p+l[0],l[1]);x.lineTo(p+l[2],l[3])}x.stroke();p+=w*1.42}x.restore()}
const vLit=(w,h,f)=>{const T=vCan(w,h,f);return triMat({T:[T,null,null,T],e:[.62,.62,.62],c:[.05,.05,.05,1],s:.2})};
const vGrain=(x,w,h,a,n=900)=>{for(let i=0;i<n;i++){x.fillStyle=`rgba(${i%2?"255,255,255":"0,0,0"},${Math.random()*a})`;x.fillRect(0,Math.random()*h,w,1)}};
let vMade={};
function vVCR(){
  if(vMade.vcr)return vMade.vcr;const W=430,H=98,D=300,k=6,F=D/2,Y=y=>(H/2-y)*k,X=x=>(x+W/2)*k,hx=[-119,99],hy=[4,36];
  const face=vCan(W*k,H*k,(x,w,h)=>{let g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,"#26272b");g.addColorStop(.12,"#191a1d");g.addColorStop(1,"#0d0e10");x.fillStyle=g;x.fillRect(0,0,w,h);
    g=x.createLinearGradient(0,0,0,Y(39));g.addColorStop(0,"#e9eaed");g.addColorStop(.35,"#a9acb3");g.addColorStop(.8,"#cfd1d6");g.addColorStop(1,"#74777e");x.fillStyle=g;x.fillRect(0,0,w,Y(39));x.save();x.beginPath();x.rect(0,0,w,Y(39));x.clip();vGrain(x,w,Y(39),.10,200);x.restore();x.fillStyle="#000";x.fillRect(0,Y(39),w,3);
    vPony(x,"PONY",X(-206),Y(44),44,"#15161a");vTxt(x,"VIDEO CASSETTE RECORDER   SLV-P900",X(206),Y(44),24,"#2b2d33","right",600);
    x.strokeStyle="#000";x.lineWidth=7;x.strokeRect(X(hx[0])-5,Y(hy[1])-5,(hx[1]-hx[0])*k+10,(hy[1]-hy[0])*k+10);x.strokeStyle="rgba(255,255,255,.18)";x.lineWidth=2;x.strokeRect(X(hx[0])-10,Y(hy[1])-10,(hx[1]-hx[0])*k+20,(hy[1]-hy[0])*k+20);
    // display glass
    g=x.createLinearGradient(0,Y(-6),0,Y(-38));g.addColorStop(0,"#050607");g.addColorStop(1,"#101317");x.fillStyle=g;x.beginPath();x.roundRect(X(-119),Y(-6),218*k,32*k,14);x.fill();x.strokeStyle="rgba(255,255,255,.14)";x.lineWidth=2.5;x.stroke();
    vTxt(x,"POWER",X(-178),Y(4),17,"#c9ccd3");vTxt(x,"EJECT",X(-141),Y(4),17,"#c9ccd3");vTxt(x,"VIDEO     L  AUDIO  R",X(-171),Y(-43),15,"#9da1aa");vTxt(x,"Hi-Fi STEREO",X(-171),Y(-9),21,"#d9b35c","center",700);
    vTxt(x,"JOG / SHUTTLE",X(160),Y(-28),17,"#c9ccd3");vTxt(x,"4 HEAD",X(116),Y(28),17,"#d9b35c","left",700);
    [["rw",112],["play",136],["ff",160],["stop",184]].forEach(([i,a])=>vIcon(x,i,X(a),Y(-33.6),13,"#d8dbe1"))});
  const black=vMat("#17181b",{s:.42}),dark=vMat("#070708",{s:.1}),steel=vMat("#b9bcc3",{m:.75,s:.62}),btn=vMat("#2c2e33",{s:.55});
  const top=vCan(1290,900,(x,w,h)=>{x.fillStyle="#1b1c1f";x.fillRect(0,0,w,h);for(let i=0;i<2600;i++){x.fillStyle=`rgba(255,255,255,${Math.random()*.035})`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}x.fillStyle="#060607";for(let i=0;i<22;i++)for(const a of [150,820])x.fillRect(a+i*15,90,7,130);x.strokeStyle="rgba(0,0,0,.6)";x.lineWidth=5;x.strokeRect(60,40,w-120,h-90);vPony(x,"PONY",w/2,h*.62,110,"rgba(0,0,0,.42)","center")});
  const P=[vBox(black,[-W/2,W/2],[-H/2,H/2],[-F,F],"xXyz"),vBox(vMat(top,{s:.4}),[-W/2,W/2],[-H/2,H/2],[-F,F],"Y"),vPanel(vMat(face,{s:.6}),[-W/2,W/2],[-H/2,H/2],F,hx,hy),vHole(dark,hx,hy,[F-215,F])];
  const flap=vCan(1308,192,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,"#303238");g.addColorStop(.5,"#1c1d21");g.addColorStop(1,"#101114");x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle="rgba(255,255,255,.12)";x.fillRect(0,0,w,3);vTxt(x,"Hi-Fi Stereo",w/2,h*.42,48,"#d9b35c","center",600);vTxt(x,"DOUBLE AZIMUTH FOUR HEAD SYSTEM",w/2,h*.74,17,"#8f939c")});
  P.push(vBox(vMat(flap,{s:.6}),[hx[0]+.8,hx[1]-.8],[hy[0]+.8,hy[1]-.4],[F-2.2,F-.8],"Z","flap"),vBox(btn,[hx[0]+.8,hx[1]-.8],[hy[0]+.8,hy[1]-.4],[F-2.2,F-.8],"xXyYz","flap"));
  const jog=vCan(400,400,(x,w)=>{const g=x.createConicGradient(.6,w/2,w/2);["#5c5f66","#d7d9de","#6a6d74","#eceef1","#5c5f66","#c9ccd2","#666970","#5c5f66"].forEach((c,i,a)=>g.addColorStop(i/(a.length-1),c));x.fillStyle=g;x.fillRect(0,0,w,w);x.fillStyle="#1b1c20";x.beginPath();x.arc(w/2,w/2,w*.33,0,7);x.fill();x.fillStyle="#3a3c42";x.beginPath();x.arc(w*.5,w*.70,w*.055,0,7);x.fill()});
  P.push(...vKnob(vMat("#101114",{s:.5}),steel,[160,2,F],27,4),...vKnob(vMat(jog,{s:.55,m:.25}),steel,[160,2,F+4],22,9));
  const push=(x,y,w,h,n,m=btn,d=4)=>P.push(...vSlab(w,h,d,Math.min(w,h)*.3,m,m,null,n,.8,[x,y,F+d/2]));
  push(-178,-1,30,8,"body");push(-141,-1,26,8,"body");[112,136,160,184].forEach(a=>push(a,-40.5,21,6.5,a===136?"pow":"body",a===136?vMat("#4b4e56",{s:.6}):btn));
  [[-190,"#d9b400"],[-171,"#e8e8e8"],[-152,"#c62828"]].forEach(([a,c])=>{P.push(...vKnob(vMat("#0b0b0c"),vMat(c,{s:.6}),[a,-30,F],6.2,2.5),...vKnob(dark,steel,[a,-30,F+2.5],3,1.2))});
  for(const a of [-170,170])for(const b of [-115,115])P.push(vBox(dark,[a-16,a+16],[-H/2-7,-H/2],[b-14,b+14],"xXzZy"));
  const disp=f=>({parts:[vQuads(vLit(1308,192,f),[[[[-119,-37,F+.25],[99,-37,F+.25],[99,-7,F+.25],[-119,-7,F+.25]],[0,0,1]]])]}),C="#7ff3ff";
  return vMade.vcr={player:{parts:P},F,slot:[(hx[0]+hx[1])/2,(hy[0]+hy[1])/2],flap:[hy[1]-.4,F-1.5],led:[-178,11,F+.3],
    off:disp((x,w,h)=>vSeg(x,"12:00",w*.40,h/2,96,"rgba(127,243,255,.95)")),on:disp((x,w,h)=>{vIcon(x,"play",w*.13,h/2,54,C);vSeg(x,"PLAY",w*.20,h/2,96,C);vSeg(x,"0:00:01",w*.53,h/2,90,C);vTxt(x,"SP",w*.965,h*.24,26,"#ff8d5c","right",700)})};
}
function vDVD(bd){
  const key=bd?"bd":"dvd";if(vMade[key])return vMade[key];const W=430,H=82,D=310,k=6,F=D/2,Y=y=>(H/2-y)*k,X=x=>(x+W/2)*k,hx=[-70,70],hy=[9,26];
  const metal=(x,w,h,a,b,c)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,a);g.addColorStop(.12,b);g.addColorStop(.55,c);g.addColorStop(1,b);x.fillStyle=g;x.fillRect(0,0,w,h);vGrain(x,w,h,.055,1500)},M=bd?["#4a4d55","#26282d","#1a1b1f"]:["#f4f3ef","#cfcdc7","#bdbab3"],ink=bd?"#e9ebef":"#26272b",sub=bd?"#a8acb5":"#55565c",gold="#b98a34";
  const face=vCan(W*k,H*k,(x,w,h)=>{metal(x,w,h,...M);x.fillStyle="rgba(255,255,255,.5)";x.fillRect(0,0,w,3);x.fillStyle="rgba(0,0,0,.35)";x.fillRect(0,h-5,w,5);
    vPony(x,"PONY",X(-203),Y(27),50,ink);vTxt(x,bd?"HD DISC PLAYER":"CD / DVD PLAYER",X(203),Y(30),23,ink,"right",600);vTxt(x,bd?"BDP-P9000":"DVP-P9000",X(203),Y(24),17,sub,"right",600);vTxt(x,"PRECISION PONY DRIVE",X(0),Y(31.5),15,gold,"center",700);
    x.fillStyle="#000";x.fillRect(X(hx[0])-6,Y(hy[1])-6,(hx[1]-hx[0])*k+12,(hy[1]-hy[0])*k+12);
    x.fillStyle="#08090b";x.beginPath();x.roundRect(X(-70),Y(1),140*k,24*k,12);x.fill();x.strokeStyle="rgba(0,0,0,.5)";x.lineWidth=3;x.stroke();
    vTxt(x,"POWER",X(-180),Y(-20),16,sub);vTxt(x,"OPEN / CLOSE",X(-122),Y(-20),16,sub);x.fillStyle=gold;x.fillRect(X(-203),Y(-31),406*k,3);vTxt(x,"PLAY",X(168),Y(-22),16,sub);vTxt(x,"PAUSE",X(131),Y(-20),14,sub);vTxt(x,"STOP",X(101),Y(-20),14,sub)});
  const side=vMat(bd?"#1c1d21":"#c9c7c1",{m:.35,s:.55}),shell=vMat("#1a1b1e",{s:.4}),dark=vMat("#060607",{s:.1}),steel=vMat(bd?"#5a5d66":"#e2e0da",{m:.7,s:.66}),goldm=vMat("#c79a45",{m:.85,s:.66}),Fb=F-9;
  const top=vCan(1290,900,(x,w,h)=>{x.fillStyle="#1d1e21";x.fillRect(0,0,w,h);for(let i=0;i<2600;i++){x.fillStyle=`rgba(255,255,255,${Math.random()*.03})`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}vPony(x,"PONY",w/2,h*.5,120,"rgba(255,255,255,.10)","center");x.fillStyle="#070708";for(let i=0;i<30;i++)x.fillRect(330+i*21,70,9,70)});
  const P=[vBox(shell,[-W/2+5,W/2-5],[-H/2,H/2-2],[-F,Fb],"xXyz"),vBox(vMat(top,{s:.42}),[-W/2+5,W/2-5],[-H/2,H/2-2],[-F,Fb],"Y"),vBox(side,[-W/2,W/2],[-H/2,H/2],[Fb,F],"xXyY"),vPanel(vMat(face,{s:.62,m:.22}),[-W/2,W/2],[-H/2,H/2],F,hx,hy),vHole(dark,hx,hy,[F-160,F])];
  const lip=vCan(840,102,(x,w,h)=>{metal(x,w,h,...M);vTxt(x,bd?"HD":"DVD",w/2,h*.52,38,sub,"center",800)});
  const well=vCan(840,900,(x,w,h)=>{x.fillStyle="#1d1e22";x.fillRect(0,0,w,h);const c=[w/2,h*.5];for(const [r,q] of [[378,"#0f1012"],[372,"#26282d"],[246,"#17181b"],[240,"#222429"],[118,"#0b0b0c"]]){x.fillStyle=q;x.beginPath();x.arc(...c,r,0,7);x.fill()}x.fillStyle="#050506";x.fillRect(c[0]-46,c[1]-20,92,h*.5);const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,"rgba(255,255,255,.10)");g.addColorStop(.5,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,w,h)});
  const tm=vMat("#202226",{s:.45});P.push(vBox(vMat(lip,{s:.62,m:.22}),[hx[0]+.7,hx[1]-.7],[hy[0]+.6,hy[1]-.6],[F-2,F+1],"Z","tray"),vBox(side,[hx[0]+.7,hx[1]-.7],[hy[0]+.6,hy[1]-.6],[F-2,F+1],"xXyYz","tray"),vBox(vMat(well,{s:.4}),[-65,65],[11,20],[F-142,F-2],"Y","tray"),vBox(tm,[-65,65],[11,20],[F-142,F-2],"xXyz","tray"));
  P.push(...vKnob(vMat("#8d9098",{m:.6,s:.6}),steel,[-180,-6,F],9.5,4),...vSlab(40,8,3.4,3.6,steel,steel,null,"body",.8,[-122,-8,F+1.7]),...vKnob(goldm,steel,[168,-6,F],15.5,2.5),...vKnob(steel,steel,[168,-6,F+2.5],12.5,5,"pow"),...vKnob(steel,steel,[131,-6,F],7.5,4),...vKnob(steel,steel,[101,-6,F],7.5,4));
  P.push(vQuads(vMat(vCan(128,128,(x)=>vIcon(x,"play",66,64,46,bd?"#fff":"#2b2c31")),{a:1,cut:.4,s:.3}),[[[[162,-12,F+7.7],[174,-12,F+7.7],[174,0,F+7.7],[162,0,F+7.7]],[0,0,1]]],"pow"));
  for(const a of [-165,165])for(const b of [-115,115])P.push(...vFoot(a,-H/2,b,goldm,dark));
  const disp=f=>({parts:[vQuads(vLit(840,144,f),[[[[-69,-22,F+.25],[69,-22,F+.25],[69,0,F+.25],[-69,0,F+.25]],[0,0,1]]])]}),C=bd?"#8fc7ff":"#ffb765";
  return vMade[key]={player:{parts:P},F,led:[-180,8.5,F+.4],seat:[0,20.9,F-72],out:138,off:disp((x,w,h)=>vSeg(x,"--- ---",w*.18,h/2,66,"rgba(255,190,110,.35)")),on:disp((x,w,h)=>{vIcon(x,"play",w*.09,h/2,42,C);vSeg(x,"01",w*.17,h/2,78,C);vSeg(x,"0:00:01",w*.40,h/2,78,C)}),read:disp((x,w,h)=>vSeg(x,"LOAD",w*.30,h/2,72,C))};
}
const vFoot=(x,y,z,a,b)=>{const n=30,v=[],ix=[];for(let i=0;i<=n;i++){const t=i/n*6.28319,c=Math.cos(t),s=Math.sin(t);v.push((x+c*17)*VS,y*VS,(z+s*17)*VS,c,0,s,.5,.5,1,1,1,(x+c*15)*VS,(y-9)*VS,(z+s*15)*VS,c,0,s,.5,.5,1,1,1)}for(let i=0;i<n;i++){const q=i*2;ix.push(q,q+2,q+1,q+1,q+2,q+3)}return [{node:"body",mat:a,...Tri.mesh(new Float32Array(v),new Uint32Array(ix))}]};
// a cover fitted into a frame without stretching it
const vFit=(x,i,X,Y,W,H)=>{if(!i)return;const s=Math.max(W/i.width,H/i.height),w=i.width*s,h=i.height*s;x.save();x.beginPath();x.rect(X,Y,W,H);x.clip();x.drawImage(i,X+(W-w)/2,Y+(H-h)/2,w,h);x.restore()};
function vTape(item,art){ // 188 x 104 x 25 mm, the label side at the front, the tape's own door on top
  const k=7,front=vCan(188*k,104*k,(x,w,h)=>{x.fillStyle="#1a1b1d";x.fillRect(0,0,w,h);for(let i=0;i<7000;i++){x.fillStyle=`rgba(255,255,255,${Math.random()*.03})`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}
    x.fillStyle="#232427";x.fillRect(0,0,w,h*.17);x.fillStyle="#000";x.fillRect(0,h*.17,w,4);x.fillStyle="rgba(255,255,255,.10)";x.fillRect(0,h*.17+4,w,2);x.fillStyle="#0c0c0e";for(let i=0;i<9;i++)x.fillRect(w*.06,h*(.89+i*.011),w*.88,2);
    for(const [cx,full] of [[.155,1],[.845,.55]]){const X=w*cx,Y=h*.52,rw=w*.115,rh=h*.235;x.save();x.beginPath();x.roundRect(X-rw,Y-rh,rw*2,rh*2,22);x.fillStyle="#060606";x.fill();x.clip();const R=h*.40*(.55+.45*full);const g=x.createRadialGradient(X,Y,10,X,Y,R);g.addColorStop(0,"#1c1410");g.addColorStop(.5,"#2c2019");g.addColorStop(1,"#17100c");x.fillStyle=g;x.beginPath();x.arc(X,Y,R,0,7);x.fill();x.strokeStyle="rgba(255,220,190,.05)";for(let r=60;r<R;r+=7){x.beginPath();x.arc(X,Y,r,0,7);x.stroke()}
      x.fillStyle="#e9e7e2";x.beginPath();x.arc(X,Y,h*.125,0,7);x.fill();x.fillStyle="#1a1a1c";x.beginPath();x.arc(X,Y,h*.075,0,7);x.fill();x.fillStyle="#e9e7e2";for(let i=0;i<6;i++){x.save();x.translate(X,Y);x.rotate(i*Math.PI/3);x.fillRect(-5,-h*.082,10,h*.032);x.restore()}const s=x.createLinearGradient(X-rw,Y-rh,X+rw,Y+rh);s.addColorStop(0,"rgba(255,255,255,.22)");s.addColorStop(.4,"rgba(255,255,255,.02)");s.addColorStop(1,"rgba(255,255,255,.08)");x.fillStyle=s;x.fillRect(X-rw,Y-rh,rw*2,rh*2);x.restore();x.strokeStyle="#000";x.lineWidth=5;x.beginPath();x.roundRect(X-rw,Y-rh,rw*2,rh*2,22);x.stroke()}
    const lx=w*.285,ly=h*.235,lw=w*.43,lh=h*.60;x.fillStyle="#f6f3ea";x.beginPath();x.roundRect(lx,ly,lw,lh,10);x.fill();x.save();x.beginPath();x.roundRect(lx,ly,lw,lh,10);x.clip();vFit(x,art,lx,ly,lw,lh*.66);x.restore();x.fillStyle="#f6f3ea";x.fillRect(lx,ly+lh*.66,lw,lh*.34);
    x.fillStyle="#17181b";x.textAlign="center";x.textBaseline="middle";let fs=46;x.font=`800 ${fs}px "Segoe UI",Arial,sans-serif`;const tw=x.measureText(item.title).width;if(tw>lw*.9)fs=Math.max(22,fs*lw*.9/tw);x.font=`800 ${fs}px "Segoe UI",Arial,sans-serif`;x.fillText(item.title,w/2,ly+lh*.79,lw*.93);vTxt(x,(item.year?item.year+"   ·   ":"")+"SP   ·   Hi-Fi STEREO",w/2,ly+lh*.92,19,"#5b5c62")});
  const back=vCan(940,520,(x,w,h)=>{x.fillStyle="#1a1b1d";x.fillRect(0,0,w,h);x.fillStyle="#222326";x.fillRect(0,0,w,h*.2);for(const c of [.27,.73]){x.fillStyle="#050505";x.beginPath();x.arc(w*c,h*.5,56,0,7);x.fill();x.fillStyle="#d9d7d1";x.beginPath();x.arc(w*c,h*.5,50,0,7);x.fill();x.fillStyle="#141416";x.beginPath();x.arc(w*c,h*.5,34,0,7);x.fill()}});
  const edge=vCan(1200,130,(x,w,h)=>{x.fillStyle="#19191b";x.fillRect(0,0,w,h);x.fillStyle="#f6f3ea";x.fillRect(w*.12,h*.14,w*.76,h*.72);let fs=52;x.font=`800 ${fs}px "Segoe UI",Arial,sans-serif`;const tw=x.measureText(item.title).width;if(tw>w*.7)fs*=w*.7/tw;x.fillStyle="#17181b";x.textAlign="center";x.textBaseline="middle";x.font=`800 ${fs}px "Segoe UI",Arial,sans-serif`;x.fillText(item.title,w/2,h*.52)});
  const shell=vMat("#1b1c1e",{s:.42});
  return [...vSlab(188,104,25,3,vMat(front,{s:.44}),shell,vMat(back,{s:.4}),"m",1),vQuads(vMat(edge,{s:.4}),[[[[-90,-52.15,-10.5],[90,-52.15,-10.5],[90,-52.15,10.5],[-90,-52.15,10.5]],[0,-1,0]]],"m")];
}
// The cases. Each gives its body, its lid (or none, for a cardboard sleeve) and where the tape or disc lies.
function vCase(item,kind,art){
  const cover=(w,h,pad,bg,extra)=>vCan(Math.round(w*7),Math.round(h*7),(x,W,H)=>{x.fillStyle=bg;x.fillRect(0,0,W,H);const p=pad.map(v=>v*7);if(art)vFit(x,art,p[3],p[0],W-p[1]-p[3],H-p[0]-p[2]);else{x.fillStyle="#2a2d36";x.fillRect(p[3],p[0],W-p[1]-p[3],H-p[0]-p[2]);x.fillStyle="#fff";x.textAlign="center";x.textBaseline="middle";x.font=`800 ${W*.09}px "Segoe UI",sans-serif`;x.fillText(item.title,W/2,H/2,W*.84)}if(extra)extra(x,W,H);const g=x.createLinearGradient(0,0,W,H*.6);g.addColorStop(0,"rgba(255,255,255,.16)");g.addColorStop(.35,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,W,H)});
  if(kind==="sleeve"){const w=126,h=192,t=28,f=cover(w,h,[0,0,0,0],"#17181c"),ink=vCan(256,64,(x,W,H)=>{x.filter="blur(10px) brightness(.7)";vFit(x,art,-40,-40,W+80,H+80);x.filter="none"}),card=vMat("#d5d0c3",{s:.15}),in1=vMat("#4b473e",{s:.1}),X=w/2,Yh=h/2,Z=t/2;
    const B=[vBox(vMat(f,{s:.5}),[-X,X],[-Yh,Yh],[-Z,Z],"Z"),vBox(vMat(ink,{s:.45}),[-X,X],[-Yh,Yh],[-Z,Z],"xYy"),vBox(vMat(cover(w,h,[0,0,0,0],"#17181c"),{s:.45}),[-X,X],[-Yh,Yh],[-Z,Z],"z")];
    const i=.7;B.push(vQuads(in1,[[[[X,-Yh+i,Z-i],[-X+i,-Yh+i,Z-i],[-X+i,Yh-i,Z-i],[X,Yh-i,Z-i]],[0,0,-1]],[[[-X+i,-Yh+i,-Z+i],[X,-Yh+i,-Z+i],[X,Yh-i,-Z+i],[-X+i,Yh-i,-Z+i]],[0,0,1]],[[[-X+i,-Yh+i,Z-i],[-X+i,-Yh+i,-Z+i],[-X+i,Yh-i,-Z+i],[-X+i,Yh-i,Z-i]],[1,0,0]],[[[-X,-Yh+i,Z],[X,-Yh+i,Z],[X,-Yh+i,-Z],[-X,-Yh+i,-Z]],[0,1,0]],[[[-X,Yh-i,-Z],[X,Yh-i,-Z],[X,Yh-i,Z],[-X,Yh-i,Z]],[0,-1,0]]]),vQuads(card,[[[[X,-Yh,Z-i],[X+.01,-Yh,Z],[X+.01,Yh,Z],[X,Yh,Z-i]],[1,0,0]]]));
    return {base:B,lid:null,w,h,t,rest:[X-54,0,0],side:true}}
  const S={clam:{w:152,h:228,t:34,r:9,c:"#f2efe7",in:"#e4e0d5",pad:[9,4,9,12]},dvd:{w:135,h:190,t:15,r:2.5,c:"#141518",in:"#1d1f23",pad:[3,2,3,2]},bd:{w:135,h:171,t:13,r:5,c:"#1b6fc4",in:"#2b7fd4",pad:[13,3,3,3]}}[kind],{w,h,t,r}=S,lt=kind==="clam"?11:4.5,bt=t-lt,body=vMat(S.c,{s:kind==="clam"?.5:.62});
  const f=cover(w,h,S.pad,S.c,kind==="bd"?(x,W)=>{x.fillStyle="#fff";x.font="italic 700 52px 'Segoe UI',sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("HD Disc",W/2,46)}:null);
  const tray=vCan(Math.round(w*6),Math.round(h*6),(x,W,H)=>{x.fillStyle=S.in;x.fillRect(0,0,W,H);const e=(a,b,c,d,q,s)=>{x.fillStyle=s;x.beginPath();x.roundRect(a,b,c,d,q);x.fill()};if(kind==="clam"){e(W/2-54*6,H/2-96*6,108*6,192*6,14,"#cfcabd");e(W/2-52*6,H/2-94*6,104*6,188*6,10,"#b7b2a4");for(const s of [-1,1]){x.fillStyle="#efece3";x.beginPath();x.arc(W/2,H/2+s*47*6,60,0,7);x.fill();x.strokeStyle="#a5a092";x.lineWidth=5;x.stroke()}}
    else{const cx=W*.535,cy=H*.5;const d="rgba(0,0,0,.35)",l="rgba(255,255,255,.12)";x.fillStyle=d;x.beginPath();x.arc(cx,cy,62*6,0,7);x.fill();x.strokeStyle=l;x.lineWidth=4;x.stroke();x.fillStyle=S.in;x.beginPath();x.arc(cx,cy,58*6,0,7);x.fill();x.fillStyle=d;x.beginPath();x.arc(cx,cy,19*6,0,7);x.fill();x.fillStyle=S.in;for(let i=0;i<8;i++){x.save();x.translate(cx,cy);x.rotate(i*Math.PI/4);x.fillRect(-8,-10*6,16,40);x.restore()}}});
  const inside=vCan(400,600,(x,W,H)=>{x.fillStyle=S.in;x.fillRect(0,0,W,H);x.strokeStyle="rgba(0,0,0,.22)";x.lineWidth=5;x.strokeRect(18,18,W-36,H-36);if(kind!=="clam")for(const y of [.22,.72]){x.fillStyle="rgba(0,0,0,.3)";x.fillRect(W*.04,H*y,W*.16,H*.07)}});
  const M=vMat(tray,{s:.4}),clam=kind==="clam",B=clam?vSlab(w,h,5,r,M,body,body,"b",.8,[0,0,-t/2+2.5]):vSlab(w,h,bt,r,M,body,body,"b",.8,[0,0,-lt/2]);
  if(clam){const z=[-t/2+4.5,t/2-lt],a=w/2-2.6,b=h/2-2.6;for(const [p,q] of [[[-a,a],[b-3,b]],[[-a,a],[-b,-b+3]],[[a-3,a],[-b,b]],[[-a,-a+3],[-b,b]]])B.push(vBox(body,p,q,z,"xXyYZ","b"))}
  return {base:B,lid:vSlab(w,h,lt,r,vMat(f,{s:kind==="clam"?.55:.68}),body,vMat(inside,{s:.4}),"l",.8,[0,0,bt/2]),hinge:[-w/2,t/2-lt],w,h,t,rest:kind==="clam"?[0,0,-t/2+17.6]:[w*.035,0,bt/2-lt/2+1.2]};
}
// ---- the real things: a modelled cassette and cases, and the players when their models are here
let vKitP=null;const vKit=()=>vKitP||(vKitP=(async()=>{const L=await triList(),K={};await Promise.all(["tape","clam","dvd","bd","vcr","dvdp","dvdtrim"].map(async n=>{if(L.has(n))K[n]=await Tri.load(n)}));if(!Tri.gl||[...L].some(n=>n in {tape:1,clam:1,dvd:1,bd:1,dvdtrim:1}&&!K[n]))vKitP=null;return K})().catch(()=>{vKitP=null;return {}}));
const vKeep=(m,f)=>m.parts.filter(f).map(p=>({...p,keep:true})),vText=(x,t,cx,cy,w,fs,c)=>{x.fillStyle=c;x.textAlign="center";x.textBaseline="middle";x.font=`800 ${fs}px "Segoe UI",Arial,sans-serif`;const k=x.measureText(t).width;if(k>w){fs=Math.max(fs*.45,fs*w/k);x.font=`800 ${fs}px "Segoe UI",Arial,sans-serif`}x.fillText(t,cx,cy,w)};
// The title's own logo on the tape and the disc; a title without one keeps the typed label.
const logoPic=async t=>{const l=logoOf(t);if(!l)return null;const i=await picOf(l.src);return i&&{i,rest:l.rest}};
const vIn=(x,i,X,Y,W,H)=>{const s=Math.min(W/i.width,H/i.height),w=i.width*s,h=i.height*s;x.drawImage(i,X+(W-w)/2,Y+(H-h)/2,w,h)};
const vSpeck=(x,w,h,n)=>{for(let i=0;i<n;i++){x.fillStyle=`rgba(255,255,255,${Math.random()*.035})`;x.fillRect(Math.random()*w,Math.random()*h,3,3)}};
const labFace=(item,lg)=>vCan(888,720,(x,w,h)=>{x.fillStyle="#131418";x.fillRect(0,0,w,h);x.strokeStyle="rgba(255,255,255,.28)";x.lineWidth=3;x.strokeRect(20,20,w-40,h-40);const r=lg.rest;vIn(x,lg.i,70,60,w-140,h*(r?.46:.60));if(r)vText(x,r,w/2,h*.665,w*.84,62,"#fff");x.fillStyle="#c8202c";x.fillRect(20,h*.775,w-40,8);vTxt(x,"VHS",116,h*.875,58,"#fff");vTxt(x,[item.year,"Hi-Fi STEREO","SP"].filter(Boolean).join("   \u00b7   "),w*.60,h*.875,31,"#c9ccd6");vSpeck(x,w,h,700)});
const labEdge=(item,lg)=>vCan(1460,186,(x,w,h)=>{x.fillStyle="#131418";x.fillRect(0,0,w,h);x.fillStyle="#c8202c";x.fillRect(0,0,20,h);x.fillRect(w-20,0,20,h);if(lg.rest){vIn(x,lg.i,60,18,460,h-36);vText(x,lg.rest,940,h*.53,740,70,"#fff")}else vIn(x,lg.i,150,14,1010,h-28);vTxt(x,"VHS",w-104,h*.53,50,"#fff");vSpeck(x,w,h,300)});
const discArt=(x,S,art,lg)=>{x.fillStyle="#d5d8df";x.fillRect(0,0,S,S);if(art){const s=Math.max(S/art.width,S/art.height),w=art.width*s,h=art.height*s;x.drawImage(art,(S-w)/2,lg?Math.max(S-h,-h*.04):(S-h)/2,w,h)}
  if(lg){const g=x.createLinearGradient(0,S*.52,0,S);g.addColorStop(0,"rgba(8,9,13,0)");g.addColorStop(.38,"rgba(8,9,13,.86)");g.addColorStop(1,"rgba(8,9,13,.96)");x.fillStyle=g;x.fillRect(0,S*.52,S,S*.48);vIn(x,lg.i,S*.27,S*.715,S*.46,S*(lg.rest?.125:.17));if(lg.rest)vText(x,lg.rest,S/2,S*.885,S*.40,S*.034,"#fff")}};
function vTape2(K,item,art,lg){
  const lab=lg?labFace(item,lg):vCan(888,720,(x,w,h)=>{x.fillStyle="#f4f0e4";x.fillRect(0,0,w,h);vFit(x,art,18,18,w-36,h*.60);x.fillStyle="#c8202c";x.fillRect(0,h*.645,w,10);vText(x,item.title,w/2,h*.76,w*.92,70,"#17181b");vTxt(x,(item.year?item.year+"   \u00b7   ":"")+"SP   \u00b7   Hi-Fi STEREO",w/2,h*.90,32,"#5b5c62");for(let i=0;i<900;i++){x.fillStyle=`rgba(90,70,40,${Math.random()*.05})`;x.fillRect(Math.random()*w,Math.random()*h,3,3)}});
  const edge=lg?labEdge(item,lg):vCan(1460,186,(x,w,h)=>{x.fillStyle="#f4f0e4";x.fillRect(0,0,w,h);x.fillStyle="#c8202c";x.fillRect(0,0,26,h);x.fillRect(w-26,0,26,h);vText(x,item.title,w/2,h*.52,w*.88,86,"#17181b")});
  const glass=vCan(256,300,(x,w,h)=>{const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,"rgba(255,255,255,.30)");g.addColorStop(.32,"rgba(255,255,255,.05)");g.addColorStop(.6,"rgba(255,255,255,0)");g.addColorStop(1,"rgba(255,255,255,.12)");x.fillStyle=g;x.fillRect(0,0,w,h)});
  const q=(a,b,c,d,z)=>[[a,c,z],[b,c,z],[b,d,z],[a,d,z]];
  return [...vKeep(K.tape,()=>true),vQuads(vMat(lab,{s:.38}),[[q(-36.6,36.6,-36.8,22.4,12.14),[0,0,1]]],"m"),vQuads(vMat(edge,{s:.38}),[[[[-72.6,-51.14,-9.2],[72.6,-51.14,-9.2],[72.6,-51.14,9.2],[-72.6,-51.14,9.2]],[0,-1,0]]],"m"),vQuads(vMat(glass,{a:3,s:.9}),[[q(-78.9,-39.9,-28.9,16.1,11.9),[0,0,1]],[q(39.9,78.9,-28.9,16.1,11.9),[0,0,1]]],"m")]}
function vCase2(K,item,kind,art){
  const m=K[kind],S={clam:{w:152,h:228,t:34,lt:11,iw:143,ih:219,dx:0,sink:.62,bg:"#efe9da",rest:[0,0,-.9]},dvd:{w:135,h:190,t:15,lt:4.8,iw:125,ih:186.6,dx:1.4,sink:.16,bg:"#101114",rest:[2.6,0,-4.5]},bd:{w:135,h:171,t:13,lt:4.4,iw:125,ih:167.6,dx:1.4,sink:.16,bg:"#1b6fc4",rest:[2.6,0,-3.5]}}[kind],{w,h,t,lt,iw,ih,dx}=S,zf=t/2-S.sink,zk=-t/2+S.sink;
  const front=vCan(Math.round(iw*7),Math.round(ih*7),(x,W,H)=>{x.fillStyle=S.bg;x.fillRect(0,0,W,H);const top=kind==="bd"?86:0;if(art)vFit(x,art,0,top,W,H-top);else vText(x,item.title,W/2,H/2,W*.86,80,"#fff");if(kind==="bd"){x.fillStyle="#1b6fc4";x.fillRect(0,0,W,86);x.fillStyle="#fff";x.font="italic 700 50px 'Segoe UI',sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("HD Disc",W/2,44)}const g=x.createLinearGradient(0,0,W,H*.7);g.addColorStop(0,"rgba(255,255,255,.18)");g.addColorStop(.3,"rgba(255,255,255,.02)");g.addColorStop(.5,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,W,H)});
  const blur=(x,W,H,b)=>{x.filter=`blur(${b}px) brightness(.55) saturate(1.2)`;vFit(x,art,-W*.2,-H*.2,W*1.4,H*1.4);x.filter="none"};
  const back=vCan(700,Math.round(700*ih/iw),(x,W,H)=>{x.fillStyle="#17181c";x.fillRect(0,0,W,H);if(art)blur(x,W,H,26);vText(x,item.title,W/2,H*.12,W*.84,56,"#fff");if(art){x.save();x.shadowColor="rgba(0,0,0,.6)";x.shadowBlur=24;x.fillStyle="#000";x.fillRect(W*.12,H*.22,W*.76,H*.34);x.restore();vFit(x,art,W*.12,H*.22,W*.76,H*.34)}x.fillStyle="rgba(255,255,255,.55)";for(let i=0;i<6;i++)x.fillRect(W*.12,H*(.62+i*.032),W*(i===5?.42:.76),5);x.fillStyle="#fff";x.fillRect(W*.66,H*.86,W*.22,H*.09);x.fillStyle="#111";for(let i=0,p=W*.675;p<W*.865;i++){const k=2+(i*7%5);x.fillRect(p,H*.868,k,H*.062);p+=k+3+(i*3%4)}vText(x,String(item.year||""),W*.25,H*.905,W*.3,44,"#fff")});
  const sp=vCan(1300,Math.round(1300*(t-2.4)/(h-8)),(x,W,H)=>{x.fillStyle="#17181c";x.fillRect(0,0,W,H);if(art)blur(x,W,H,18);vText(x,item.title,W*.46,H*.54,W*.78,H*.56,"#fff");vText(x,kind==="clam"?"VHS":kind==="bd"?"HD":"DVD",W*.93,H*.54,W*.1,H*.42,"#fff")});
  const X0=-iw/2+dx,X1=iw/2+dx,Y=ih/2,s=kind==="clam"?.46:.66,sx=-w/2-.05,a=t/2-1.2,b=h/2-(kind==="clam"?9:4);
  return {base:[...vKeep(m,p=>p.node==="b"),vQuads(vMat(back,{s}),[[[[X1,-Y,zk],[X0,-Y,zk],[X0,Y,zk],[X1,Y,zk]],[0,0,-1]]],"b"),vQuads(vMat(sp,{s}),[[[[sx,b,-a],[sx,-b,-a],[sx,-b,a],[sx,b,a]],[-1,0,0]]],"b")],
    lid:[...vKeep(m,p=>p.node==="l"),vQuads(vMat(front,{s}),[[[[X0,-Y,zf],[X1,-Y,zf],[X1,Y,zf],[X0,Y,zf]],[0,0,1]]],"l")],hinge:[-w/2,t/2-lt],w,h,t,rest:S.rest}}
// the players themselves; every number in millimetres
const vSize=k=>{const m=Tri.id();m[0]=m[5]=m[10]=k;return m};
function vPlay2(K,vhs){
  if(vhs&&K.vcr){const u=302;return {jvc:true,u,player:{parts:K.vcr.parts,M:vSize(u*VU)},F:185.6,led:[-210.5,24.4,193],slot:[-71,19.3],off:{parts:[]},on:{parts:[]}}}
  if(!vhs&&K.dvdp&&K.dvdtrim){const u=259,C="#7fc4ff",F=141.9,disp=f=>({parts:[vQuads(vLit(1480,100,f),[[[[-73,1.4,142.6],[73,1.4,142.6],[73,10.6,142.6],[-73,10.6,142.6]],[0,0,1]]])]});
    return {sleek:true,u,player:{parts:K.dvdp.parts.filter(p=>p.node!=="lit"),M:vSize(u*VU)},extra:{parts:K.dvdtrim.parts},F,led:[-184,-7.6,146],seat:[-.85,-8.4,69.8],out:137,off:disp((x,w,h)=>vSeg(x,"--- ---",w*.36,h/2,72,"rgba(120,190,255,.30)")),read:disp((x,w,h)=>vSeg(x,"LOAD",w*.42,h/2,78,C)),on:disp((x,w,h)=>{vIcon(x,"play",w*.20,h/2,38,C);vSeg(x,"01",w*.27,h/2,80,C);vSeg(x,"0:00:01",w*.50,h/2,80,C)})}}
  return null}
// ---- tapes and discs on the shelf: solid cases that turn to you and open when pointed at
const vidCards=(()=>{
  let see=null,queue=Promise.resolve();const HY=1.14,WX=1.5;
  const disc=(art,bd,lg)=>{const c=document.createElement("canvas");c.width=c.height=768;const x=c.getContext("2d");discArt(x,768,art,lg);x.fillStyle="#e4e7ed";x.beginPath();x.arc(384,384,142,0,7);x.fill();return triDisc(Tri.texture(c),bd?"bd":"dvd")};
  const make=async(it,full)=>{const KT=await vKit(),f=mvFormat(it),vhs=f==="vhs",kd=vhs?(tapeSleeve(it)?"sleeve":"clam"):f;if(!KT.tape||(kd!=="sleeve"&&!KT[kd]))return null;const art=await picOf("/cover/"+it.id);if(!art)return null;const K=KT[kd]?vCase2(KT,it,kd,art):vCase(it,kd,art),lg=full?await logoPic(it.title):null;return {gen:Tri.gen,K,vhs,bd:f==="bd",media:full?(vhs?vTape2(KT,it,art,lg):disc(art,f==="bd",lg)):null}};
  const free=C=>{if(!C)return;const l=[...C.K.base,...(C.K.lid||[]),...(C.media||[])].filter(p=>!p.keep);nFree(l)};
  const size=c=>{const d=Math.min(devicePixelRatio||1,2),w=Math.round(c.clientWidth*d),h=Math.round(c.clientHeight*d);if(!w||!h)return false;if(c.width!==w||c.height!==h){c.width=w;c.height=h}return true};
  const paint=(c,C,k,t)=>{const K=C.K,U=VU,e=k*k*(3-2*k),fov=16,dist=K.h*U/2*HY*1.035/Math.tan(fov*Math.PI/360)+K.t*U/2+(K.side?.5:1.75)*e,open=K.side?0:-2.35*e,L=K.lid?Tri.all(Tri.move(K.hinge[0]*U,0,K.hinge[1]*U),Tri.turn("y",open),Tri.move(-K.hinge[0]*U,0,-K.hinge[1]*U)):null,S=[{parts:K.base}];if(L)S.push({parts:K.lid,M:L});
    if(C.gen&&C.gen!==Tri.gen){c._C=null;return}if(C.media&&k>.01){const r=K.rest,up=K.side?95*e:0;if(C.vhs)S.push({parts:C.media,M:Tri.all(Tri.move((r[0]+(K.side?up:0))*U,r[1]*U,(r[2]+(K.side?0:26*e))*U),Tri.turn("z",-Math.PI/2))});else{const m=Tri.id();m[0]=m[5]=m[10]=60*U;S.push({parts:C.media,M:Tri.all(Tri.move(r[0]*U,r[1]*U,(r[2]+22*e)*U),Tri.turn("x",Math.PI/2),m)})}}
    Tri.paint(c,S,{yaw:-.34*(1-e)+(K.side?.30:.10)*e+.05*Math.sin((t||0)*1.4)*e,pitch:.07+.05*e,dist,fov,at:[(K.side?.12:-.30)*e,0,0]},undefined,1.5)};
  const rest=async c=>{if(c._busy||c._C||!c.isConnected)return;c._busy=true;try{const it=findItem(c.dataset.vid),C=it&&await make(it);if(C){if(c.isConnected&&!c._C&&C.gen===Tri.gen&&size(c)){paint(c,C,0,0);c.parentNode.classList.add("v3ok")}free(C)}}catch(e){console.warn("case",e)}finally{c._busy=false}};
  const run=c=>{if(c._run)return;c._run=true;let last=performance.now();const f=now=>{if(!c.isConnected||!c._C){c._run=false;free(c._C);c._C=null;return}const dt=Math.min(.05,(now-last)/1000);last=now;c._t=(c._t||0)+dt;c._k=Math.max(0,Math.min(1,(c._k||0)+(c._want?1.6:-2.2)*dt));if(size(c))paint(c,c._C,c._k,c._t);if(c._want||c._k>0)requestAnimationFrame(f);else{c._run=false;free(c._C);c._C=null;c._t=0}};requestAnimationFrame(f)};
  const enter=async c=>{c._want=1;if(matchMedia("(prefers-reduced-motion:reduce)").matches||!c.parentNode.classList.contains("v3ok"))return;if(!c._C&&!c._load){c._load=true;try{const it=findItem(c.dataset.vid),C=it&&await make(it,true);if(C&&c._want&&c.isConnected)c._C=C;else free(C)}catch(e){console.warn("case",e)}c._load=false}if(c._C)run(c)};
  const add=c=>{if(c._on||!Tri.start())return;c._on=1;const t=c.closest(".card,.detail-poster")||c.parentNode;t.addEventListener("pointerenter",()=>enter(c));t.addEventListener("pointerleave",()=>{c._want=0});
    see=see||new IntersectionObserver(l=>l.forEach(e=>{const q=e.target;if(e.isIntersecting){q._in=1;queue=queue.then(()=>triCalm(q)).then(()=>q._in?rest(q):0)}else{q._in=0;if(!q._C&&q.width>1){q.width=q.height=1;q.parentNode&&q.parentNode.classList.remove("v3ok")}}}),{rootMargin:"350px"});see.observe(c)};
  shelfRedo("canvas[data-vid]","v3ok",()=>see,c=>{c._C=null});const scan=r=>{if(r.nodeType!==1)return;if(r.matches("canvas[data-vid]"))add(r);r.querySelectorAll("canvas[data-vid]").forEach(add)};
  new MutationObserver(l=>{for(const m of l)m.addedNodes.forEach(scan)}).observe(document.documentElement,{childList:true,subtree:true});
  return true})();
async function goVideo3D(host,item){
  if(!Tri.start())return null;
  Tri.table();await Tri.wood;const f=mvFormat(item),vhs=f==="vhs",art=await picOf("/cover/"+item.id),cv=document.createElement("canvas");cv.className="go-3d";host.appendChild(cv);
  const KT=await vKit(),V=vPlay2(KT,vhs)||(vhs?vVCR():vDVD(f==="bd")),kd=vhs?(tapeSleeve(item)?"sleeve":"clam"):f,K=KT[kd]?vCase2(KT,item,kd,art):vCase(item,kd,art),mine=[...K.base,...(K.lid||[])];let media;
  const lg=await logoPic(item.title);
  const emuT=vhs&&await emuTape(item);if(emuT)media=emuT;else if(vhs)media=KT.tape?vTape2(KT,item,art,lg):vTape(item,art);else{const c=document.createElement("canvas");c.width=c.height=1024;const x=c.getContext("2d");discArt(x,1024,art,lg);const g=x.createRadialGradient(512,512,170,512,512,300);g.addColorStop(0,"rgba(0,0,0,.35)");g.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(0,0,1024,1024);x.fillStyle="#e4e7ed";x.beginPath();x.arc(512,512,190,0,7);x.fill();media=triDisc(Tri.texture(c),f==="bd"?"bd":"dvd")}
  mine.push(...media);
  const X=a=>Q.ax("x",a),Yq=a=>Q.ax("y",a),Z=a=>Q.ax("z",a),PI=Math.PI,F=V.F,mm=(x,y,z)=>[x*VU,y*VU,z*VU],near={yaw:.30,pitch:.24,dist:5.1};
  const face=Q.mul(Yq(near.yaw),X(-near.pitch)),dir=[Math.sin(near.yaw)*Math.cos(near.pitch),Math.sin(near.pitch),Math.cos(near.yaw)*Math.cos(near.pitch)],held=[dir[0]*2.25,.22+dir[1]*2.25,dir[2]*2.25],right=[Math.cos(near.yaw),0,-Math.sin(near.yaw)];
  const mk=(p,q,k=1)=>({p,q,k}),mix=(a,b,k)=>({p:goMix(a.p,b.p,k),q:Q.mix(a.q,b.q,k),k:a.k+(b.k-a.k)*k}),MU=60*VU;
  const rot=(q,v)=>{const m=Q.mat(q,[0,0,0],1);return [m[0]*v[0]+m[4]*v[1]+m[8]*v[2],m[1]*v[0]+m[5]*v[1]+m[9]*v[2],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]]};
  // the tape stands upright in its case; a disc lies flat in it
  const inCase=vhs?Z(-PI/2):X(PI/2),k0=vhs?1:MU,z0=.80;
  const sounds=vhs?[[3.02,"vcr"],[5.9,"reel"]]:[[.35,"lid"],[1.25,"slide"],[1.95,"tray"],[3.7,"in"],[4.15,"tray"],[4.95,"shut"],[5.45,"press"]];if(K.side&&!vhs)sounds.shift();
  const len=6.7,nodes={};
  const caseAt=t=>{const w=Math.sin(t*1.7)*.05,out=goSpan(t,1.75,2.5);return mk([held[0]-right[0]*(.14+out*2.4),held[1]-out*1.1+Math.sin(t*2)*.008,held[2]-right[2]*(.14+out*2.4)],Q.mul(face,Yq((K.side?-.42:-.16)+w-out*.5)),z0)};
  const mAt=t=>{const C=caseAt(t),r=K.rest,rise=goSpan(t,1.2,1.75),slide=K.side?goSpan(t,.95,1.65)*175:0,off=[(r[0]+slide)*VU,r[1]*VU,(r[2]+(K.side?0:rise*70))*VU].map(v=>v*z0),o=rot(C.q,off);return mk([C.p[0]+o[0],C.p[1]+o[1],C.p[2]+o[2]],Q.mul(C.q,inCase),k0*z0)};
  const flatQ=vhs?X(-PI/2):[0,0,0,1],seat=vhs?mm(V.slot[0],V.slot[1],F-58):mm(...V.seat),outZ=(V.out||0)*VU;
  const before=vhs?mk(mm(V.slot[0],V.slot[1],F+92),Q.mul(X(.04),flatQ),1):mk([seat[0],seat[1]+.42,seat[2]+outZ+.10],X(.22),MU),show=mk([held[0]*.72,held[1]*.72+.12,held[2]*.72],vhs?Q.mul(face,X(-.25)):Q.mul(face,X(PI/2-.12)),(vhs?1:MU)*.92);
  let pose,trayK=0,hide=false;
  const move=t=>{hide=false;const t1=1.7,a=goSpan(t,1.6,2.15),b=goSpan(t,2.25,3.0);
    if(t<3.0){const from=mAt(Math.min(t,1.76));pose=t<1.6?from:mix(mix(from,show,a),before,b)}
    if(V.jvc){const a=1.5*(goSpan(t,2.98,3.2)-goSpan(t,4.42,4.66)),fl=(y,q)=>Tri.all(Tri.move(0,y,.6145),Tri.turn("x",q),Tri.move(0,-y,-.6145));nodes.flapt=fl(.1104,a);nodes.flapb=fl(.0178,-a);nodes.play=Tri.move(0,-.004*(goSpan(t,5.4,5.5)-goSpan(t,5.6,5.75)),-.006*(goSpan(t,5.4,5.5)-goSpan(t,5.6,5.75)))}
    if(vhs){if(V.flap)nodes.flap=Tri.all(Tri.move(0,V.flap[0]*VU,V.flap[1]*VU),Tri.turn("x",1.45*(goSpan(t,2.98,3.2)-goSpan(t,4.42,4.66))),Tri.move(0,-V.flap[0]*VU,-V.flap[1]*VU));
      if(t>=3.0){const p1=goSpan(t,3.0,3.72)*.78,p2=goSpan(t,3.86,4.55)*.22,drop=goSpan(t,4.4,4.62),end=mk([seat[0],seat[1]-drop*.03,seat[2]-.12],flatQ,1);pose=mix(before,end,p1+p2);if(t>4.66)hide=true}}
    else{trayK=goSpan(t,1.95,2.7)-goSpan(t,4.15,4.9);nodes.tray=Tri.move(0,0,outZ*trayK/(V.u?V.u*VU:1));
      if(t>=3.0){const C=mk([seat[0],seat[1],seat[2]+outZ*trayK],[0,0,0,1],MU);pose=mix(before,C,Math.pow(goSpan(t,3.0,3.72),1.25))}}
    nodes.pow=Tri.move(0,0,-1.8*VU*(goSpan(t,5.4,5.5)-goSpan(t,5.6,5.75)))};
  const cam=t=>{const g=goSpan(t,2.0,3.0),e=goSpan(t,4.75,5.35),d=vhs?2.75:2.85,at=vhs?mm(V.slot[0],V.slot[1]-4,F+18):mm(0,12,F+30),fin=vhs?mm(2,-10,F):mm(4,-2,F),asp=cv.width/cv.height;
    const c={yaw:near.yaw+(vhs?.12:.10)*g-(vhs?.34:.32)*e,pitch:near.pitch+(vhs?.18:.24)*g-(vhs?.32:.38)*e,dist:near.dist+(d-near.dist)*g+(3.15-d)*e,at:goMix(goMix([0,.10,0],at,g),fin,e),fov:24,floor:V.jvc?-.2095:V.sleek?-.1680:-.36};c.dist*=asp<1.2?1.2/asp:1;return c};
  const fit=()=>{const d=Math.min(devicePixelRatio||1,2);cv.width=Math.round(host.clientWidth*d);cv.height=Math.round(host.clientHeight*d)};fit();let last=0;
  const paint=t=>{last=t;move(t);const C=caseAt(t),CM=Q.mat(C.q,C.p,C.k),c=cam(t),L=K.lid?Tri.all(CM,Tri.move(K.hinge[0]*VU,0,K.hinge[1]*VU),Tri.turn("y",-2.35*goSpan(t,.35,1.15)),Tri.move(-K.hinge[0]*VU,0,-K.hinge[1]*VU)):null,lit=t>5.6,gone=t>2.55;
    const things=[{...V.player,nodes},...(V.extra?[{...V.extra,nodes:V.u?{...nodes,tray:Tri.move(0,0,outZ*trayK)}:nodes,glow:goSpan(t,4.7,4.95)}]:[]),{...(lit?V.on:V.read&&t>4.95?V.read:V.off),hide:vhs&&!lit&&t>4.7&&t<5.6?false:false}];
    if(!gone){things.push({parts:K.base,M:CM});if(L)things.push({parts:K.lid,M:L})}
    things.push({parts:media,M:emuT?Tri.mul(Q.mat(pose.q,pose.p,pose.k),Tri.size(187*VU)):Q.mat(pose.q,pose.p,pose.k),hide});Tri.paint(cv,things,c);
    const on=goSpan(t,4.7,4.85);if(on>0){const x=cv.getContext("2d"),[A,B,u]=Tri.spot(c,mm(...V.led),cv.width,cv.height),R=u*.05,col=vhs?"#ff2a1c":"#46b4ff",g=x.createRadialGradient(A,B,0,A,B,R);g.addColorStop(0,"#fff");g.addColorStop(.1,col);g.addColorStop(.3,col+"77");g.addColorStop(1,col+"00");x.save();x.globalAlpha=on;x.fillStyle=g;x.beginPath();x.arc(A,B,R,0,7);x.fill();x.restore()}};
  paint(0);
  return {draw:paint,len,sounds,fit:()=>{fit();paint(last)},three:true,free(){const g=Tri.gl;if(!g)return;for(const p of mine){if(p.keep)continue;g.deleteVertexArray(p.a);g.deleteBuffer(p.b);g.deleteBuffer(p.e);if(p.mat.T[0])g.deleteTexture(p.mat.T[0])}}};
}
// what the TV shows for a moment before the film
SCREENS["Pony VCR"]=[4,3,"tv"];SCREENS["Pony DVD"]=[16,9,"tv"];SCREENS["Pony HD"]=[16,9,"lcd"];
BOOT_ART["Pony VCR"]={len:2.1,bg:"#0a18b8",tune:[[0,0,.35,.035,"noise",3000]],draw(x,W,H,t){
  const n=1-bSpan(t,.35,.75);x.fillStyle="#fff";x.textBaseline="top";x.font=`700 ${H*.085}px "Courier New",monospace`;x.shadowColor="rgba(0,0,0,.6)";x.shadowOffsetX=H*.006;x.shadowOffsetY=H*.006;x.fillText("PLAY \u25b6",W*.08,H*.09);x.fillText("SP 0:00:0"+Math.floor(t),W*.08,H*.80);x.shadowColor="transparent";
  for(let i=0;i<70*(.15+n);i++){x.fillStyle=`rgba(255,255,255,${.12+Math.random()*.55*(.3+n)})`;x.fillRect(Math.random()*W,H*(n>0?Math.random():.9+Math.random()*.1),W*(.02+Math.random()*.16),H*.004+Math.random()*H*.005)}
  const y=((t*.55)%1.2-.1)*H;x.drawImage(x.canvas,0,y,W,H*.05,H*.02*(n+.25),y,W,H*.05)}};
const bPony=(hd)=>({len:2.5,bg:"#04060c",tune:[[.15,62,1.6,.10,"sine"],[.35,69,1.5,.09,"sine"],[.55,74,1.6,.10,"triangle",2600],[.55,50,1.7,.14,"sine"]],draw(x,W,H,t){const g=x.createRadialGradient(W/2,H*.5,0,W/2,H*.5,W*.6);g.addColorStop(0,hd?"#234b86":"#6a4a1a");g.addColorStop(1,"rgba(0,0,0,0)");x.globalAlpha=bSpan(t,.05,.8);x.fillStyle=g;x.fillRect(0,0,W,H);x.globalAlpha=bSpan(t,.3,.9);const z=1.08-.08*bEase(bSpan(t,.3,1.6));x.save();x.translate(W/2,H*.47);x.scale(z,z);vPony(x,"PONY",0,0,H*.2,"#fff","center");vTxt(x,hd?"HD DISC":"DVD PLAYER",0,H*.17,H*.042,hd?"#9cc6ff":"#e8bd72");x.restore();x.globalAlpha=1}});
BOOT_ART["Pony DVD"]=bPony(false);BOOT_ART["Pony HD"]=bPony(true);
// Starts a film or an episode, after its tape or disc has gone in.
function watch(item,start){
  if(!item||!/^(movie|show)$/.test(item.kind)||!goSet("tf-vidin")||matchMedia("(prefers-reduced-motion:reduce)").matches||goBusy)return start();
  const f=mvFormat(item);goInside(Object.assign(Object.create(item),{_vid:f==="vhs"?"Pony VCR":f==="bd"?"Pony HD":"Pony DVD",title:item.title}),"",async()=>{start();return false});
}

// ---- the video store in Babylon.js: the same room, its light worked out beforehand; here come the reflections,
// the shade in corners, the glow of the tubes and the depth of a real lens
const BabStore={
  glsl:{
    vert:`attribute vec4 lt;varying vec3 bL;varying vec2 bU;`,
    light:`uniform vec4 bA0[14];uniform vec3 bA1[14];
float sH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sH(i),sH(i+vec2(1,0)),f.x),mix(sH(i+vec2(0,1)),sH(i+vec2(1,1)),f.x),f.y);}
float sF(vec2 p){return sN(p)*.5+sN(p*2.03+7.)*.3+sN(p*4.1+3.)*.2;}
float sPool(vec3 p,vec3 n){float s=0.;int k=int(bS.w);for(int i=0;i<14;i++){if(i>=k)break;vec3 L0=bA0[i].xyz-p,ld=bA1[i];float t=clamp(-dot(L0,ld),-bA0[i].w,bA0[i].w);vec3 L=L0+ld*t;float q=dot(L,L);L/=sqrt(q);s+=max(dot(n,L)*.75+.25,0.)*max(L.y,0.)/(q+.6);}return s;}
vec2 sPool2(vec3 p,vec3 n,vec3 m){vec2 s=vec2(0.);int k=int(bS.w);for(int i=0;i<14;i++){if(i>=k)break;vec3 L0=bA0[i].xyz-p,ld=bA1[i];float t=clamp(-dot(L0,ld),-bA0[i].w,bA0[i].w);vec3 L=L0+ld*t;float q=dot(L,L);L/=sqrt(q);s+=max(vec2(dot(n,L),dot(m,L))*.75+.25,0.)*max(L.y,0.)/(q+.6);}return s;}
vec3 sShine(vec3 p,vec3 n,vec3 v,float ro,float f0){vec3 R=reflect(-v,n);float a=ro*ro,s=0.;int k=int(bS.w);for(int i=0;i<14;i++){if(i>=k)break;vec3 L0=bA0[i].xyz-p,ld=bA1[i]*bA0[i].w;float rl=dot(R,ld),d2=dot(ld,ld),t=clamp((dot(R,L0)*rl-dot(L0,ld))/max(d2-rl*rl,1e-3),-1.,1.);vec3 L=L0+ld*t;if(dot(L,L)<1e-4)continue;vec3 c=dot(L,R)*R-L;L+=c*clamp(.045/max(length(c),1e-4),0.,1.);float q=dot(L,L);L/=sqrt(q);float nl=max(dot(n,L),0.);vec3 h=normalize(L+v);float nh=max(dot(n,h),0.),dd=nh*nh*(a*a-1.)+1.,w=clamp(a+.03/sqrt(q),0.,1.);s+=a*a/(3.1416*dd*dd)*(a*a)/(w*w)*nl/(1.+q*.16);}
 return vec3(1.,.985,.93)*min(s*(f0+(1.-f0)*pow(1.-max(dot(n,v),0.),5.)),1.6)*1.5;}`},
  // the plug-in for the room's surfaces and for the cases on the shelves
  plug(B){if(this.Plug)return this.Plug;const G=this.glsl;
    return this.Plug=class extends B.MaterialPluginBase{
      constructor(m,k){BabStore.now=k;super(m,"Store",201,{SROOM:false,SCASE:false,SCLOTH:false,SFAR:false,SGLASS:false,SLIVE:false,SSKIN:false});this.own=k;this._enable(true)}
      get k(){return this.own||BabStore.now} // asked for before the constructor is through
      get X(){return this.k.X}
      getClassName(){return "StorePlugin"}
      prepareDefinesBeforeAttributes(d){if(this.k.nm||this.k.box){d._needUVs=true;d.MAINUV1=true}}
      prepareDefines(d){d.SROOM=!this.k.box;d.SCASE=!!this.k.box;d.SCLOTH=this.k.cloth>.5;d.SFAR=!!this.k.far;d.SGLASS=!!this.k.glass;d.SLIVE=!!this.k.live;d.SSKIN=!!this.k.skin}
      getAttributes(a){a.push(this.k.box?"cs":"lt")}
      getSamplers(a){a.push("bHt");if(this.k.box)a.push("bCov")}
      getUniforms(){return {ubo:[{name:"bS",size:4,type:"vec4"},{name:"bG",size:4,type:"vec4"},{name:"bA0",size:4,type:"vec4",arraySize:14},{name:"bA1",size:4,type:"vec4",arraySize:14},...["bSun","bSc","bSk","bOut","bHz","bWn","bGr"].map(name=>({name,size:4,type:"vec4"}))],fragment:""}}
      bindForSubMesh(u){const X=this.X,k=this.k;u.updateFloat4("bS",X.J.light[0],X.J.light[1],0,X.nA||0);u.updateFloat4("bG",k.gloss,k.rough,k.cloth,k.own||1);if(X.A0){u.updateArray("bA0",X.A0);u.updateArray("bA1",X.A1)}const D=X.day;if(D)for(const q in D.u)u.updateFloat4(q,...D.u[q]);if(X.hgt)u.setTexture("bHt",X.hgt);if(k.box)u.setTexture("bCov",k.tex())}
      getCustomCode(t){const box=this.k.box,L=G.light.replace("uniform vec4 bA0[14];uniform vec3 bA1[14];","").replace(/bA1\[i\]/g,"bA1[i].xyz");
        if(t==="vertex")return box?{CUSTOM_VERTEX_DEFINITIONS:`attribute vec2 cs;varying vec3 bP;varying vec3 bN;varying vec2 bL;flat varying vec2 bI;`,CUSTOM_VERTEX_MAIN_END:`{bP=position;bN=normal;float k=cs.y,i=mod(k,256.);k=floor(k/256.);float lo=mod(k,256.),hi=floor(k/256.);bL=vec2(mix(lo,hi,position.y+.5)/255.*(normal.z>.5?1.:normal.y>.5?1.04:abs(normal.x)>.5?.86:.5),i/255.);bI=vec2(cs.x,float(gl_InstanceID));}`}
          :{CUSTOM_VERTEX_DEFINITIONS:`attribute vec4 lt;varying vec3 bL;`,CUSTOM_VERTEX_MAIN_END:`bL=lt.xyz;`};
        return {CUSTOM_FRAGMENT_DEFINITIONS:(box?`varying vec3 bP;varying vec3 bN;varying vec2 bL;flat varying vec2 bI;uniform mediump sampler2DArray bCov;\n`:`varying vec3 bL;\n`)+L+StoreDay.glsl+StoreDay.far,
          ...(box?{CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{vec2 b=bP.xy+.5,c;if(bN.z>.5)c=vec2(b.x*.875,1.-b.y);else if(bN.x<-.5)c=vec2(.875+(bP.z+.5)*.125,1.-b.y);else c=vec2(.88,.5);surfaceAlbedo=pow(texture(bCov,vec3(c,bI.x)).rgb,vec3(2.2));if(bN.z>.5){float e=min(min(b.x,1.-b.x)*.56,min(b.y,1.-b.y));surfaceAlbedo*=.62+.38*smoothstep(0.,.010,e);}else surfaceAlbedo*=.9;surfaceAlbedo=surfaceAlbedo*.97+.010;}`}:
          {CUSTOM_FRAGMENT_UPDATE_ALBEDO:`#ifndef SFAR
{vec3 d1=dFdx(vPositionW),d2=dFdy(vPositionW),g=abs(normalize(cross(d1,d2)+1e-12));vec2 pl=g.y>.6?vPositionW.xz:g.x>.6?vPositionW.zy:vPositionW.xy;
#ifdef SCLOTH
float nr=1.-smoothstep(1.5,7.,distance(vPositionW,vEyePosition.xyz)),fine=sN(pl*420.)*.5+sN(pl*190.)*.5;surfaceAlbedo*=1.+(fine-.5)*.34*nr;surfaceAlbedo*=(.80+.36*sF(pl*.55))*(.90+.20*sF(pl*4.));
#else
#ifndef SLIVE
surfaceAlbedo*=.95+.10*sF(pl*2.3);
#endif
#endif
}
#endif`}),
          CUSTOM_FRAGMENT_BEFORE_LIGHTS:box?`{vec3 T1=normalize(cross(vec3(0.,1.,0.),normalW)+1e-4);vec2 q=(bP.xy+.5)*vec2(5.,8.)+bI.y*3.7;normalW=normalize(normalW+(T1*(sN(q)-.5)+vec3(0.,1.,0.)*(sN(q+9.)-.5))*.055);}`:`if(dot(normalW,viewDirectionW)<0.)normalW=-normalW;`,
          CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`float bL_out=0.;
#ifdef SROOM
bL_out=step(.5,bL.z);
#endif
float bD=bL.x*bL.x*bS.x,bI_=bL.y*bL.y*bS.y,bSh=clamp(bD*1.5,0.,1.);
#ifdef SFAR
vec3 bLi=vec3(pow(bL.x*1.275,2.1)*1.5);bSh=0.;
#else
vec3 bGn=normalize(cross(dFdx(vPositionW),dFdy(vPositionW))+1e-12);if(dot(bGn,viewDirectionW)<0.)bGn=-bGn;vec2 bPl=sPool2(vPositionW,normalW,bGn);float bRel=clamp((bPl.x+.06)/(bPl.y+.06),.45,1.7);vec3 bLi=bD*bRel*vec3(1.01,1.,.95)+bI_*vec3(1.04,1.,.92);
#ifdef SROOM
if(bL.z>.5){bLi=pow(bL.x*1.275,2.1)*1.1*(bOut.rgb*.95+bSc.rgb*bSun.w*.95+vec3(1.,.90,.72)*bOut.w*.16);bSh=.3+.7*bSun.w;}
#endif
#endif
#ifdef SLIVE
{float lp=bPl.x,up=.5+.5*normalW.y;bLi=vec3(1.01,1.,.95)*lp*.62+mix(vec3(.17,.155,.145),vec3(.36,.36,.35),up);bSh=clamp(lp*.8,0.,1.);
#ifdef SSKIN
bLi*=1.34*mix(vec3(1.14,.97,.92),vec3(1.),smoothstep(.15,.9,lp));
#endif
}
#endif
#ifndef SFAR
if(bL_out<.5){vec3 sN1=normalW;float op=clamp(bI_*2.6,0.,1.);
#ifdef SLIVE
op=1.;
#endif
bLi*=bSk.w;bLi+=sdSky(vPositionW,sN1,op);float su=sdSun(vPositionW,sN1);bLi+=bSc.rgb*su*bSun.w*5.2;}
#endif
finalIrradiance=surfaceAlbedo*bLi;{float m=max(finalIrradiance.r,max(finalIrradiance.g,finalIrradiance.b));if(m>.9)finalIrradiance*=(.9+(m-.9)/(1.+(m-.9)*.55))/m;}
#ifndef SLIVE
finalIrradiance.g*=1.-.24*smoothstep(.06,.5,min(surfaceAlbedo.r,surfaceAlbedo.g)-surfaceAlbedo.b*1.6);
#endif
#ifdef SGLASS
finalIrradiance*=.30;
#endif
finalRadianceScaled*=.25+.75*bSh;`,
          CUSTOM_FRAGMENT_BEFORE_FOG:`#ifndef SFAR
if(bG.x>.01)finalColor.rgb+=sShine(vPositionW,normalW,viewDirectionW,clamp(bG.y+(sF(vPositionW.xz*9.+vPositionW.y*7.)-.5)*.05+min(.45,1.6*sqrt(dot(dFdx(normalW),dFdx(normalW))+dot(dFdy(normalW),dFdy(normalW)))),.06,1.),.04)*bG.x*(.12+.88*bSh)/(1.+distance(vPositionW,vEyePosition.xyz)*.06);
#endif
#ifdef SFAR
{vec3 fn=normalize(cross(dFdx(vPositionW),dFdy(vPositionW))+1e-12);if(dot(fn,viewDirectionW)<0.)fn=-fn;finalColor.rgb=sdFar(surfaceAlbedo,vPositionW,fn,clamp(bLi.x*.92,0.,1.15),step(.6,1.-abs(fn.y))*.5);}
#endif
#ifndef SFAR
if(bG.w>1.01)finalColor.rgb=surfaceAlbedo*bG.w;
#endif`}}}},
  // the whole room: X is the store as video-store.js knows it
  async make(X,J,buf,say,finish){
    await babScript();const B=BABYLON,o=()=>GFX.get(),lv=Bab.level(),cv=X.cv,e=new B.Engine(cv,false,{alpha:false,stencil:false,preserveDrawingBuffer:true,powerPreference:"high-performance",doNotHandleContextLost:true,audioEngine:false},false),g=e._gl;if(!g||e.webGLVersion<2)throw Error("no 3D");
    const par=e.getCaps().parallelShaderCompile;e.getCaps().parallelShaderCompile=undefined;B.Logger.LogLevels=B.Logger.ErrorLogLevel;const s=new B.Scene(e);s.useRightHandedSystem=true;s.detachControl();s.skipPointerMovePicking=true;s.clearColor=new B.Color4(.62,.76,.90,1);s.autoClear=true;s.blockMaterialDirtyMechanism=false;{const r=x=>/^(cases|held|clerk)/.test(x.getMesh().name)?0:1;s.setRenderingOrder(0,(a,b)=>r(a)-r(b))}
    const cam=new B.FreeCamera("c",new B.Vector3(0,1.6,0),s);cam.minZ=.04;cam.maxZ=160;cam.inertia=0;X.g=g;X.nA=0;const P=this.plug(B),an=g.getExtension("EXT_texture_filter_anisotropic");X.an=an?[an.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(o().tex<1000?4:16,g.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))]:null;
    const clean=()=>{e.wipeCaches(true);g.depthMask(true);g.colorMask(true,true,true,true);g.disable(g.BLEND);g.disable(g.CULL_FACE);g.disable(g.SCISSOR_TEST);g.enable(g.DEPTH_TEST);g.bindVertexArray(null);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)};
    const wrap=(raw,w,h,gamma,layers)=>{const it=e.wrapWebGLTexture(raw,true,3,w,h);it.isReady=true;if(layers){it.is2DArray=true;it.depth=layers}const x=new B.Texture(null,s);x._texture=it;x.gammaSpace=gamma;x.wrapU=x.wrapV=1;return x};
    // pictures, shared by what uses the same one; halved on a small card
    const pics=new Map(),fine=o().tex;await Promise.all([...new Map(J.mats.flatMap(m=>[m.t,m.b]).filter(Boolean).map(q=>[q[0],q])).values()].map(async q=>{let b=await createImageBitmap(new Blob([new Uint8Array(buf,q[0],q[1])],{type:"image/webp"}),{premultiplyAlpha:"none",colorSpaceConversion:"none"});if(Math.max(b.width,b.height)>fine){const k=fine/Math.max(b.width,b.height),c=await createImageBitmap(b,{resizeWidth:Math.max(4,Math.round(b.width*k)),resizeHeight:Math.max(4,Math.round(b.height*k)),resizeQuality:"high",premultiplyAlpha:"none"});b.close();b=c}
      const x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,b);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);if(X.an)g.texParameteri(g.TEXTURE_2D,...X.an);pics.set(q[0],{x,w:b.width,h:b.height});b.close()}));say(.75);clean();
    const tex=(q,gamma)=>{const i=pics.get(q[0]),x=wrap(i.x,i.w,i.h,gamma);x.vScale=-1;x.vOffset=1;return x},all=[];
    for(const m of J.mats){const f=finish(m),M=new B.Mesh(m.n,s),n=m.v[1]/24,data=new Float32Array(buf,m.v[0],m.v[1]/4),raw=new B.Buffer(e,data,false,24,false,false,true);
      M.setVerticesBuffer(raw.createVertexBuffer("position",0,3,24,false,true));M.setVerticesBuffer(raw.createVertexBuffer("uv",12,2,24,false,true));M.setVerticesBuffer(new B.VertexBuffer(e,raw,"lt",false,false,24,false,20,4,5121,true,true));M.setIndices(new Uint32Array(buf,m.i[0],m.i[1]/4),n);
      const lo=new B.Vector3(1e9,1e9,1e9),hi=new B.Vector3(-1e9,-1e9,-1e9);for(let i=0;i<data.length;i+=6){lo.minimizeInPlaceFromFloats(data[i],data[i+1],data[i+2]);hi.maximizeInPlaceFromFloats(data[i],data[i+1],data[i+2])}M.setBoundingInfo(new B.BoundingInfo(lo,hi));
      const q=new B.PBRMaterial(m.n,s);q.backFaceCulling=false;q.twoSidedLighting=false;q.disableLighting=true;q.metallic=/metal|steel|frame$|^lamp/i.test(m.n)?.55:0;q.roughness=Math.max(.14,f[1]);q.enableSpecularAntiAliasing=true;q.albedoColor=new B.Color3(...m.c.slice(0,3).map(v=>Math.pow(v,2.2)));if(m.t){q.albedoTexture=tex(m.t,true);q.albedoTexture.hasAlpha=m.a>=1}if(m.b&&o().tex>600){q.bumpTexture=tex(m.b,false);q.invertNormalMapY=true}
      q.environmentIntensity=m.f||f[3]>1?0:Math.min(1,f[0]*.9+.06);if(m.a===1){q.transparencyMode=1;q.alphaCutOff=.5;q.useAlphaFromAlbedoTexture=true}else if(m.a===2){q.transparencyMode=2;q.alpha=m.c[3]*.5;q.useAlphaFromAlbedoTexture=!!m.t}else q.transparencyMode=0;
      new P(q,{X,nm:!!m.t,gloss:f[0],rough:f[1],cloth:f[2],own:f[3]>1.5?f[3]:1,far:!!m.f||f[3]>1.5,glass:m.a===2});M.material=q;M.freezeWorldMatrix();M.doNotSyncBoundingInfo=true;M.isPickable=false;M.alphaIndex=all.length;all.push(M)}
    const S={par,e,s,cam,all,wrap,clean,lv,B,P};Object.assign(S,{
      box(name){const V=[],N=[],I=[];for(const [n,a,b] of [[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[1,0,0],[0,0,-1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]]]){const o=V.length/3;for(const [p,q] of [[-1,-1],[1,-1],[1,1],[-1,1]]){V.push(...n.map((v,i)=>(v+a[i]*p+b[i]*q)/2));N.push(...n)}I.push(o,o+1,o+2,o,o+2,o+3)}const M=new B.Mesh(name,s),d=new B.VertexData();d.positions=V;d.normals=N;d.uvs=new Array(V.length/3*2).fill(0);d.indices=I;d.applyToMesh(M);M.isPickable=false;M.alwaysSelectAsActiveMesh=true;return M},
      mat(t,g=.60){const q=new B.PBRMaterial("case",s);q.backFaceCulling=false;q.twoSidedLighting=false;q.disableLighting=true;q.metallic=0;q.roughness=.24;q.environmentIntensity=.75;q.transparencyMode=0;new P(q,{X,box:true,tex:t,gloss:g,rough:.26,cloth:0});return q},
      // one matrix for each case, from the line video-store.js keeps for it
      one(i,M,o=i*16){const a=X.inst,k=i*14,r=[a[k+3],a[k+4],a[k+5]],u=[a[k+6],a[k+7],a[k+8]],w=a[k+9],h=a[k+10],d=a[k+11],f=[r[1]*u[2]-r[2]*u[1],r[2]*u[0]-r[0]*u[2],r[0]*u[1]-r[1]*u[0]];for(let j=0;j<3;j++){M[o+j]=r[j]*w;M[o+4+j]=u[j]*h;M[o+8+j]=f[j]*d;M[o+12+j]=a[k+j]}M[o+3]=M[o+7]=M[o+11]=0;M[o+15]=1},
      cases(){const n=X.slots.length,T=wrap(X.tex,X.LW,X.LH,true,X.layers),H=wrap(X.hi,8,8,true,1);S.M=new Float32Array(n*16);S.C=new Float32Array(n*2);for(let i=0;i<n;i++){S.one(i,S.M);S.C[i*2]=X.inst[i*14+12];S.C[i*2+1]=X.inst[i*14+13]}
        S.cs=S.box("cases");S.cs.material=S.mat(()=>T);S.cs.thinInstanceSetBuffer("matrix",S.M,16,false);S.cs.thinInstanceSetBuffer("cs",S.C,2,false);S.hd=S.box("held");S.hd.material=S.mat(()=>H,.24);S.hm=new Float32Array(16);S.hc=new Float32Array(2);S.hd.thinInstanceSetBuffer("matrix",S.hm,16,false);S.hd.thinInstanceSetBuffer("cs",S.hc,2,false);S.hd.setEnabled(false);S.hd.renderingGroupId=0},
      push(i){S.one(i,S.M);S.C[i*2]=X.inst[i*14+12];S.C[i*2+1]=X.inst[i*14+13];S.dirty=true},
      // signs: one picture and one mesh for each text, however often it hangs
      sign(key,cv2,c,w,h,r,u){S.sg=S.sg||new Map();let g=S.sg.get(key);if(!g){S.sg.set(key,g={cv:cv2(),p:[],uv:[],i:[]})}const k=g.p.length/3;for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])g.p.push(...c.map((v,i)=>v+r[i]*a*w/2+u[i]*b*h/2));g.uv.push(0,0,1,0,1,1,0,1);g.i.push(k,k+1,k+2,k,k+2,k+3)},
      signs(){for(const g of (S.sg||new Map()).values()){const t=new B.DynamicTexture("sign",g.cv,s,true,3);t.update(true);t.hasAlpha=true;t.anisotropicFilteringLevel=8;const M=new B.Mesh("sign",s),d=new B.VertexData(),n=g.p.length/3;d.positions=g.p;d.uvs=g.uv;d.indices=g.i;d.applyToMesh(M);const L=new Float32Array(n*4);for(let i=0;i<n;i++){L[i*4]=Math.sqrt(.62/J.light[0]);L[i*4+1]=Math.sqrt(.24/J.light[1])}M.setVerticesData("lt",L,false,4);
        const m=new B.PBRMaterial("sign",s);m.backFaceCulling=true;m.sideOrientation=B.Material.CounterClockWiseSideOrientation;m.disableLighting=true;m.metallic=0;m.roughness=.34;m.albedoTexture=t;m.transparencyMode=1;m.alphaCutOff=.5;m.environmentIntensity=.35;new P(m,{X,nm:true,gloss:.5,rough:.30,cloth:0});M.material=m;M.isPickable=false;M.freezeWorldMatrix()}S.sg=null},
      // the many small programs for the graphics card: asked for all at once and worked out side by side, before the first picture
      async warm(){if(!S.par)return;const caps=e.getCaps();caps.parallelShaderCompile=S.par;clean();try{await Promise.race([s.whenReadyAsync(true),new Promise(r=>setTimeout(r,9000))])}catch(x){}finally{caps.parallelShaderCompile=undefined}},
      // the picture as a whole: made anew when a part comes or goes, otherwise only set
      looks(){const v=o(),kind=[v.aa,v.ao>0].join();if(S.kind!==kind){S.kind=kind;if(S.D){S.D.dispose();S.D=null}if(S.A){S.A.dispose(false);S.A=null}const most=v.aa>1?Math.min(v.aa,e.getCaps().maxMSAASamples||4):1;
          if(v.ao>0){const A=new B.SSAO2RenderingPipeline("s",s,{ssaoRatio:.5,blurRatio:.5},[cam],true);A.radius=.85;A.base=.05;A.samples=14;A.maxZ=26;A.minZAspect=.4;A.expensiveBlur=true;A.textureSamples=most;S.A=A}
          const D=new B.DefaultRenderingPipeline("d",true,s,[cam]);S.D=D;D.samples=most;D.fxaaEnabled=v.aa>0;D.bloomThreshold=.95;D.bloomKernel=90;D.bloomScale=.5;const ip=D.imageProcessing;ip.toneMappingEnabled=true;ip.toneMappingType=1;ip.vignetteEnabled=true;ip.vignetteWeight=1.1;ip.vignetteStretch=.3;ip.vignetteColor=new B.Color4(0,0,0,0);ip.vignetteBlendMode=0;D.chromaticAberrationEnabled=false;D.depthOfFieldBlurLevel=1;D.depthOfField.focalLength=70;D.depthOfField.fStop=2.0}
        const D=S.D,ip=D.imageProcessing;if(S.A)S.A.totalStrength=.95*v.ao/100;D.bloomEnabled=v.glow>0;D.bloomWeight=.42*v.glow/100;D.grainEnabled=v.grain>0;if(v.grain>0){D.grain.intensity=3.5*v.grain/100;D.grain.animated=true}ip.exposure=1.30*v.bright/100;ip.contrast=1.10*v.contrast/100},
      tune(k){if(!k||k==="refl")S.room();S.looks()},
      // the time of day: the sky, the light outside and what of it comes in
      time(){const L=StoreDay.look(),W=StoreDay.glass(J),H=X.hg=X.hg||StoreDay.heights(J);if(!X.hgt){X.hgt=new B.RawTexture(H.a,H.w,H.h,5,s,false,false,2);X.hgt.wrapU=X.hgt.wrapV=0}if(!S.sky)S.sky=StoreDay.dome(B,s);S.sky.set(L);const v=a=>[...a,0];
        X.day={L,u:{bSun:[...L.d,L.str],bSc:v(L.sunC),bSk:[...L.inside.map(q=>q*.95),1-.20*L.day],bOut:[...L.sky,L.night*.9+.1*(1-L.day)],bHz:v(L.hor.map((q,i)=>q*.62+L.zen[i]*.20)),bWn:W,bGr:H.g}};s.clearColor=new B.Color4(...L.hor,1);S.lit=Date.now();if(S.again)S.again()},
      // what shines mirrors the room itself
      room(){const size=o().refl;if(S.size===size)return;S.size=size;if(S.probe){S.probe.dispose();S.probe=null;S.again=null}s.environmentIntensity=1;if(!size){const f=new Float32Array(16*4).fill(.35),k=new B.RawCubeTexture(s,[f,f,f,f,f,f],4,5,1,false,false,2);k.gammaSpace=false;k.sphericalPolynomial=new B.SphericalPolynomial();s.environmentTexture=k;s.environmentIntensity=.25;return}const r=new B.ReflectionProbe("room",size,s,true,true);r.position=new B.Vector3(...(J.emu?[-25.6,1.7,20.6]:[-25.6,1.7,15.5]));for(const m of all)r.renderList.push(m);if(S.sky)r.renderList.push(S.sky.M);r.renderList.push(S.cs);r.refreshRate=0;r.cubeTexture.sphericalPolynomial=new B.SphericalPolynomial();s.environmentTexture=r.cubeTexture;S.probe=r;S.again=()=>{r.cubeTexture.resetRefreshCounter()}},
      draw(yaw,pitch,eye,fov){const dp=devicePixelRatio||1,big=Math.sqrt(1.4e7/Math.max(1,cv.clientWidth*cv.clientHeight)),by=o().res/100,w=Math.round(cv.clientWidth*Math.min(big,GFX.pick()==="custom"?dp*by:Math.max(Math.min(1,by),Math.min(2,dp*by)))*(X.slow?.7:1)),h=Math.round(cv.clientHeight*w/Math.max(1,cv.clientWidth));if(!w||!h)return;if(cv.width!==w||cv.height!==h)e.setSize(w,h);
        if(Date.now()-S.lit>45000)S.time();if(S.dirty){S.dirty=false;S.cs.thinInstanceBufferUpdated("matrix");S.cs.thinInstanceBufferUpdated("cs")}cam.position.set(...eye);cam.setTarget(new B.Vector3(eye[0]+Math.sin(yaw)*Math.cos(pitch),eye[1]+Math.sin(pitch),eye[2]+Math.cos(yaw)*Math.cos(pitch)));cam.fov=fov;
        const near=[...X.lamps].sort((a,b)=>Math.hypot(a.p[0]-eye[0],a.p[2]-eye[2])-Math.hypot(b.p[0]-eye[0],b.p[2]-eye[2])).slice(0,X.slow?8:14);X.nA=near.length;X.A0=X.A0||new Float32Array(56);X.A1=X.A1||new Float32Array(56);near.forEach((l,i)=>{X.A0.set([...l.p,l.h],i*4);X.A1.set([...l.d,0],i*4)});
        const H=X.hold||X.carry,on=!!(H&&H.hi);S.hd.setEnabled(on);if(on){const i=H.s.i;S.one(i,S.hm,0);S.hc[0]=0;S.hc[1]=S.C[i*2+1];S.hd.thinInstanceBufferUpdated("matrix");S.hd.thinInstanceBufferUpdated("cs");const o=i*16;S.keep=S.M.slice(o,o+16);S.M.fill(0,o,o+12);S.cs.thinInstanceBufferUpdated("matrix");S.M.set(S.keep,o);S.dirty=true}
        if(S.D){const d=!!X.hold&&H.t>.15&&!!o().dof;if(S.D.depthOfFieldEnabled!==d)S.D.depthOfFieldEnabled=d;if(d)S.D.depthOfField.focusDistance=520}if(S.clerk){const n=performance.now();S.clerk.step((n-(S.last||n))/1000,eye);S.last=n}clean();e.beginFrame();s.render();e.endFrame()},
      scanned(){if(S.clerk)S.clerk.down=.5},
      // too slow on this computer: the shade in corners goes at once, the rest the next time the store opens
      lighter(){try{S.room();S.looks()}catch(x){}},
      end(){try{s.dispose();e.dispose()}catch(x){}}});return S}};

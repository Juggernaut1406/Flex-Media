// ---- the 3D engine: Babylon.js draws what the page's own small engine drew before, through the same few functions
// It is fetched the first time something in 3D is wanted. Where it cannot start, the old one goes on.
const Bab={on:localStorage.getItem("tf-3d")!=="classic",ready:null,old:null,eng:null,scene:null,frame:0,rt:new WeakMap(),mats:new WeakMap(),
  // how much the computer is asked to do; "auto" starts high and steps down for good when drawing takes too long
  level(){const q=localStorage.getItem("tf-3dq")||"auto";return q==="auto"?localStorage.getItem("tf-3dauto")||"high":q==="custom"?localStorage.getItem("tf-3dbase")||"high":q},
  slower(){if((localStorage.getItem("tf-3dq")||"auto")!=="auto")return false;const n={high:"medium",medium:"low"}[Bab.level()];if(!n)return false;localStorage.setItem("tf-3dauto",n);Tri.q=1;Tri.slow=0;return true},
  by(){return ["low","medium","high"][GFX.get().shadow]}};
const babScript=()=>window.BABYLON?Promise.resolve():new Promise((r,x)=>{const s=document.createElement("script");s.src="/lib/babylon.js";s.onload=r;s.onerror=()=>x(Error("no engine"));document.head.appendChild(s)});
function babReady(){if(!Bab.on)return Promise.resolve(false);return Bab.ready||(Bab.ready=babScript().then(babStart).catch(e=>{console.warn("the new 3D did not start",e);Bab.on=false;if(Bab.old)Object.assign(Tri,Bab.old);Tri.gl=null;return false}))}
// the room the things are photographed in: two soft boxes, a strip behind, a dark floor
function babStudio(x,y,z){
  const l=Math.hypot(x,y,z);x/=l;y/=l;z/=l;const sm=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v)},k=sm(-.35,1,y),c=[.050+.135*k,.052+.140*k,.060+.155*k];
  if(y<-.05){const f=sm(-.05,-.6,y);c[0]+=.050*f;c[1]+=.026*f;c[2]+=.018*f}
  const box=(d,u,w,h,s,col)=>{const n=Math.hypot(...d);d=d.map(v=>v/n);let v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];const m=Math.hypot(...v);v=v.map(a=>a/m);const t=[v[1]*d[2]-v[2]*d[1],v[2]*d[0]-v[0]*d[2],v[0]*d[1]-v[1]*d[0]],q=x*d[0]+y*d[1]+z*d[2];if(q<=0)return;const a=Math.abs(x*v[0]+y*v[1]+z*v[2])/q,b=Math.abs(x*t[0]+y*t[1]+z*t[2])/q,e=(1-sm(w-s,w+s,a))*(1-sm(h-s,h+s,b));for(let i=0;i<3;i++)c[i]+=col[i]*e};
  box([-.55,.95,.55],[0,0,1],.62,.36,.05,[4.6,4.45,4.2]);box([1,.35,.35],[0,1,0],.20,.92,.04,[2.5,2.65,2.95]);box([-1,.25,-.1],[0,1,0],.10,.7,.04,[.9,.95,1.05]);box([.1,.5,-1],[0,1,0],1.1,.22,.05,[1.0,.97,.94]);return c}
async function babStart(){
  const B=BABYLON,cv=document.createElement("canvas");cv.width=cv.height=64;B.Logger.LogLevels=B.Logger.ErrorLogLevel;
  const e=new B.Engine(cv,true,{preserveDrawingBuffer:true,alpha:true,premultipliedAlpha:true,stencil:false,powerPreference:"high-performance",doNotHandleContextLost:true,audioEngine:false},false),g=e._gl;if(!g||e.webGLVersion<2)throw Error("no WebGL 2");
  Bab.par=!!e.getCaps().parallelShaderCompile;const s=new B.Scene(e);s.useRightHandedSystem=true;s.clearColor=new B.Color4(0,0,0,0);s.autoClearDepthAndStencil=true;s.skipFrustumClipping=true;s.skipPointerMovePicking=true;s.ambientColor=new B.Color3(0,0,0);s.detachControl();
  // the room, as light from every side
  const N=128,F=[],dir=[(a,b)=>[1,-b,-a],(a,b)=>[-1,-b,a],(a,b)=>[a,1,b],(a,b)=>[a,-1,-b],(a,b)=>[a,-b,1],(a,b)=>[-a,-b,-1]];for(const d of dir){const f=new Float32Array(N*N*4);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const c=babStudio(...d((i+.5)/N*2-1,(j+.5)/N*2-1)),o=(j*N+i)*4;f[o]=c[0];f[o+1]=c[1];f[o+2]=c[2];f[o+3]=1}F.push(f);await new Promise(r=>setTimeout(r,0))}
  const env=new B.RawCubeTexture(s,F,N,5,1,true,false,3);env.gammaSpace=false;env.sphericalPolynomial=B.CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({size:N,right:F[0],left:F[1],up:F[2],down:F[3],front:F[4],back:F[5],format:5,type:1,gammaSpace:false});
  try{await new B.HDRFiltering(e,{samples:512}).prefilter(env)}catch(x){console.warn("light of the room",x)}s.environmentTexture=env;s.environmentIntensity=.62;
  const brdf=B.GetEnvironmentBRDFTexture(s);for(let i=0;i<200&&!brdf.isReady();i++)await new Promise(r=>setTimeout(r,10));
  const ip=s.imageProcessingConfiguration;ip.toneMappingEnabled=true;ip.toneMappingType=2;ip.exposure=1;ip.contrast=1.12;
  const cam=new B.FreeCamera("c",new B.Vector3(0,0,5),s);cam.minZ=.05;cam.maxZ=60;cam.fovMode=0;s.activeCamera=cam;
  const key=new B.DirectionalLight("key",new B.Vector3(.55,-.95,-.6).normalize(),s);key.intensity=3.7;key.diffuse=new B.Color3(1,.975,.94);key.specular=new B.Color3(.34,.335,.32);key.autoUpdateExtends=false;key.autoCalcShadowZBounds=false;key.shadowMinZ=.1;key.shadowMaxZ=9;
  const top=new B.DirectionalLight("top",new B.Vector3(-.02,-1,-.03).normalize(),s);top.intensity=.95;top.diffuse=new B.Color3(.86,.92,1);top.specular=B.Color3.Black();top.autoUpdateExtends=false;top.autoCalcShadowZBounds=false;top.shadowMinZ=.1;top.shadowMaxZ=9;
  const side=new B.DirectionalLight("side",new B.Vector3(-1,-.4,-.45).normalize(),s);side.intensity=.42;side.diffuse=new B.Color3(.90,.95,1);side.specular=new B.Color3(.2,.2,.22);
  for(const [l,d] of [[key,[-.55,.95,.6]],[top,[.02,1,.03]]]){const n=Math.hypot(...d);l.position=new B.Vector3(...d.map(v=>v/n*4.5));l.orthoLeft=l.orthoBottom=-2.7;l.orthoRight=l.orthoTop=2.7}
  // what comes back from the walls and from the one who looks: nothing is ever quite black
  const fill=new B.HemisphericLight("fill",new B.Vector3(0,.55,.83).normalize(),s);fill.intensity=.52;fill.diffuse=new B.Color3(.95,.97,1);fill.groundColor=new B.Color3(.52,.47,.45);fill.specular=B.Color3.Black();
  const shade=(l,S)=>{const G=new B.ShadowGenerator(S,l);G.usePercentageCloserFiltering=true;G.filteringQuality=B.ShadowGenerator.QUALITY_HIGH;G.bias=.0011;G.normalBias=.006;G.darkness=0;G.transparencyShadow=false;G.getShadowMap().refreshRate=1;return G},K=shade(key,1024),T=shade(top,256);
  const mir=new B.MirrorTexture("m",1024,s,true);mir.mirrorPlane=new B.Plane(0,-1,0,0);mir.adaptiveBlurKernel=7;mir.clearColor=new B.Color4(0,0,0,0);
  const dot=(...c)=>{const x=new B.RawTexture(new Uint8Array(c),1,1,5,s,false,false,1);x.wrapU=x.wrapV=1;return x},none=dot(0,0,0,0);Object.assign(Bab,{none,white:dot(255,255,255,255),flat:dot(128,128,255,255),eng:e,scene:s,cam,key,top,side,K,T,mir,cv,list:[]});s.getActiveMeshCandidates=()=>({data:Bab.list,length:Bab.list.length});
  // what the page deletes by hand: our meshes, not only the card's own things
  const dv=g.deleteVertexArray.bind(g),db=g.deleteBuffer.bind(g);g.deleteVertexArray=a=>a&&a.bab?a.bab():dv(a);g.deleteBuffer=b=>b&&b._ours?0:db(b);
  babPlugins(B);Bab.old=Bab.old||{start:Tri.start,texture:Tri.texture,mesh:Tri.mesh,render:Tri.render,table:Tri.table};Object.assign(Tri,babTri);Tri.gl=g;Tri.bad=false;Tri.aniso=g.getExtension("EXT_texture_filter_anisotropic");Tri.models={};Tri.tb=undefined;Tri.wood=null;babWarm();
  cv.addEventListener("webglcontextlost",x=>{x.preventDefault();if(Bab.eng!==e)return;Tri.gl=null;Tri.gen++;Tri.models={};Tri.tex.clear();Tri.tb=undefined;Tri.wood=null;vKitP=null;vMade={};nSleeve=null;cabMade.base=null;Bab.ready=null;Bab.rt=new WeakMap();Bab.mats=new WeakMap();try{e.dispose()}catch(y){}console.warn("3D started over");babReady().then(()=>dispatchEvent(new Event("tri-lost")))});
  return true}
// what Babylon's materials do not know: the groove of a record, the rainbow of a disc, painted corners, the polished table
function babPlugins(B){if(Bab.Plug)return;
  const FN=`float bH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 bHue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}`;
  Bab.Plug=class extends B.MaterialPluginBase{
    constructor(m,k){super(m,"Flex",200,{BGROOVE:false,BDISC:false,BQUICK:false,BTABLE:false,BGLOSS:false});this.k=k;this.disc=k.disc||0;this.ground=null;this.pic=null;this.mg=null;this.smooth=1;this.fl=[0,0,1,1];this.foot=[0,0,1,0];this._enable(true)}
    prepareDefines(d){d.BGROOVE=this.k.groove||false;d.BDISC=this.k.rain||false;d.BQUICK=this.k.quick||false;d.BTABLE=this.k.table||false;d.BGLOSS=this.k.gloss||false}
    prepareDefinesBeforeAttributes(d){const k=this.k;if(k.groove||k.rain||k.quick||k.gloss){d._needUVs=true;d.MAINUV1=true}}
    getClassName(){return "FlexPlugin"}
    getSamplers(a){a.push("bMir","bPic","bMg")}
    getUniforms(){return {ubo:[{name:"bView",size:4,type:"vec4"},{name:"bK",size:4,type:"vec4"},{name:"bB",size:4,type:"vec4"}],fragment:"uniform vec4 bView;uniform vec4 bK;uniform vec4 bB;"}}
    bindForSubMesh(u){u.updateFloat4("bView",...this.fl);u.updateFloat4("bK",this.disc,this.smooth,this.mirror||0,0);u.updateFloat4("bB",...this.foot);if(this.k.table&&this.ground)u.setTexture("bMir",this.ground);if((this.k.quick||this.k.table)&&this.pic)u.setTexture("bPic",this.pic);if(this.k.gloss)u.setTexture("bMg",this.mg)}
    getCustomCode(t){return t!=="fragment"?null:{
      CUSTOM_FRAGMENT_DEFINITIONS:`uniform sampler2D bMir,bPic,bMg;\n${FN}`,
      CUSTOM_FRAGMENT_UPDATE_ALBEDO:`#ifdef BQUICK
vec4 bq=texture2D(bPic,vMainUV1);float bi=step(0.,vMainUV1.x)*step(vMainUV1.x,1.)*step(0.,vMainUV1.y)*step(vMainUV1.y,1.);surfaceAlbedo=mix(surfaceAlbedo,pow(bq.rgb,vec3(2.2)),bq.a*bi);
#endif
#ifdef BTABLE
surfaceAlbedo=pow(texture2D(bPic,vPositionW.xz*vec2(.34,.62)+vec2(.2,.37)).rgb*vec3(.29,.125,.085)*1.12,vec3(2.2));
#endif`,
      // a surface seen from behind is lit as if it faced you; the corners' order says nothing here
      CUSTOM_FRAGMENT_BEFORE_LIGHTS:`if(dot(vNormalW,viewDirectionW)<-.02)normalW=-normalW;`,
      CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:`#ifdef BGLOSS
{vec4 bm=texture2D(bMg,vMainUV1);metallicRoughness.r=bm.r;metallicRoughness.g=clamp(1.-bm.a*bK.y,.06,1.);}
#endif`,
      CUSTOM_FRAGMENT_BEFORE_FOG:`#if defined(BGROOVE)||defined(BDISC)
{vec3 bv=viewDirectionW,bn=normalW;vec2 bq=vMainUV1*2.-1.;float br=length(bq);vec3 b0=normalize(vec3(-.55,.95,.6)),b1=normalize(vec3(1.,.4,.45)),b2=normalize(vec3(.1,.55,-1.));
#ifdef BGROOVE
 vec3 p1=dFdx(vPositionW),p2=dFdy(vPositionW),bG=cross(p2,bn)*dFdx(br)+cross(bn,p1)*dFdy(br),bT=normalize(cross(bn,normalize(bG+1e-9))+1e-6);float w=br*151.,fw=fwidth(w),rn=bH(vec3(floor(w*1.9),3.,7.)),gg=.55;for(int i=0;i<5;i++){float c=64.+float(i)*16.3+3.*sin(float(i)*2.3);gg*=1.-.85*smoothstep(.75+fw,.25,abs(w-c));}
 float ld=smoothstep(145.4,146.4,w)+1.-smoothstep(60.,61.,w),am=mix(gg*(1.1+.9*mix(rn,.5,clamp(fw,0.,1.))+.35*sin(w*.9)+.25*sin(w*.23+1.)),.18,clamp(ld,0.,1.));
 for(int i=0;i<3;i++){vec3 l=i==0?b0:i==1?b1:b2;float nl=max(dot(bn,l),0.),th=dot(bT,normalize(bv+l)),q=max(1.-th*th,0.);finalColor.rgb+=(i==0?vec3(2.9,2.84,2.74):i==1?vec3(.9,.95,1.05):vec3(.3))*(pow(q,190.)*.75+pow(q,26.)*.14)*am*.10*nl;}
#endif
#ifdef BDISC
 vec3 h=normalize(bv+b0);float an=atan(bq.y,bq.x),w=pow(abs(sin(an+dot(bv,vec3(2.1,1.3,.7))*2.6)),18.)+.8*pow(abs(sin(an+1.15+dot(bv,vec3(-1.4,2.,1.1))*2.2)),26.);finalColor.rgb+=bK.x*(bHue(br*1.7+w*.15+dot(h,vec3(1.)))*.55+.45)*w*smoothstep(.36,.42,br)*.9;
#endif
}
#endif
#ifdef BTABLE
{float br=length(vPositionW.xz*vec2(.80,1.)),bf=bB.x>0.?1.:1.-smoothstep(1.15,3.1,br),bo=1.;if(bB.x>0.){vec2 q=vPositionW.xz;q=abs(vec2(q.x*bB.z-q.y*bB.w,q.x*bB.w+q.y*bB.z))-bB.xy;float o=length(max(q,0.))+min(max(q.x,q.y),0.);bo=1.-.62*exp(-max(o,0.)*9.)-.16*exp(-max(o,0.)*2.2);}vec2 bu=(gl_FragCoord.xy-bView.xy)/bView.zw;vec4 bm=texture2D(bMir,bu);float fr=.085+.60*pow(1.-max(dot(normalW,viewDirectionW),0.),3.5);finalColor.rgb=finalColor.rgb*bo*mix(.55,1.,bf)*(1.-bm.a*fr*.7)+bm.rgb*fr*bK.z;finalColor.a=bf;}
#endif`}}}}
// the page's own calls and Babylon share one graphics card: both start from the same plain state
const babClean=()=>{const g=Tri.gl;Bab.eng.wipeCaches(true);g.depthMask(true);g.colorMask(true,true,true,true);g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.CULL_FACE);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.bindVertexArray(null);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)};
const babTri={
  start(){return Bab.scene?Tri.gl:null},
  // edges are smoothed by the card itself here: small pictures twice as fine, big ones a little
  ss:(n,want)=>{const l=Bab.level(),c=GFX.pick()==="custom"?GFX.get().res/150:0,k=n<2.5e5?2:n<1.2e6?1.5:n<2.6e6?1.25:1;if(c)return Math.max(.5,Math.min(2.5,c*k));return l==="low"?Math.min(1,k):l==="medium"?Math.min(1.25,k):want?Math.min(want,k):k},
  texture(img){const g=Tri.gl,e=Bab.eng;const t=Bab.old.texture(img);babClean();e._unpackFlipYCached=null;t._w=img.width||4;t._h=img.height||4;return t},
  mesh(v,ix){const B=BABYLON,m=new B.Mesh("p",Bab.scene);Bab.scene.meshes.pop();m._scene=Bab.scene;const buf=new B.Buffer(Bab.eng,v,true,11);m.setVerticesBuffer(buf.createVertexBuffer("position",0,3));m.setVerticesBuffer(buf.createVertexBuffer("normal",3,3));m.setVerticesBuffer(buf.createVertexBuffer("uv",6,2));m.setVerticesBuffer(buf.createVertexBuffer("color",8,3));m.setIndices(ix,v.length/11);
    m.alwaysSelectAsActiveMesh=true;m.doNotSyncBoundingInfo=true;m.isPickable=false;m.useVertexColors=false;m.hasVertexAlpha=false;m.receiveShadows=true;const more=[];m._more=more;
    const gone=()=>{for(const x of more)x.dispose(true);m.dispose(true)};const raw=buf.getBuffer().underlyingResource;raw._ours=1;return {a:{bab:gone,m},b:raw,e:{_ours:1},n:ix.length,gen:Tri.gen}},
  table(){if(Tri.tb!==undefined)return Tri.tb;Tri.tb=null;const u=/url\("?(data:[^")]+)/.exec(getComputedStyle(document.documentElement).getPropertyValue("--wh")),n=8,v=[-n,0,-n,0,1,0,0,0,1,1,1,n,0,-n,0,1,0,1,0,1,1,1,n,0,n,0,1,0,1,1,1,1,1,-n,0,n,0,1,0,0,1,1,1,1],m={node:"table",mat:triMat({c:[.29,.125,.085,1],s:.62,table:true}),...Tri.mesh(new Float32Array(v),new Uint32Array([0,2,1,0,3,2]))};
    Tri.wood=!u?Promise.resolve():picOf(u[1]).then(i=>{if(i&&Tri.gl){const g=Tri.gl,t=Tri.texture(i);m.mat.T[0]=t}});return Tri.tb=m},
  render(w,h,things,cam,boost=1.25){
    const B=BABYLON,e=Bab.eng,s=Bab.scene,c=Bab.cv;if(!Tri.gl||!s)return null;const W=Math.max(c.width,w),H=Math.max(c.height,h);if(c.width!==W||c.height!==H)e.setSize(W,H);
    const at=cam.at||[0,0,0],cy=Math.cos(cam.yaw||0),sy=Math.sin(cam.yaw||0),cp=Math.cos(cam.pitch||0),sp=Math.sin(cam.pitch||0),d=cam.dist,C=Bab.cam,lv=Bab.by();C.position.set(at[0]+d*sy*cp,at[1]+d*sp,at[2]+d*cy*cp);C.upVector.set(sp*-sy,cp,sp*-cy);C.setTarget(new B.Vector3(...at));C.fov=(cam.fov||24)*Math.PI/180;C.viewport=new B.Viewport(0,1-h/H,w/W,h/H);
    const real=(cam.floor!==undefined||!!cam.real)&&lv!=="low",stand=cam.floor!==undefined,fy=cam.floor||0;s.imageProcessingConfiguration.exposure=boost*.78;
    Bab.frame++;const L=Bab.list;L.length=0;let n=0;const cast=[];
    const put=(p,M,t)=>{let m=p.a.m;if(m._f===Bab.frame){const q=m._more;m=q.find(x=>x._f!==Bab.frame);if(!m){m=p.a.m.clone("p",null,true);s.meshes.pop();q.push(m);m.alwaysSelectAsActiveMesh=true;m.doNotSyncBoundingInfo=true;m.useVertexColors=p.a.m.useVertexColors;m.receiveShadows=true}}m._f=Bab.frame;m.material=babMat(p.mat,m,p.node==="led"&&t&&t.glow!==undefined?t.glow:1);m.freezeWorldMatrix(B.Matrix.FromArray(M));m.visibility=t&&t.fade!==undefined?t.fade:1;m.alphaIndex=n++;m.setEnabled(true);L.push(m);return m};
    let tb=null;if(stand){tb=Tri.table();if(tb){const m=put(tb,Tri.move(0,fy-.001,0));m.alphaIndex=-1;const P=m.material._flex;P.foot=cam.foot||[0,0,1,0];P.fl=[0,H-h,w,h];P.mirror=lv==="low"?0:1;P.ground=lv==="low"?m.material._flex.pic&&Bab.none:Bab.mir}}
    for(const t of things){if(t.hide||t.fade===0)continue;for(const p of t.parts){if(p.gen!==Tri.gen||!p.a||!p.a.m)continue;const M=t.nodes&&t.nodes[p.node]?Tri.mul(t.M||Tri.id(),t.nodes[p.node]):t.M||Tri.id(),m=put(p,M,t);if(p.mat.a<2&&!t.back&&(t.fade===undefined||t.fade>=.5))cast.push(m)}}
    Bab.K.getShadowMap().renderList=real?cast:[];Bab.T.getShadowMap().renderList=real?cast:[];Bab.key.shadowEnabled=Bab.top.shadowEnabled=real;const mi=Bab.mir,on=stand&&tb&&lv!=="low",R=s.customRenderTargets;R.length=0;if(on){mi.mirrorPlane=new B.Plane(0,-1,0,fy);mi.renderList=L.filter(m=>m!==tb.a.m);R.push(mi)}
    babClean();
    // a kind of material seen for the first time needs its programs; a tile asks for them ahead and waits (triSoon), anything else waits here
    // only what is drawn now is asked; every piece, so that all of them start at once
    if(Bab.par){const ask=()=>{let ok=true;for(const m of L)if(!m.isReady(true))ok=false;if(on&&!mi.isReadyForRendering())ok=false;return ok};let ok=ask();if(Bab.dry)return Bab.dry=ok?2:1,c;for(const t=performance.now();!ok&&performance.now()-t<4000;)ok=ask()}
    s.render(false,true);return c}};
// one of our materials as Babylon wants it; made once, and kept in step with what the page changes on it
function babMat(m,mesh,glow){
  const B=BABYLON,s=Bab.scene;let x=Bab.mats.get(m);const sig=[m.a,m.q,m.T[2]?m.mm:0,m.disc>0,m.disc<0,m.table].join();
  if(!x||x.sig!==sig){if(x)x.p.dispose();const p=new B.PBRMaterial("m",s);s.materials.pop();x={p,sig,t:[],w:[]};Bab.mats.set(m,x);p.backFaceCulling=false;p.twoSidedLighting=false;p.depthFunction=513;p.enableSpecularAntiAliasing=true;p.maxSimultaneousLights=4;p.forceIrradianceInFragment=true;p.environmentIntensity=m.table?.24:1;p._flex=new Bab.Plug(p,{groove:m.disc<0,rain:m.disc>0,quick:!!m.q,table:!!m.table,gloss:!!m.T[2]&&m.mm===1,disc:m.disc||0});
    p.transparencyMode=m.a===1?1:m.a>=2||m.table?2:0;if(m.a===3){p.useRadianceOverAlpha=false;p.useSpecularOverAlpha=false}p.metallic=m.m;if(m.T[2]&&m.mm===3){p.metallic=null;p.roughness=null;p.useMicroSurfaceFromReflectivityMapAlpha=true}}
  const p=x.p,wrap=(i,lin)=>{const t=m.T[i]||null,key=t;if(x.t[i]!==key){x.t[i]=key;if(x.w[i]){x.w[i]._texture=null;x.w[i]=null}if(t){let it=Bab.rt.get(t);if(!it){it=Bab.eng.wrapWebGLTexture(t,true,3,t._w||4,t._h||4);it.isReady=true;Bab.rt.set(t,it)}const w=new B.Texture(null,s);s.textures.pop();w._texture=it;w.gammaSpace=!lin;w.uScale=m.st[0];w.vScale=m.st[1];w.uOffset=m.st[2];w.vOffset=m.st[3];w.wrapU=w.wrapV=1;w.hasAlpha=m.a>=1;w.isBlocking=false;x.w[i]=w}}return x.w[i]||null};
  const f=p._flex,a=wrap(0),L=v=>Math.pow(Math.max(0,v),2.2);if(m.q||m.table){f.pic=a||Bab.white;p.albedoTexture=null}else{const b=a||Bab.white;if(p.albedoTexture!==b){p.albedoTexture=b;p.useAlphaFromAlbedoTexture=m.a>=1;if(m.a>=1&&!a)Bab.white.hasAlpha=true}}
  if(m.q){mesh.useVertexColors=true;p.albedoColor.set(1,1,1)}else p.albedoColor.set(Math.max(.004,L(m.c[0])),Math.max(.004,L(m.c[1])),Math.max(.004,L(m.c[2])));p.alpha=m.a>=2?m.c[3]:1;if(m.a===1)p.alphaCutOff=m.cut||.5;
  const n=wrap(1,true)||(m.q||m.table?null:Bab.flat);if(p.bumpTexture!==n)p.bumpTexture=n;const g=wrap(2,m.mm===1);if(m.mm===1){f.mg=g||Bab.white;f.smooth=m.s}else if(m.mm===3&&p.reflectivityTexture!==g)p.reflectivityTexture=g;if(m.mm===3&&g)p.microSurface=Math.min(.94,m.s);else{p.metallic=m.m;p.roughness=Math.min(1,Math.max(.07,1-m.s))}
  const em0=wrap(3),em=em0||Bab.white;if(p.emissiveTexture!==em)p.emissiveTexture=em;if(em0){p.roughness=Math.max(.34,p.roughness||0);p.environmentIntensity=.45;p.directIntensity=.35}{const k=.62*glow;p.emissiveColor.set(m.e[0]*k,m.e[1]*k,m.e[2]*k)};f.disc=m.disc||0;return p}
// the graphics card gets to know each kind of material while nothing else is going on, one at a time
function babWarm(){
  const e=Bab.eng,kinds=[{},{a:3},{a:2},{a:1},{disc:.03},{disc:.95,m:.8},{disc:-1},{q:true}],v=new Float32Array([0,0,0,0,0,1,0,0,1,1,1,.1,0,0,0,0,1,1,0,1,1,1,0,.1,0,0,0,1,0,1,1,1,1]),todo=[];for(const real of [false,true])for(const k of kinds)todo.push([real,k]);
  const idle=window.requestIdleCallback?f=>requestIdleCallback(f,{timeout:1500}):f=>setTimeout(f,120);
  const next=async()=>{if(Bab.eng!==e||!Tri.gl||!todo.length){Bab.warm=!todo.length;return}const [real,k]=todo.shift(),p={node:"w",mat:triMat({...k}),...Tri.mesh(v,new Uint32Array([0,1,2]))};draw=()=>Tri.render(16,16,[{parts:[p]}],{dist:3,real,...(real?{floor:-.1}:{})});await triSoon(draw);if(Bab.eng!==e||!Tri.gl)return;try{draw()}catch(x){}p.a.bab();idle(next)};setTimeout(()=>idle(next),900)}
// a tile's turn comes when the page stands still; false: it is far off by then
let triMoved=0;addEventListener("scroll",()=>{triMoved=performance.now()},{passive:true,capture:true});
async function triCalm(e){for(;;){const left=150-(performance.now()-triMoved);if(left<=0)break;await new Promise(r=>setTimeout(r,left+5))}await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));if(!e.isConnected)return false;const q=e.getBoundingClientRect();return q.bottom>-700&&q.top<innerHeight+700}
// draw(): what will be drawn; comes back once the graphics card is ready for it, without holding up the page
async function triSoon(draw){if(!Bab.on||!Bab.par||!Bab.scene)return;for(let i=0;i<120;i++){Bab.dry=1;let ok=false;try{draw();ok=Bab.dry===2}catch(e){ok=true}finally{Bab.dry=0}if(ok)return;await new Promise(r=>setTimeout(r,25))}}

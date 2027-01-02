// ---- the day outside the video store: where the sun stands now, by this computer's clock and date (summer time
// included), what color it and the sky are, and how that comes in through the front windows
const StoreDay=(()=>{
  const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sm=(a,b,x)=>{const k=cl((x-a)/(b-a));return k*k*(3-2*k)},rad=Math.PI/180;
  // the clock without summer time; which half of the year is moved forward tells the half of the world, too
  function sun(d){
    const y=d.getFullYear(),jan=-new Date(y,0,1).getTimezoneOffset(),jul=-new Date(y,6,1).getTimezoneOffset(),std=Math.min(jan,jul),south=jan>jul,now=-d.getTimezoneOffset(),day=(Date.UTC(y,d.getMonth(),d.getDate())-Date.UTC(y,0,1))/864e5+1;
    const B=2*Math.PI*(day-81)/364,eq=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B),h=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600-(now-std)/60+eq/60,H=(h-12)*15*rad,dec=-23.44*Math.cos(2*Math.PI*(day+10)/365)*rad,la=(south?-36:38)*rad;
    const se=Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H),el=Math.asin(se),east=-Math.cos(dec)*Math.sin(H),north=Math.sin(dec)*Math.cos(la)-Math.cos(dec)*Math.sin(la)*Math.cos(H);
    // the shop looks to where the sun is at noon: that is -z here; morning comes from +x
    return {el:el/rad,d:[east*(south?-1:1),se,(south?-1:1)*north]}}
  // everything that follows from it
  function look(d=new Date()){
    const forced=/^(\d\d?):(\d\d)$/.exec(localStorage.getItem("tf-store-time")||"");if(forced){d=new Date(d);d.setHours(+forced[1],+forced[2],0)}
    const s=sun(d),e=s.el,day=sm(-5,9,e),high=sm(3,32,e),gold=sm(-7,1,e)*(1-sm(6,20,e)),night=1-sm(-10,-2,e);
    const sunC=mix([1.0,.40,.13],[1.0,.93,.82],sm(0,24,e)),str=sm(-.8,10,e)*(.55+.45*high);
    const zen=mix(mix([.006,.010,.026],[.10,.15,.34],sm(-12,1,e)),[.12,.32,.80],sm(0,22,e)),hor=mix(mix([.018,.024,.050],[.95,.42,.20],sm(-11,-1,e)),[.66,.84,1.06],sm(3,20,e));
    // the land outside: light from the whole sky, and from the sun itself
    const sky=mix(mix([.022,.030,.058],[.26,.24,.34],sm(-10,0,e)),[1.35,1.50,1.72],sm(1,20,e));
    return {e,d:s.d,sunC,str,zen,hor,sky,day,night,gold,inside:mix(mix([.012,.016,.030],[.50,.33,.26],sm(-9,1,e)),[.80,.94,1.12],sm(2,20,e))}}
  // how high things stand on the floor, seen from above: what a ray of sun can run into
  function heights(J){const [x0,z0,c,w,h]=J.grid,raw=atob(J.walk),a=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){const free=raw.charCodeAt(i>>3)>>(7-(i&7))&1;a[i*4]=free?0:255;a[i*4+3]=255}return {a,w,h,g:[x0,z0,c*w,c*h]}}
  const glsl=`uniform sampler2D bHt;
float sdH(vec2 p){vec2 u=(p-bGr.xy)/bGr.zw;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return texture2D(bHt,u).r;}
// the sun through the glass: does the ray get out of a window, past the awning, and past what stands in the shop
float sdSun(vec3 p,vec3 n){vec3 l=bSun.xyz;if(l.z>-.02||bSun.w<.005)return 0.;float nl=dot(n,l);if(nl<=0.)return 0.;vec3 q=p+n*.03;float t=(bWn.z-q.z)/l.z;if(t<0.)return 0.;vec3 a=q+l*t;float s=smoothstep(bWn.x,bWn.x+.06,a.x)*smoothstep(bWn.y,bWn.y-.06,a.x)*smoothstep(.55,.62,a.y)*smoothstep(2.90,2.82,a.y);
 float y2=a.y+l.y*((bWn.w-bWn.z)/l.z);s*=smoothstep(3.02,2.90,y2);if(s<.004)return 0.;
 float fx=abs(fract((a.x-bWn.x)/1.84)-.5)*1.84;s*=smoothstep(.92,.86,fx);
 float far=min(t,9.),o=1.;for(int i=1;i<=16;i++){float d=far*float(i)/16.;vec3 r=q+l*d;if(d<.34)continue;if(r.y>1.46||r.z<bWn.z+.95)break;o*=1.-smoothstep(.30,.75,sdH(r.xz))*smoothstep(1.47,1.38,r.y);if(o<.02)break;}
 return s*o*nl;}
// daylight from the whole row of windows, weaker the further in
vec3 sdSky(vec3 p,vec3 n,float open){float dz=max(p.z-bWn.z,.05),x=clamp(p.x,bWn.x,bWn.y);vec3 w=vec3(x,1.75,bWn.z)-p;float d=length(w);w/=d;float c=max(dot(n,w)*.72+.28,0.),f=1.9/(1.+dz*dz*.060)*smoothstep(5.,0.,abs(p.x-x));return bSk.rgb*c*f*open;}
`;
  const far=`vec3 sdFar(vec3 a,vec3 p,vec3 n,float baked,float thin){vec3 l=bSun.xyz;float d=mix(max(dot(n,l),0.)*1.15+.10,.62+.25*dot(n,l),thin),dist=length(p-vEyePosition.xyz);vec3 c=a*baked*(bOut.rgb+bSc.rgb*bSun.w*d*2.0);
 if(bOut.w>.01){float k=0.;vec3 L[4];L[0]=vec3(-11.5,7.6,-6.6);L[1]=vec3(-42.,7.6,-6.6);L[2]=vec3(-26.,7.6,-24.);L[3]=vec3(8.,7.6,-20.);for(int i=0;i<4;i++){vec3 w=L[i]-p;float q=dot(w,w);k+=max(dot(n,w/sqrt(q))*.8+.2,0.)*60./(q+26.);}
  float in_=smoothstep(16.,0.,bWn.z-p.z)*smoothstep(-52.,-36.,p.x)*smoothstep(1.,-14.,p.x)*step(p.z,bWn.z+2.);c+=a*bOut.w*(vec3(1.,.70,.38)*k*.95+vec3(.92,.96,.86)*in_*.42);}
 return mix(c,bHz.rgb,(1.-exp(-dist*.0015))*.8);}
`;
  const SKY_V=`precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 d;void main(){d=position;vec4 p=worldViewProjection*vec4(position,1.);gl_Position=p.xyww;gl_Position.z=p.w*.99999;}`,
  SKY_F=`precision highp float;varying vec3 d;uniform vec3 zen,hor,sc,sd;uniform vec4 k;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return n(p)*.5+n(p*2.03+7.)*.26+n(p*4.1+3.)*.14+n(p*8.3+1.)*.10;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,normalize(sd)),0.);vec3 c=mix(hor,zen,pow(y,.48));c+=sc*(pow(s,7.)*.30*k.z+pow(s,60.)*.45*k.x)*(1.-k.y);c+=sc*smoothstep(.99955,.9998,s)*26.*k.x;
 if(y>.015){vec2 p=v.xz/(y+.16)*1.15+vec2(k.w,0.);float q=fb(p*1.3),m=smoothstep(.56,.84,q)*smoothstep(.015,.20,y);vec3 lit=mix(hor*1.02+.06*(1.-k.y),vec3(1.)*(.95*(1.-k.y)*(1.-k.z*.25)+.012),.62)+sc*k.z*.42;c=mix(c,lit*(.80+.35*(q-.5)),m*.82);}
 if(k.y>.02){vec2 g=vec2(atan(v.z,v.x)*90.,asin(clamp(v.y,-1.,1.))*90.),i=floor(g);float r=h(i);vec2 f=fract(g)-.5-(vec2(h(i+3.),h(i+9.))-.5)*.6;c+=k.y*smoothstep(.10,.0,length(f))*step(.965,r)*(.35+1.2*h(i+21.))*smoothstep(.02,.25,y);vec3 mo=normalize(vec3(.34,.42,-.86));float md=dot(v,mo);c+=k.y*(vec3(.95,.96,1.)*1.5*smoothstep(.99962,.99975,md)*(.72+.28*n(v.xy*240.))+vec3(.20,.24,.36)*pow(max(md,0.),160.)*.35);}
 gl_FragColor=vec4(c,1.);}`;
  // the sky itself, far behind everything
  function dome(B,s){if(!B.Effect.ShadersStore.storeSkyVertexShader){B.Effect.ShadersStore.storeSkyVertexShader=SKY_V;B.Effect.ShadersStore.storeSkyFragmentShader=SKY_F}const M=B.MeshBuilder.CreateBox("sky",{size:130},s),m=new B.ShaderMaterial("sky",s,{vertex:"storeSky",fragment:"storeSky"},{attributes:["position"],uniforms:["worldViewProjection","zen","hor","sc","sd","k"]});m.backFaceCulling=false;m.disableDepthWrite=true;M.material=m;M.isPickable=false;M.alwaysSelectAsActiveMesh=true;M.infiniteDistance=true;M.renderingGroupId=0;M.alphaIndex=-1;return {M,set(L){const V=a=>new B.Vector3(...a);m.setVector3("zen",V(L.zen));m.setVector3("hor",V(L.hor));m.setVector3("sc",V(L.sunC));m.setVector3("sd",V(L.d));m.setVector4("k",new B.Vector4(L.str,L.night,L.gold,(Date.now()/6e5)%50))}}}
  // where the glass is: along the front, from side to side
  const glass=J=>J.emu?[-41.6,-9.7,9.3,8.1]:[-34,-17.2,10.0,9.2];
  return {look,sun,heights,glsl,far,dome,glass}})();

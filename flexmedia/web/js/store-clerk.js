// ---- the clerk of the video store: stands behind the counter, looks up when someone comes, takes the case and scans it
// The person is from Microsoft's Rocketbox library (MIT License), in the store's own uniform.
const StoreClerk={
  async make(X,S,T){
    const {B,s,P,e}=S,[J,buf]=await Promise.all([fetch("/model/clerk.json").then(r=>r.ok?r.json():Promise.reject(Error("no clerk"))),fetch("/model/clerk.bin").then(r=>r.ok?r.arrayBuffer():Promise.reject(Error("no clerk")))]);if(X.dead)return null;
    const at=(C,a)=>new C(buf.slice(a[0],a[0]+a[1])),n=J.v,M=new B.Mesh("clerk",s),d=new B.VertexData(),nor=at(Int8Array,J.nor),N=new Float32Array(n*3);for(let i=0;i<n;i++)for(let k=0;k<3;k++)N[i*3+k]=nor[i*4+k]/127;
    d.positions=at(Float32Array,J.pos);d.normals=N;d.uvs=at(Float32Array,J.uv);d.matricesIndices=Float32Array.from(at(Uint8Array,J.bi));d.matricesWeights=Float32Array.from(at(Uint8Array,J.bw),v=>v/255);
    const parts=J.parts.map(p=>at(Uint16Array,p.i)),all=new Uint32Array(parts.reduce((a,p)=>a+p.length,0));let o=0;const from=parts.map(p=>{const f=o;all.set(p,o);o+=p.length;return f});d.indices=all;d.applyToMesh(M);const L=new Float32Array(n*4).fill(.5);M.setVerticesData("lt",L,false,4);
    M.subMeshes=[];parts.forEach((p,i)=>new B.SubMesh(i,0,n,from[i],p.length,M));
    const pic=async(k,lin)=>{const u=URL.createObjectURL(new Blob([new Uint8Array(buf,...J.pics[k])],{type:"image/webp"}));return new Promise(r=>{const t=new B.Texture(u,s,false,true,B.Texture.TRILINEAR_SAMPLINGMODE,()=>{URL.revokeObjectURL(u);r(t)},()=>r(null));t.gammaSpace=!lin;t.anisotropicFilteringLevel=8;t.wrapU=t.wrapV=0})};
    const [body,head,hair,bn,hn]=await Promise.all([pic("body"),pic("head"),pic("hair"),pic("bodyn",true),pic("headn",true)]);if(X.dead)return null;
    const mat=(name,t,b,k)=>{const q=new B.PBRMaterial(name,s);q.backFaceCulling=false;q.disableLighting=true;q.metallic=0;q.roughness=k.rough;q.environmentIntensity=k.env;q.albedoTexture=t;q.transparencyMode=0;if(b){q.bumpTexture=b;q.invertNormalMapY=false}if(k.hair){t.hasAlpha=true;q.useAlphaFromAlbedoTexture=true;q.transparencyMode=3;q.alphaCutOff=.35}new P(q,{X,nm:true,live:true,skin:!!k.skin,gloss:k.gloss,rough:k.rough,cloth:0});return q};
    const mm=new B.MultiMaterial("clerk",s),of={body:()=>mat("clerk body",body,bn,{gloss:.30,rough:.46,env:.35}),head:()=>mat("clerk head",head,hn,{gloss:.26,rough:.44,env:.22,skin:true}),opacity:()=>mat("clerk hair",hair,null,{gloss:0,rough:.9,env:.05,hair:true})};mm.subMaterials=J.parts.map(p=>of[p.n]());M.material=mm;M.isPickable=false;M.alwaysSelectAsActiveMesh=true;
    const mt=new B.MorphTargetManager(s),face={};for(const m of J.morph){const i=at(Uint16Array,m.i),v=at(Float32Array,m.d),p=Float32Array.from(d.positions);i.forEach((q,k)=>{p[q*3]+=v[k*3];p[q*3+1]+=v[k*3+1];p[q*3+2]+=v[k*3+2]});const t=new B.MorphTarget(m.n,0,s);t.setPositions(p);mt.addTarget(t);face[m.n]=t}mt.enableNormalMorphing=false;M.morphTargetManager=mt;
    const sk=new B.Skeleton("clerk","clerk",s),nb=J.bones.length,par=J.bones.map(b=>b[0]),pos=J.bones.map(b=>new B.Vector3(b[1],b[2],b[3])),one=B.Vector3.One(),mx=J.bones.map(()=>new B.Matrix()),bones=J.bones.map((b,i)=>new B.Bone(J.names[i],sk,b[0]<0?null:sk.bones[b[0]],B.Matrix.Compose(one,new B.Quaternion(b[4],b[5],b[6],b[7]),pos[i])));M.skeleton=sk;
    const clip={};for(const [k,c] of Object.entries(J.clips))clip[k]={n:c.n,s:(c.n-1)/J.fps,q:at(Int16Array,c.q),r:at(Float32Array,c.r)};
    const yaw=T.yaw+Math.PI;M.position.set(T.clerk[0],0,T.clerk[1]);M.rotation.y=yaw;const neck=J.names.indexOf("Bip01 Neck"),hd=J.names.indexOf("Bip01 Head"),eyes=[J.names.indexOf("Bip01 LEye"),J.names.indexOf("Bip01 REye")],chest=J.names.indexOf("Bip01 Spine1");
    // ---- moving
    const Q=Array.from({length:nb},()=>new B.Quaternion()),Gq=Array.from({length:nb},()=>new B.Quaternion()),q1=new B.Quaternion(),q2=new B.Quaternion(),R=new B.Quaternion(),root=new B.Vector3();
    const C={M,play:[{k:"idle",t:0,w:1,loop:true}],next:5,yaw:0,pitch:0,blink:2,smile:0,say:0,met:false};
    C.go=(k,o={})=>{C.play.push({k,t:0,w:0,loop:false,rate:o.rate||1});C.next=9+Math.random()*8};
    const get=(c,t,b,out)=>{const f=Math.min(c.n-1.001,Math.max(0,t*J.fps)),i=Math.floor(f),u=f-i,a=(i*nb+b)*4,z=a+nb*4;q1.set(c.q[a]/32767,c.q[a+1]/32767,c.q[a+2]/32767,c.q[a+3]/32767);q2.set(c.q[z]/32767,c.q[z+1]/32767,c.q[z+2]/32767,c.q[z+3]/32767);B.Quaternion.SlerpToRef(q1,q2,u,out);return [i,u]};
    const tmp=new B.Quaternion(),inv=new B.Quaternion();
    C.step=(dt,eye)=>{
      // too far off, or behind the one who looks: no need to move
      {const x=M.position.x-eye[0],z=M.position.z-eye[2],f=Math.hypot(x,z),l=S.cam.getForwardRay().direction,see=f<4||(x*l.x+z*l.z)/f>.1;M.setEnabled(see);if(!see){C.next-=dt;return}}
      dt=Math.min(.1,dt);C.next-=dt;if(C.next<0&&C.play.length===1)C.go(Math.random()<.5?"look":"breathe");
      for(const p of C.play){p.t+=dt*(p.rate||1);const c=clip[p.k];if(p.loop){p.w=1;if(p.t>c.s)p.t%=c.s}else{const left=c.s-p.t;p.w=Math.max(0,Math.min(1,Math.min(p.t/.35,left/.45)))}}C.play=C.play.filter(p=>p.loop||p.t<clip[p.k].s);
      // how far off the one who looks is
      const dx=eye[0]-M.position.x,dz=eye[2]-M.position.z,far=Math.hypot(dx,dz);let a=(Math.atan2(dx,dz)-yaw)%(2*Math.PI);if(a>Math.PI)a-=2*Math.PI;if(a<-Math.PI)a+=2*Math.PI;const sees=far<5.5&&Math.abs(a)<1.75,ty=sees?Math.max(-1.05,Math.min(1.05,a)):0,tp=sees?Math.max(-.4,Math.min(.35,Math.atan2(eye[1]-1.62,far))):0,f=1-Math.exp(-dt*4.2);
      const busy=C.down>0;C.down=Math.max(0,(C.down||0)-dt);C.yaw+=((busy?0:ty)-C.yaw)*f;C.pitch+=((busy?-.10:tp)-C.pitch)*f;
      if(far<2.6&&sees&&!C.met){C.met=true;C.go("nod");C.talk(1.1);C.hello&&C.hello()}if(far>7)C.met=false;
      const l=C.play;for(let b=0;b<nb;b++){let first=true;for(const p of l){if(!p.w)continue;const c=clip[p.k];get(c,p.t,b,tmp);if(first){Q[b].copyFrom(tmp);first=false}else B.Quaternion.SlerpToRef(Q[b],tmp,p.w*p.w*(3-2*p.w),Q[b])}
        const g=Gq[b];if(par[b]<0)g.copyFrom(Q[b]);else Gq[par[b]].multiplyToRef(Q[b],g);
        const share=b===chest?.12:b===neck?.34:b===hd?.54:0;if(share&&(C.yaw||C.pitch)){B.Quaternion.RotationYawPitchRollToRef(C.yaw*share,-C.pitch*share,0,R);R.multiplyToRef(g,tmp);g.copyFrom(tmp);if(par[b]<0)Q[b].copyFrom(g);else{B.Quaternion.InverseToRef(Gq[par[b]],inv);inv.multiplyToRef(g,Q[b])}}
      }
      const c0=clip[l[0].k],i0=Math.min(c0.n-1,Math.round(l[0].t*J.fps))*3;root.set(c0.r[i0],c0.r[i0+1],c0.r[i0+2]);for(let b=0;b<nb;b++){B.Matrix.ComposeToRef(one,Q[b],par[b]<0?root:pos[b],mx[b]);bones[b].updateMatrix(mx[b],false,true)}
      C.blink-=dt;if(C.blink<-.16)C.blink=2+Math.random()*3.6;face.AU_45_Blink.influence=C.blink<0?Math.sin(Math.PI*Math.min(1,-C.blink/.16)):0;C.smile+=((far<3.2&&sees?.62:.08)-C.smile)*(1-Math.exp(-dt*2));face.HB_07_MouthSmile.influence=C.smile;C.say=Math.max(0,C.say-dt);const t=performance.now()/1000,m=C.say>0?Math.min(1,C.say*5):0;face.AA_VI_10_aa.influence=m*.34*Math.abs(Math.sin(t*9.5)*Math.sin(t*4.1+1));face.AA_VI_13_O.influence=m*.30*Math.abs(Math.sin(t*6.3+2))};
    C.talk=t=>{C.say=t};C.scan=()=>{C.go("work",{rate:1.15});C.down=1.5};return C}
};

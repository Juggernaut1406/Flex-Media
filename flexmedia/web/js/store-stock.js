// ---- what else the video store has: music, games and books. Every visit puts other ones on the shelves.
const StoreStock=(()=>{
  const mix=l=>{const a=l.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  // the boxes as they are, in metres: height, width, depth
  const DVD=[.190,.135,.0150],JEWEL=[.125,.142,.0105],SIZE={"Nintendo Entertainment System":[.178,.127,.021],"Super Nintendo":[.128,.181,.028],"Nintendo 64":[.128,.181,.028],"Game Boy":[.125,.125,.022],"Game Boy Color":[.125,.125,.022],"Game Boy Advance":[.127,.127,.022],"Sega Genesis":[.180,.130,.027],"Sega Game Gear":[.180,.127,.020],"Sega Saturn":[.212,.143,.022],"Sega CD":[.212,.143,.022],"PlayStation":JEWEL,"Sega Dreamcast":JEWEL,"PlayStation 2":DVD,"Nintendo GameCube":DVD,"Xbox":DVD,"Xbox 360":DVD,"Wii":DVD,"PlayStation Portable":[.171,.104,.0145],"PlayStation Vita":[.135,.105,.0135],"Nintendo DS":[.124,.137,.0160],"Nintendo 3DS":[.124,.137,.0140],"Nintendo Switch":[.170,.105,.0110],"Nintendo Switch 2":[.170,.105,.0110]},
    SPINE={"Xbox":"#1c6b1c","Xbox 360":"#5f9f1e","Wii":"#e9ecee","PlayStation 2":"#101114","Nintendo Switch":"#d8101c","Nintendo Switch 2":"#d8101c","PlayStation Vita":"#1f4f9e"},
    MUSIC={vinyl:[.315,.315,.0045],cd:JEWEL,tape:[.109,.070,.0165],"8track":[.136,.102,.0210]},NAME={vinyl:"Vinyl record",cd:"CD",tape:"Cassette","8track":"8-track"};
  const size=it=>it.kind==="game"?SIZE[it.system]||DVD:it.kind==="music"?MUSIC[it.fmt]:it.kind==="book"?cmIsComic(it)?[.258,.168,cmThick(it)<6?.0030:.0160]:[.214,.142,.0240]:null;
  const readable=b=>cmIsComic(b)||/^(epub|txt|html?|fb2|pdf)$/i.test(b.format||"");
  const extra=it=>!!it&&/^(game|music|book)$/.test(it.kind);
  // ---- which shelves are whose: the signs of the shop say it; a shop without them has its walls
  function zones(J){
    const by=re=>{const L=(J.labels||[]).filter(l=>re.test(l.t));return J.bays.filter(b=>L.some(l=>Math.hypot(l.c[0]-b.c[0],l.c[2]-b.c[2])<1.5))},wall=(i,s)=>J.bays.filter(b=>b.f[i]*s>.95),run=l=>{const k=b=>Math.round(Math.atan2(b.f[0],b.f[2])*4),x=b=>b.f[2]*b.c[0]-b.f[0]*b.c[2];return l.sort((a,b)=>k(a)-k(b)||x(a)-x(b))};
    let games=by(/video ?game/i),music=by(/^crime/i),books=by(/documentary/i);const shop=games.length>3&&music.length>3&&books.length>3,left=run(wall(0,1)),right=run(wall(0,-1));
    let top=null;if(shop){games=[...run(games),...left.filter(b=>!games.includes(b))];
      // the aisle with the free side first, its top for the records, and then the wall beside it
      const aisle=run(music),open=aisle.filter(b=>b.f[2]>0),x=Math.max(...aisle.map(b=>b.c[2]))+7;top={bays:[...open,...aisle.filter(b=>b.f[2]<=0)],y:1.392,back:.087,half:.105};music=[...open,...right.filter(b=>b.c[2]<x)]}else{const z=Math.max(...J.bays.map(b=>b.c[2]));games=left;music=right;books=run(J.bays.filter(b=>b.f[2]<-.95&&b.c[2]>z-.6)).slice(0,6)}
    const seen=new Set(),own=l=>l.filter(b=>!seen.has(b)&&seen.add(b));return {top,games:own(games),music:own(music),books:own(shop?run(books):books)}}
  // ---- what goes on them. A group is one thing and how many of it stand side by side
  const many=()=>({high:12,medium:8,low:5})[Bab.on?Bab.level():"medium"]||10;
  function games(n){const by=new Map();for(const g of LIB.games||[])if(SIZE[g.system]){if(!by.has(g.system))by.set(g.system,[]);by.get(g.system).push(g)}const sys=mix([...by.keys()]),out=[];if(!sys.length)return out;const left=new Map(sys.map(s=>[s,mix(by.get(s))]));
    for(let i=0;i<n;i++){let s=sys[i];if(s===undefined){const more=mix(sys.filter(q=>left.get(q).length>=8));s=more[0];if(!s)break}const all=by.get(s),l=left.get(s).splice(0,many());out.push({sign:s.replace(/^Nintendo Entertainment System$/,"NES").replace(/^(Sega|Nintendo) (?!64|DS|3DS|Switch)/,""),items:l.length?l:mix(all).slice(0,many()),spare:left.get(s)})}return out}
  const books=()=>mix((LIB.books||[]).filter(readable));
  // ---- the albums: every one the Music page has shown is remembered, and asked for anew now and then
  const KEY=()=>"tf-mx-stock-"+(typeof mxEx==="string"?mxEx:"all");let known=null,asked=0;
  const albums=()=>{if(known&&known.k===KEY())return known.l;let l=[];try{l=JSON.parse(localStorage.getItem(KEY())||"[]")}catch(e){}known={k:KEY(),l:Array.isArray(l)?l:[]};return known.l};
  function saw(v){if(!v||!v.shelves)return;const l=albums(),have=new Set(l.map(a=>a.id));let n=0;const add=(id,t,by,im,k)=>{if(!id||!im||!t||have.has(id))return;have.add(id);l.push({id,t:String(t),by,im,k});n++};
    for(const s of v.shelves)for(const c of s.cards||[])if(c.k==="album"||c.k==="playlist"){const p=mxPut(c.k,c);add(c.id,p.title,c.k==="album"?p.by:"",p.im,c.k)}const h=v.head||{};for(const t of [...(h.k?[]:v.tracks||[]),...v.shelves.flatMap(s=>s.songs||[])])if(t.al&&t.al[1])add(t.al[1],t.al[0],(t.a||[]).map(a=>a[0]).slice(0,1).join(""),t.im,"album");if(h.k==="album")add(h.id,h.title,(h.by||[]).map(a=>a[0]).join(", "),h.im,"album");
    if(n){while(l.length>600)l.shift();try{localStorage.setItem(KEY(),JSON.stringify(l))}catch(e){}}}
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),ask=u=>fetch(u).then(r=>r.json()).catch(()=>null);
  // the player is started if need be, and its pages with albums are looked through, without touching what plays
  async function ready(ms=15000){const t=performance.now();for(let first=true;performance.now()-t<ms;first=false){const j=await ask("/api/music"+(first?"?launch=1":""));if(j&&j.state==="ready"){dawnUsed=true;if(!$("mx"))dawnNow=j.now||dawnNow;return j.now||{}}if(!j||j.state==="missing"||j.state==="other")return null;await wait(500)}return null}
  async function restock(){if(asked&&performance.now()-asked<6e5||$("mx"))return;asked=performance.now();const now=await ready();if(!now)return;if(typeof mxExSend==="function")mxExSend();mxDo({a:"hello"});const was=now.page;
    for(const p of ["albums","songs","playlists","home","new","history"]){if($("mx"))return;dawnSend("go "+p);for(let i=0,more=5;i<16;i++){await wait(400);const v=await ask("/api/music/view");if(v&&v.page===p&&!v.loading){saw(v);if(v.head&&v.head.more&&more-->0){mxDo({a:"more"});continue}break}}}if(was&&!$("mx"))dawnSend("go "+was)}
  const album=(a,fmt)=>({id:"mx:"+fmt+":"+a.id,kind:"music",fmt,title:a.t,by:a.by,im:a.im,mk:a.k,album:a.id});
  const musicHere=()=>typeof MUSIC_HERE!=="undefined"&&MUSIC_HERE;
  // ---- covers
  const art=async(it,big)=>it.kind==="game"?await picOf(((EBOX[it.system]||{}).disc?"/jewel/front/":"/n64front/")+it.id)||await picOf("/n64front/"+it.id)||await picOf("/poster/"+it.id):it.kind==="music"?(big?await mxArtOf(it):await mxPicOf(it.im)):await picOf("/api/bookcover?path="+escPath(it.path));
  const tone=im=>{const c=document.createElement("canvas");c.width=c.height=8;const y=c.getContext("2d",{willReadFrequently:true});y.drawImage(im,0,0,8,8);const d=y.getImageData(0,0,8,8).data;return [0,1,2].map(k=>{let s=0;for(let i=0;i<64;i++)s+=d[i*4+k];return Math.round(s/64*.55)})};
  // the picture of a front, drawn in millimetres and then laid over the whole face
  function front(x,w,h,it,im,fit){const F=w*.875,[H,W]=size(it).map(v=>v*1000);x.save();x.beginPath();x.rect(0,0,F,h);x.clip();x.scale(F/W,h/H);x.imageSmoothingQuality="high";const t=im?tone(im):[40,44,54],col=`rgb(${t})`;x.fillStyle=col;x.fillRect(0,0,W,H);
    const say=(s,y,f,a=1,b=700)=>{const [l,g]=mxLines(x,s,W*.9,f,`${b} $px "Segoe UI",Arial,sans-serif`,1);x.globalAlpha=a;x.fillStyle="#fff";x.textAlign="left";x.textBaseline="middle";x.font=`${b} ${g}px "Segoe UI",Arial,sans-serif`;x.fillText(l[0]||"",W*.05,y);x.globalAlpha=1};
    if(it.kind!=="music"){if(im)fit(x,im,0,0,W,H);else say(it.title,H/2,W*.10)}
    else if(it.fmt==="vinyl"){if(im)fit(x,im,0,0,W,H);else say(it.title,H/2,24)}
    else if(it.fmt==="cd"){const s=W-H;x.fillStyle="#0c0d0f";x.fillRect(0,0,s,H);x.fillStyle="rgba(255,255,255,.10)";for(let y=3;y<H;y+=3)x.fillRect(2,y,s-4,.9);if(im)fit(x,im,s,0,H,H);else say(it.title,H/2,11)}
    else if(it.fmt==="tape"){if(im)fit(x,im,0,0,W,W);say(it.title,W+(H-W)*.30,8);if(it.by)say(it.by,W+(H-W)*.64,5.4,.85,600)}
    else{const p=H*.715;if(im)fit(x,im,0,0,W,p);say(it.title,p+H*.060,9);if(it.by)say(it.by,p+H*.125,6,.85,600);x.textAlign="right";x.fillStyle="#fff";x.font='900 16px "Arial Black",Arial';x.fillText("8",W*.95,H*.90);x.textAlign="left";x.font='700 4px "Segoe UI",Arial';x.fillText("STEREO TRACK CARTRIDGE",W*.05,H*.93)}
    x.restore();return {t,spine:it.kind==="game"&&SPINE[it.system]||col,name:it.kind==="music"&&it.by?it.by+" \u00b7 "+it.title:it.title}}
  // ---- in words, and what happens when it is paid for
  const kind=it=>it.kind==="game"?it.system:it.kind==="music"?NAME[it.fmt]:cmIsComic(it)?"Comic":"Book";
  const line=it=>it.kind==="game"?[it.year]:it.kind==="music"?[it.by]:[cmDateText(it)];
  const verb=it=>it.kind==="book"?"Read":"Play";
  const bye=it=>it.kind==="game"?"Good pick. Have fun!":it.kind==="music"?"Great album. I\u2019ll put it on!":it.kind==="book"?"Happy reading!":"Enjoy the movie!";
  async function play(it){
    if(it.kind==="game")return playGame(it);
    if(it.kind==="book"){if(/^pdf$/i.test(it.format))return openBookReader(it);let at=0;try{at=JSON.parse(localStorage.getItem("tf-cm-at")||"{}")[it.id]||0}catch(e){}return cmRead(it,at)}
    const now=await ready();if(!now){toast("The music player didn\u2019t start. Try again in a moment.");return}
    await mxPutIn({key:it.mk+":"+it.album,mk:it.mk,title:it.title,by:it.by,im:it.im,fmt:it.fmt,store:true},()=>{mxDo({a:"all",k:it.mk,id:it.album});toast("Playing "+it.title)})}
  return {size,extra,zones,games,books,albums,saw,restock,album,art,front,kind,line,verb,bye,play,mix,many,musicHere,get asked(){return asked}}})();

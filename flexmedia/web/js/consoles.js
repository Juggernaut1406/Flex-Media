// ---- consoles that take over the app: the clock of the handhelds, the blades of the first 360
const BLADES=[["home","home",["home","watchlist"],"#9aa6ab","#566167"],["tv","live tv",["tv"],"#f39019","#b95400"],["games","games",["games"],"#7cc01e","#37770a"],["media","media",["movies","shows","vstore","archive","verticals","gallery","books"],"#3ba0de","#0f5a95"],["music","music",["music","musicvid","audiobooks","podcasts"],"#d5549a","#861c59"],["system","system",["settings"],"#8f7fc8","#4b3c84"]];
var bladeAt=null;
function bladeList(){return BLADES.map(b=>({b,go:b[2].find(k=>k==="settings"||k==="home"||[...document.querySelectorAll("#nav button")].some(n=>n.dataset.view===k))})).filter(x=>x.go)}
function bladeDraw(){
  const H=document.documentElement;if(H.dataset.theme!=="xbox360"){const o=$("blades");if(o)o.remove();delete H.dataset.blade;bladeAt=null;return}
  const L=bladeList();let i=L.findIndex(x=>x.b[2].includes(view));if(i<0)i=Math.max(0,L.findIndex(x=>x.b[0]===bladeAt));
  let box=$("blades");const key=L.map(x=>x.b[0]+x.go).join();
  if(!box||box._key!==key){
    if(box)box.remove();box=document.createElement("div");box.setAttribute("role","navigation");box.id="blades";box._key=key;box.setAttribute("aria-label","Blades");
    box.innerHTML=L.map(({b,go},n)=>`<button data-go360="${go}" aria-label="${b[1]}"><svg class="sh" viewBox="0 0 44 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="bl${n}"><stop offset="0" stop-color="${b[4]}"/><stop offset=".3" stop-color="${b[3]}"/><stop offset=".62" stop-color="${b[3]}"/><stop offset=".8" stop-color="#fff" stop-opacity=".95"/><stop offset=".9" stop-color="#cdd4d6"/><stop offset="1" stop-color="#838d91"/></linearGradient></defs><path fill="${b[3]}" d="M0 0H30V14C30 20 42 20 42 26V74C42 80 30 80 30 86V100H0Z"/><path fill="url(#bl${n})" d="M0 0H30V14C30 20 42 20 42 26V74C42 80 30 80 30 86V100H0Z"/></svg><b>${b[1]}</b></button>`).join("");
    document.body.appendChild(box);box.addEventListener("click",e=>{const t=e.target.closest("button");if(t&&t.dataset.go360!==view)go(t.dataset.go360)})}
  const n=L.length;[...box.children].forEach((e,k)=>{const r=k>i;e.classList.toggle("r",r);e.style.left=r?`calc(100% - ${(n-k)*36+6}px)`:k*36+"px";e.style.zIndex=r?20+k:40-k;if(k===i)e.setAttribute("aria-current","page");else e.removeAttribute("aria-current")});
  H.dataset.blade=L[i].b[0];document.body.style.setProperty("--bl",i+1);document.body.style.setProperty("--br",n-i-1);bladeAt=L[i].b[0];
}
function conBar(){
  const top=document.querySelector(".topbar");if(!top)return;let b=$("conBar");if(!b){b=document.createElement("span");b.id="conBar";b.innerHTML='<time></time><span class="bat" aria-hidden="true"><i></i></span>';top.appendChild(b);
    if(navigator.getBattery)navigator.getBattery().then(x=>{const f=()=>b.style.setProperty("--b",Math.max(.08,x.level));f();x.addEventListener("levelchange",f)}).catch(()=>{})}
  const d=new Date(),psp=document.documentElement.dataset.theme==="psp";b.firstChild.textContent=(psp?`${d.getMonth()+1}/${d.getDate()}  `:"")+d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
}
// these looks keep the big picture inside its own frame, so their own background is seen
function ampFramed(){return ["videostore","neon","vhs"].includes(document.documentElement.dataset.theme)||document.documentElement.dataset.theme in CONSOLE_LOOK}
function ampPlace(){const a=$("amb"),r=document.querySelector(".view.on .reel");if(!a||!r)return;if(ampFramed()){if(a.parentNode!==r)r.prepend(a)}else if(r.contains(a))document.body.appendChild(a)}
function consoleLook(){try{ampPlace();bladeDraw();conUI();conBar();playerLook()}catch(e){console.warn("console look",e)}}
setInterval(()=>{if(/^(psp|vita|switch2?)$/.test(document.documentElement.dataset.theme)&&!document.hidden)conBar()},15000);

"use strict";
const $=i=>document.getElementById(i),mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const S=Object.assign({fs:19,t:"auto",rate:1,voice:"",voice2:"",fr:"tr",fn:"beep",wake:true,names:true,head:false},LS.get("set",{}));
const saveS=()=>{LS.set("set",S);look()};
function look(){const r=document.documentElement;S.t==="auto"?r.removeAttribute("data-t"):r.setAttribute("data-t",S.t);r.style.setProperty("--fs",S.fs+"px");$("rate").textContent=String(S.rate).replace(".",",")+"×"}
// ── хранилище книг ──
const mem=new Map();let dbp;
const db=()=>dbp=dbp||new Promise(r=>{try{const q=indexedDB.open("kniga",1);q.onupgradeneeded=()=>q.result.createObjectStore("b");q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch(e){r(null)}});
const idb=async(m,f)=>{const d=await db();if(!d)return null;return new Promise((ok,no)=>{const t=d.transaction("b",m),q=f(t.objectStore("b"));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error||q.error)})};
const getB=async k=>mem.get(k)||await idb("readonly",s=>s.get(k)).catch(()=>null);
const putB=async(k,v)=>{const d=await db();if(!d){mem.set(k,v);return false}await idb("readwrite",s=>s.put(v,k));return true};
const delB=k=>{mem.delete(k);return idb("readwrite",s=>s.delete(k))};
// ── библиотека ──
let LIB=[],book=null,ed="",ci=0,cur=null; // cur={p,s}: фраза под курсором
const say=(t)=>{const m=$("msg");m.hidden=!t;m.textContent=t||""};
async function loadLib(){if(!LIB.length)try{LIB=await (await fetch("books/index.json")).json();LS.set("lib",LIB)}catch(e){LIB=LS.get("lib",[])}return LIB}
async function showLib(){
  stop();$("read").hidden=true;$("lib").hidden=false;document.title="Читалка";closeSheet();hideNote();
  await loadLib();const box=$("books"),out=[];
  for(const o of LS.get("own",[])){
    const c=mk("section","book");c.append(mk("h2","",o.title),mk("p","",[o.author,"ваш файл, только на этом устройстве"].filter(Boolean).join(" · ")));
    const r=mk("div","row"),b=mk("button","go",LS.get("pos:"+o.id)?"Продолжить":"Читать");b.onclick=()=>open(o.id);r.append(b);
    const x=mk("button","del","✕");x.setAttribute("aria-label","Удалить с устройства");x.onclick=async()=>{if(!confirm("Удалить «"+o.title+"» с этого устройства?"))return;await delB(o.id).catch(()=>{});LS.set("own",LS.get("own",[]).filter(q=>q.id!==o.id));localStorage.removeItem("pos:"+o.id);showLib()};
    c.append(r,x);out.push(c)}
  for(const m of LIB){
    const c=mk("section","book"),pos=LS.get("pos:"+m.id),have=LS.get("have:"+m.id);
    c.append(mk("h2","",m.title),mk("p","",m.author+" · "+m.about+(have===m.v?" · есть на устройстве":" · "+m.size)));
    const r=mk("div","row");
    if(pos){const b=mk("button","go","Продолжить");b.onclick=()=>open(m.id);r.append(b)}
    for(const e of m.eds){const b=mk("button",pos?"":"go",e.label);b.onclick=()=>open(m.id,e.ed);r.append(b)}
    c.append(r);out.push(c)}
  box.replaceChildren(...out)}
$("own").onclick=()=>{$("file").value="";$("file").click()};
$("file").onchange=async()=>{const f=$("file").files[0];if(!f)return;say("Открываю «"+f.name+"»…");
  try{const buf=await f.arrayBuffer();let h=0;const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=Math.max(1,u.length>>14))h=(h*31+u[i])>>>0;
    const id="own-"+h.toString(36)+u.length.toString(36);
    const b=await parseBook(f.name,buf,k=>say("Открываю «"+f.name+"»… "+Math.round(k*100)+"%"));b.id=id;b.own=1;
    let kept=false;try{kept=await putB(id,b)}catch(e){mem.set(id,b)}
    LS.set("own",[{id,title:b.title,author:b.author},...LS.get("own",[]).filter(o=>o.id!==id)]);
    say("");if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
    await open(id);if(!kept)flash("Книга открыта, но сохранить её на устройстве браузер не дал. После закрытия вкладки файл придётся выбрать снова.")}
  catch(e){console.error(e);say(e.message||"Не получилось открыть файл.")}};
async function data(m,e){ // издание: с устройства, иначе из сети
  const k=m.id+"|"+e,h=await getB(k);if(h&&h.v===m.v)return h.d;
  try{const r=await fetch("books/"+m.eds.find(x=>x.ed===e).file+"?v="+m.v);if(!r.ok)throw 0;const d=await r.json();putB(k,{v:m.v,d}).catch(()=>{});return d}
  catch(x){if(h)return h.d;throw Error("Книги ещё нет на устройстве, а сеть не отвечает.")}}
async function open(id,e,at){
  const m=LIB.find(x=>x.id===id);let b;
  try{if(m){const pos=LS.get("pos:"+id);e=m.eds.some(x=>x.ed===e)?e:(pos&&pos.ed)||m.eds[0].ed;say("Загружаю «"+m.title+"»…");b=await data(m,e)}
    else{b=await getB(id);if(!b)throw Error("Этой книги на устройстве больше нет. Откройте файл ещё раз.");e=""}}
  catch(x){if($("lib").hidden)flash(x.message);else say(x.message);return false}
  say("");const same=book&&book.id===id&&!$("read").hidden;
  book=b;ed=e;$("lib").hidden=true;$("read").hidden=false;$("bt").textContent=b.title;document.title=b.title;
  drawEds(m);
  let p=at;if(!p){const all=LS.get("pos:"+id);p=all&&(all.eds?all.eds[e]:null)}
  if(!same&&location.hash.length<2)history.pushState(null,"","#"+id);
  let i=p?book.chapters.findIndex(c=>c.id===p.c):0;if(i<0)i=0;
  show(i,p&&p.p||0,p&&p.s||0);
  if(m)keep(m);return true}
async function keep(m){ // остальные издания той же книги, чтобы переключались без сети
  if(LS.get("have:"+m.id)===m.v)return;
  try{for(const x of m.eds){await data(m,x.ed);const h=await getB(m.id+"|"+x.ed);if(!h||h.v!==m.v)return}LS.set("have:"+m.id,m.v);if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){}}
// ── общий адрес места: акт.сцена.реплика или том.часть.глава.абзац ──
const num=a=>a.split(".").map(x=>x==="e"?5:+x);
const cmp=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++){const d=(a[i]===undefined?-1:a[i])-(b[i]===undefined?-1:b[i]);if(d)return d}return 0};
const addr=(c,p)=>c.p[p]&&c.p[p].a||c.id+"."+p;
function locate(b,a){const t=num(a);let best=null;
  for(const c of b.chapters)for(let p=0;p<c.p.length;p++){const x=num(addr(c,p));if(cmp(x,t)<=0){if(!best||cmp(x,best.x)>0)best={c:c.id,p,s:0,x}}else if(!best||x.slice(0,t.length).join()===t.join()&&best.x.slice(0,t.length).join()!==t.join())best={c:c.id,p,s:0,x}}
  return best}
let back=null;
async function switchEd(e){
  if(e===ed)return;const on=T.on,m=LIB.find(x=>x.id===book.id),pl=place(),a=addr(ch(),pl.p),from={ed,c:ch().id,p:pl.p,s:pl.s};
  if(on)halt();
  let nb;try{nb=await data(m,e)}catch(x){flash(x.message);return}
  let to=locate(nb,a);
  if(back&&back.ed===e&&back.at===a)to=back;
  if(!await open(book.id,e,to))return;
  back=Object.assign(from,{at:addr(ch(),(cur||{p:0}).p)});
  if(on)start()}
function brief(id){closeSheet();if(T.on)stop();open(book.id,"short",{c:id,p:0,s:0})}
function drawEds(m){const n=$("eds");n.replaceChildren();if(m&&m.eds.length>1)for(const e of m.eds){const b=mk("button","",e.label);b.setAttribute("aria-pressed",e.ed===ed);b.onclick=()=>switchEd(e.ed);n.append(b)}}
// ── страница главы ──
const ch=()=>book.chapters[ci];
function fill(el,t){let it=null;for(const x of t.split(/(\uE000\d+\uE001|\uE002|\uE003)/)){if(!x)continue;
  if(x==="\uE002"){it=mk("i");el.append(it);continue}if(x==="\uE003"){it=null;continue}
  const o=it||el;if(x[0]==="\uE000"){const n=+x.slice(1,-1),f=mk("span","fn",String(n+1));f.dataset.n=n;f.setAttribute("role","button");f.setAttribute("aria-label","Сноска "+(n+1));o.append(f)}else o.append(x)}}
let spans=[];
function show(i,p,s,quiet){
  ci=Math.max(0,Math.min(i,book.chapters.length-1));const c=ch(),box=$("text"),out=[];spans=[];hideNote();
  const part=(book.parts||[]).find(x=>x.id===c.part);
  const h=mk("h2","",c.title);if(part&&part.title!==c.title)h.prepend(mk("small","",part.title));if(!(c.p[0]&&c.p[0].k==="h"))out.push(h);
  // перед первой главой части: её пересказ
  if(ed==="full"&&part&&/\.1$/.test(c.id)){const b=mk("button","more","Кратко об этой части");b.onclick=()=>brief(part.id);out.push(b)}
  c.p.forEach((q,pi)=>{const e=mk("p",[q.k||"",q.s.some(x=>x.includes("\n"))?"v":""].join(" ").trim());
    if(q.who){const w=mk("span","who",q.who);if(q.how)w.append(mk("i",""," ("+q.how+")"));e.append(w)}
    q.s.forEach((t,si)=>{const x=mk("span","s");x.dataset.p=pi;x.dataset.s=si;fill(x,t);spans.push(x);e.append(x);
      const nx=q.s[si+1];if(nx!==undefined)e.append(" ")});
    out.push(e);
    if(q.full){const b=mk("button","more","Читать полностью: "+q.lab);b.onclick=()=>{const on=T.on;if(on)halt();open(book.id,"full",{c:q.full,p:0,s:0}).then(k=>k&&on&&start())};out.push(b)}});
  const n=mk("div","nav");if(ci){const b=mk("button","","← "+book.chapters[ci-1].title);b.onclick=()=>jump(ci-1);n.append(b)}
  if(ci<book.chapters.length-1){const b=mk("button","go",book.chapters[ci+1].title+" →");b.onclick=()=>jump(ci+1);n.append(b)}
  out.push(n);box.replaceChildren(...out);
  $("ct").textContent=(part&&part.title!==c.title?part.title+", ":"")+c.title;
  mark(p||0,s||0,p||s?"start":"top");if(!quiet)save()}
function jump(i){const on=T.on;if(on)halt();show(i,0,0);if(on)start()}
const span=(p,s)=>spans.find(x=>+x.dataset.p===p&&+x.dataset.s===s);
let userAt=0;
function mark(p,s,how,from){
  $("text").querySelectorAll(".cur").forEach(x=>x.classList.remove("cur"));cur={p,s};
  $("text").classList.toggle("here",!T.on);
  for(let i=from===undefined?s:from;i<=s;i++){const x=span(p,i);if(x)x.classList.add("cur")}
  const x=span(p,from===undefined?s:from);if(!x)return;
  if(how==="top"){auto=Date.now();scrollTo(0,0);return}
  if(how==="start"){auto=Date.now();x.scrollIntoView({block:"center"});return}
  if(!seen(x)&&Date.now()-userAt>4000){auto=Date.now();x.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}}
let auto=0;
const zone=()=>[$("top").getBoundingClientRect().bottom,$("bar").getBoundingClientRect().top];
const seen=x=>{const r=x.getBoundingClientRect(),[a,b]=zone();return r.bottom>a+8&&r.top<b-8};
// где сейчас читатель: фраза под курсором, если она видна, иначе первая видимая
function place(){if(cur){const x=span(cur.p,cur.s);if(x&&seen(x))return cur}
  const [a]=zone();for(const x of spans)if(x.getBoundingClientRect().top>=a-4)return{p:+x.dataset.p,s:+x.dataset.s};
  return cur||{p:0,s:0}}
function save(){if(!book||$("read").hidden)return;const pl=T.on?cur:place();if(!pl)return;const k="pos:"+book.id,o=LS.get(k,{})||{};
  o.ed=ed;o.eds=o.eds||{};o.eds[ed]={c:ch().id,p:pl.p,s:pl.s};LS.set(k,o);
  const h="#"+[book.id+(ed?":"+ed:""),ch().id,pl.p,pl.s].join("/");if(location.hash!==h)history.replaceState(null,"",h)}
let st=0;addEventListener("scroll",()=>{if(!book||$("read").hidden)return;if(Date.now()-auto>900)userAt=Date.now();clearTimeout(st);st=setTimeout(save,350)},{passive:true});
addEventListener("pagehide",save);
// ── что и каким голосом читать ──
const LAT=/[A-Za-zÀ-ÖØ-öø-ÿŒœ]/g,CYR=/[А-Яа-яЁё]/g,cnt=(t,r)=>(t.match(r)||[]).length;
const clean=t=>t.replace(/\uE000\d+\uE001|[\uE002\uE003\uE004]/g,"").replace(/\s+/g," ").trim();
const pieces=t=>{const o=[];t=t.trim();while(t.length>180){let i=-1;for(const r of [/[;:.!?…]\s/g,/[,—–]\s/g,/\s/g]){let m;while((m=r.exec(t))&&m.index<180)if(m.index>60)i=m.index+1;if(i>0)break}if(i<0)i=180;o.push(t.slice(0,i).trim());t=t.slice(i).trim()}if(t)o.push(t);return o};
function plan(P,notes){
  const out=[],J=P.s.join("\uE004"),F=new Uint8Array(J.length),base=P.k==="q"||P.k==="d"?1:0;
  // длинные цитаты в кавычках (от четырёх слов) и ремарки в скобках
  const st=[];for(let i=0;i<J.length;i++){const c=J[i];
    if(c==="«"||c==="“"&&!st.some(x=>x.c==="„")||c==="„"||c==="("&&book&&book.id==="hamlet")st.push({c,i});
    else if(c==="\""){const o=st.findIndex(x=>x.c==="\"");if(o<0)st.push({c,i});else{mkq(st[o].i,i);st.length=o}}
    else if((c==="»"||c==="”"||c==="“"||c===")")&&st.length){const w=c==="»"?"«":c===")"?"(":c==="”"?"“":"„",o=st.map(x=>x.c).lastIndexOf(w);if(o>=0){if(c===")"||clean(J.slice(st[o].i,i)).split(" ").length>=4)F.fill(1,st[o].i,i+1);st.length=o}}}
  function mkq(a,b){if(clean(J.slice(a,b)).split(" ").length>=4)F.fill(1,a,b+1)}
  const push=(t,v,si,from,x)=>{for(const q of pieces(clean(t)))if(/[0-9A-Za-zÀ-ÿА-Яа-яЁё]/.test(q))out.push(Object.assign({t:q.replace(/^[—–-]\s*/,""),v,si,from:from===undefined?si:from},x))};
  const ru=(t,off,si)=>{let a=0;for(let i=1;i<=t.length;i++)if(i===t.length||F[off+i]!==F[off+a]){push(t.slice(a,i),F[off+a]||base?1:0,si);a=i}};
  if(P.who&&S.names)push(P.who+(P.how?", "+P.how:"")+".",1,0);
  let lat=[];const flush=()=>{for(const l of lat)push(l.t,0,l.si,l.si,{fr:1});lat=[]};
  let off=0;
  P.s.forEach((s,si)=>{const re=/\uE000(\d+)\uE001/g;let a=0,m;
    const seg=(t,o,n)=>{const l=cnt(t,LAT),c=cnt(t,CYR);
      if(l>=3&&l>c*1.5){if(n===null||S.fr!=="tr"){lat.push({t,si});if(n!==null){flush();note(n,si)}}else{const f=lat.length?lat[0].si:si;lat=[];push(notes[n]||"",base,si,f)}return}
      flush();
      if(n===null){ru(t,o,si);return}
      const tail=S.fr==="tr"&&t.match(/[^А-Яа-яЁё]*[A-Za-zÀ-ÿ]{2}[^А-Яа-яЁё]*$/);
      if(tail){ru(t.slice(0,tail.index),o,si);push(notes[n]||"",base,si)}else{ru(t,o,si);note(n,si)}};
    const note=(n,si)=>{if(S.fn!=="off")out.push({n,si,from:si})};
    while((m=re.exec(s))){seg(s.slice(a,m.index),off+a,+m[1]);a=m.index+m[0].length}
    if(clean(s.slice(a)))seg(s.slice(a),off+a,null);
    off+=s.length+1});
  flush();return out}
// ── голос ──
const T={on:false,k:0,q:[],u:null,t:0},syn=window.speechSynthesis;
const voices=()=>syn?syn.getVoices():[];const lang=(v,l)=>v.lang.toLowerCase().replace("_","-").startsWith(l);
function pick(){const r=voices().filter(v=>lang(v,"ru")),a=r.find(v=>v.voiceURI===S.voice)||r.find(v=>v.default)||r.find(v=>v.localService)||r[0]||null;
  const b=S.voice2==="low"?null:r.find(v=>v.voiceURI===S.voice2&&v!==a)||r.find(v=>v!==a&&v.localService)||r.find(v=>v!==a)||null;return{a,b,fr:voices().find(v=>lang(v,"fr")),n:r.length}}
const NOVOICE="На этом устройстве не нашёлся русский голос. Android: Настройки → поиск «синтез речи» → установить русский язык. iPhone: Настройки → Универсальный доступ → Устный контент → Голоса → Русский. Потом закройте читалку и откройте снова.";
function flash(t){$("noteText").textContent=t;$("noteSay").hidden=true;$("note").hidden=false;nn=null}
function start(from){
  if(!syn||typeof SpeechSynthesisUtterance==="undefined"){flash("Этот браузер не умеет читать вслух. Попробуйте Chrome или Safari.");return}
  if(voices().length&&!pick().n){flash(NOVOICE);return}
  const p=from||place();T.on=true;T.fail=0;ui();wake(true);head(true);beepOn();run(p.p,p.s);
  if(T.on&&T.q[0]&&T.q[0].t===undefined)syn.speak(new SpeechSynthesisUtterance(" ")) // айфон разрешает голос только прямо в нажатии
}
const hush=()=>{if(syn.speaking||syn.pending)syn.cancel()};
function run(p,s){hush();clearTimeout(T.t);T.k++;const c=ch();
  if(p>=c.p.length){if(ci>=book.chapters.length-1){stop();flash("Книга закончилась.");return}show(ci+1,0,0,true);p=0;s=0}
  T.p=p;T.q=plan(ch().p[p],ch().notes).filter(x=>x.si>=s);mark(p,s);save();step()}
function step(){
  if(!T.on)return;const k=T.k,x=T.q[0];if(!x){run(T.p+1,0);return}
  T.now=x;mark(T.p,x.si,"",x.from);
  if(x.t===undefined){showNote(x.n);if(S.fn==="read"){T.q.splice(1,0,...pieces(clean(ch().notes[x.n]||"")).map(t=>({t,v:1,si:x.si,from:x.si})));T.q.shift();step();return}
    beep();T.noteAt=Date.now();T.t=setTimeout(()=>{if(k===T.k){T.q.shift();step()}},450);return}
  const gap=T.v!==undefined&&T.v!==x.v&&x.v?300:0;T.v=x.v;
  const go=()=>{if(k===T.k)utter(x,k,()=>{T.q.shift();save();step()})};gap?T.t=setTimeout(go,gap):go()}
function utter(x,k,done){
  const v=pick(),u=new SpeechSynthesisUtterance(x.t);T.u=u;let started=false,over=false;
  u.lang="ru-RU";u.rate=S.rate;const w=x.fr?v.fr:x.v&&v.b||v.a;if(w){u.voice=w;u.lang=w.lang}if(x.fr&&!v.fr)u.lang="fr-FR";
  if(x.v&&!v.b)u.pitch=.6;
  const fin=()=>{if(over||k!==T.k)return;over=true;clearTimeout(T.t);T.fail=0;done()};
  u.onstart=()=>{started=true};u.onend=fin;
  u.onerror=e=>{if(over||k!==T.k)return;const r=e.error;if(r==="interrupted"||r==="canceled"){if(document.hidden)return;}
    over=true;clearTimeout(T.t);
    if(x.fr&&/unavailable|failed/.test(r)){done();return}
    if(++T.fail<3&&!/not-allowed|unavailable/.test(r)){T.t=setTimeout(()=>k===T.k&&utter(x,k,done),400);return}
    stop();flash(r==="not-allowed"?"Браузер не дал включить голос. Нажмите «Слушать» ещё раз.":/unavailable/.test(r)?NOVOICE:"Голос устройства отказал ("+r+"). Нажмите «Слушать» ещё раз.")};
  syn.speak(u);if(syn.paused)syn.resume();
  // телефон иногда не сообщает о конце фразы: проверяем сами
  const t0=Date.now(),lim=5000+x.t.length*160/S.rate;const dog=()=>{if(over||k!==T.k)return;const e=Date.now()-t0;
    if(!document.hidden){if(!syn.speaking&&!syn.pending&&e>1500&&(started||e>5000)){if(started){fin();return}over=true;syn.cancel();if(++T.fail<3){T.t=setTimeout(()=>k===T.k&&utter(x,k,done),300);return}stop();flash(voices().length?"Голос не начал читать. Нажмите «Слушать» ещё раз.":NOVOICE);return}
      if(e>lim*2){fin();return}}
    T.t=setTimeout(dog,700)};T.t=setTimeout(dog,1500)}
function halt(){T.on=false;T.k++;clearTimeout(T.t);if(syn)syn.cancel();T.v=undefined}
function stop(){if(!T.on)return;halt();ui();wake(false);head(false);if(cur){userAt=0;mark(cur.p,cur.s,"",cur.s)}save()}
const ui=()=>{$("play").textContent=T.on?"❚❚ Остановить":"▶ Слушать";$("text").classList.toggle("here",!T.on)};
const toggle=()=>T.on?stop():start();
function move(d){const i=spans.findIndex(x=>cur&&+x.dataset.p===cur.p&&+x.dataset.s===cur.s),pl=T.on?i:(()=>{const q=place();return spans.findIndex(x=>+x.dataset.p===q.p&&+x.dataset.s===q.s)})();
  let n=pl+d;
  if(n<0){if(!ci)n=0;else{const on=T.on;if(on)halt();show(ci-1,0,0,true);const z=spans[spans.length-1];mark(+z.dataset.p,+z.dataset.s,"start");save();if(on)start(cur);return}}
  if(n>=spans.length){if(ci<book.chapters.length-1)jump(ci+1);return}
  const x=spans[n],p=+x.dataset.p,s=+x.dataset.s;userAt=0;if(T.on)run(p,s);else{mark(p,s,"start");flashCur();save()}}
function flashCur(){$("text").classList.remove("here");setTimeout(()=>{if(!T.on)$("text").classList.add("here")},700)}
$("play").onclick=toggle;$("prev").onclick=()=>move(-1);$("next").onclick=()=>move(1);
const RATES=[.8,1,1.2,1.4,1.6,1.8,2];$("rate").onclick=()=>{S.rate=RATES[(RATES.indexOf(S.rate)+1)%RATES.length]||1;saveS();if(T.on)again()};
const again=()=>{const n=T.now;T.k++;syn.cancel();clearTimeout(T.t);T.q=plan(ch().p[T.p],ch().notes).filter(x=>x.si>=(n?n.si:0));step()};
document.addEventListener("visibilitychange",()=>{if(document.hidden){save();return}if(T.on){wake(true);if(syn&&!syn.speaking)again()}});
// нажатие на текст: сноска; пока идёт голос, перенос голоса на фразу
$("text").onclick=e=>{const f=e.target.closest(".fn");if(f){showNote(+f.dataset.n);return}
  const x=e.target.closest(".s");if(!x||String(getSelection()))return;
  if(T.on){userAt=0;run(+x.dataset.p,+x.dataset.s)}else if(!$("note").hidden)hideNote()};
// ── сноски ──
let nn=null,nt=0;
function showNote(n){nn=n;$("noteText").textContent=ch().notes[n]||"";$("noteSay").hidden=false;$("note").hidden=false;clearTimeout(nt);if(T.on)nt=setTimeout(hideNote,12000)}
function hideNote(){$("note").hidden=true;nn=null;clearTimeout(nt)}
function readNote(){if(nn===null||!syn)return;const t=ch().notes[nn]||"",on=T.on,now=T.now;clearTimeout(nt);
  if(!on){if(voices().length&&!pick().n){flash(NOVOICE);return}syn.cancel()}
  T.k++;syn.cancel();clearTimeout(T.t);const k=T.k,q=pieces(clean(t));T.fail=0;
  const go=()=>{if(k!==T.k)return;const x=q.shift();if(x)utter({t:x,v:1},k,go);else{hideNote();if(on){if(T.q[0]===now&&now&&now.t===undefined)T.q.shift();step()}}};go()}
$("noteSay").onclick=readNote;$("noteX").onclick=hideNote;
let ac=null;function beepOn(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==="suspended")ac.resume()}catch(e){}}
function beep(){if(!ac)return;try{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.value=1046;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.25,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.28);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.3)}catch(e){}}
// ── экран не гаснет; кнопка наушников ──
let wl=null;async function wake(on){try{if(on&&S.wake&&navigator.wakeLock){if(!wl||wl.released)wl=await navigator.wakeLock.request("screen");if(!T.on){wl.release();wl=null}}else if(!on&&wl){wl.release();wl=null}}catch(e){}}
let au=null;function head(on){ // кнопка приходит странице, только когда та играет звук, поэтому играем тишину
  if(!S.head||!navigator.mediaSession)return;const ms=navigator.mediaSession;
  try{if(!au){const n=8000,b=new Uint8Array(44+n),d=new DataView(b.buffer),w=(o,s)=>[...s].forEach((c,i)=>b[o+i]=c.charCodeAt(0));w(0,"RIFF");d.setUint32(4,36+n,true);w(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,8000,true);d.setUint16(32,1,true);d.setUint16(34,8,true);w(36,"data");d.setUint32(40,n,true);b.fill(128,44);
      au=new Audio(URL.createObjectURL(new Blob([b],{type:"audio/wav"})));au.loop=true}
    const press=()=>{if(T.on&&nn!==null&&Date.now()-(T.noteAt||0)<8000)readNote();else toggle();ms.playbackState=T.on?"playing":"paused"};
    if(on){au.play().catch(()=>{});ms.metadata=new MediaMetadata({title:book.title,artist:book.author});for(const a of["play","pause"])ms.setActionHandler(a,press);ms.setActionHandler("nexttrack",()=>move(1));ms.setActionHandler("previoustrack",()=>move(-1))}
    ms.playbackState=on?"playing":"paused"}catch(e){}}
// ── листы: оглавление и настройки ──
function sheet(...x){const c=mk("button","shut","✕");c.setAttribute("aria-label","Закрыть");c.onclick=closeSheet;$("sheetIn").replaceChildren(c,...x);$("sheet").hidden=false;c.focus()}
function closeSheet(){$("sheet").hidden=true}
$("sheet").onclick=e=>{if(e.target===$("sheet"))closeSheet()};
$("toc").onclick=()=>{const out=[mk("h3","","Оглавление")],parts=book.parts&&book.parts.length?book.parts:[{id:undefined,title:""}],m=LIB.find(x=>x.id===book.id),sh=m&&m.eds.some(e=>e.ed==="short")&&ed==="full";
  for(const q of parts){const cs=book.chapters.map((c,i)=>[c,i]).filter(([c])=>c.part===q.id);if(!cs.length)continue;
    const many=cs.length>1&&/^(Глава|Сцена|Явление) \S+$/.test(cs[0][0].title);if(q.title&&(many||cs.length>1))out.push(mk("h3","",q.title));
    if(sh){const b=mk("button","more","Кратко об этой части");b.onclick=()=>brief(q.id);out.push(b)}
    const g=mk("div",many?"chs":"chl");for(const [c,i] of cs){const b=mk("button","",many?c.title.split(" ")[1]:c.title);if(many)b.setAttribute("aria-label",c.title);if(i===ci)b.setAttribute("aria-current","true");b.onclick=()=>{closeSheet();jump(i)};g.append(b)}out.push(g)}
  sheet(...out);const a=$("sheetIn").querySelector("[aria-current]");if(a)a.scrollIntoView({block:"center"})};
$("aa").onclick=()=>{const v=voices().filter(x=>lang(x,"ru")),row=(t,h,c)=>{const l=mk("label","set"),s=mk("span","",t);if(h)s.append(mk("small","",h));l.append(s,c);return l};
  const sel=(k,o)=>{const e=mk("select");for(const [a,b] of o){const q=mk("option","",b);q.value=a;e.append(q)}e.value=S[k];if(e.selectedIndex<0)e.selectedIndex=0;e.onchange=()=>{S[k]=e.value;saveS();if(T.on)again()};return e};
  const box=k=>{const e=mk("input");e.type="checkbox";e.checked=!!S[k];e.onchange=()=>{S[k]=e.checked;saveS()};return e};
  const f=mk("span","row"),mi=mk("button","","А−"),pl=mk("button","","А+");mi.onclick=()=>{S.fs=Math.max(14,S.fs-2);saveS()};pl.onclick=()=>{S.fs=Math.min(36,S.fs+2);saveS()};f.append(mi,pl);
  const out=[mk("h3","","Настройки"),row("Размер букв","",f)];const th=sel("t",[["auto","Как в телефоне"],["light","Светлая"],["dark","Тёмная"]]);out.push(row("Тема","",th));
  if(v.length){out.push(row("Голос","",sel("voice",[["","Сам выберу"],...v.map(x=>[x.voiceURI,x.name])])),
    row("Голос для цитат","Если русский голос один, цитаты читаются им же, но ниже",sel("voice2",[["","Другой, если есть"],["low","Тот же, ниже"],...v.map(x=>[x.voiceURI,x.name])])))}
  else out.push(mk("p","",voices().length?NOVOICE:"Список голосов браузер пока не дал."));
  out.push(row("Сноски","",sel("fn",[["beep","Короткий звук"],["read","Читать сразу"],["off","Молча пропускать"]])),
    row("Французский текст","В «Войне и мире»",sel("fr",[["tr","Читать перевод из сноски"],["fr","Читать по-французски"]])),
    row("Называть, кто говорит","В пьесах",box("names")),row("Не гасить экран, пока читает","",box("wake")),
    row("Кнопка наушников (проба)","Остановить и продолжить; сразу после звука сноски прочитает её. На настоящем телефоне не проверено",box("head")));
  sheet(...out)};
$("back").onclick=()=>{save();book&&history.pushState(null,"",location.pathname);showLib()};
addEventListener("keydown",e=>{if(e.key==="Escape"){closeSheet();hideNote();return}if($("read").hidden||!$("sheet").hidden||/^(SELECT|INPUT|BUTTON)$/.test(document.activeElement.tagName)&&e.key===" ")return;
  if(e.key===" "){e.preventDefault();toggle()}else if(e.key==="ArrowRight")move(1);else if(e.key==="ArrowLeft")move(-1)});
async function route(){const h=decodeURIComponent(location.hash.slice(1));if(!h){await showLib();return}
  const [i,c,p,s]=h.split("/"),[id,e]=i.split(":");await loadLib();
  if(book&&!$("read").hidden&&book.id===id&&(!c||c===ch().id&&(e||"")===ed))return;
  if(!await open(id,e,c?{c,p:+p||0,s:+s||0}:null)){const t=$("msg").textContent;await showLib();say(t)}}
addEventListener("popstate",route);
look();if(syn){voices();syn.onvoiceschanged=()=>{};syn.cancel()}
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
const ready=route();

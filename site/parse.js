// fb2 и epub разбираются здесь, в браузере. Файл никуда не отправляется.
(function(G){"use strict";
const {splitSentences}=G;
const MAXP=500;
async function inflate(u8){
  if(typeof DecompressionStream==="undefined")throw Error("Этот браузер слишком старый: он не умеет распаковывать epub. Обновите его или откройте fb2 без архива.");
  const r=new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw")));
  return new Uint8Array(await r.arrayBuffer())}
function zip(buf){
  const d=new DataView(buf),n=buf.byteLength;let e=-1;
  for(let i=n-22;i>=0&&i>n-66000;i--)if(d.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw Error("Архив повреждён: не нашёл оглавление zip.");
  const cnt=d.getUint16(e+10,true);let o=d.getUint32(e+16,true);const F=new Map(),td=new TextDecoder();
  for(let i=0;i<cnt&&d.getUint32(o,true)===0x02014b50;i++){
    const m=d.getUint16(o+10,true),cs=d.getUint32(o+20,true),nl=d.getUint16(o+28,true),xl=d.getUint16(o+30,true),cl=d.getUint16(o+32,true),lo=d.getUint32(o+42,true);
    F.set(td.decode(new Uint8Array(buf,o+46,nl)),{m,cs,lo});o+=46+nl+xl+cl}
  return{names:[...F.keys()],async read(name){const f=F.get(name);if(!f)return null;
    const s=f.lo+30+d.getUint16(f.lo+26,true)+d.getUint16(f.lo+28,true),u=new Uint8Array(buf,s,f.cs);
    if(f.m===0)return u;if(f.m===8)return inflate(u);throw Error("Неизвестное сжатие в архиве.")}}}
function decode(u8){
  const head=new TextDecoder("latin1").decode(u8.subarray(0,300));
  let enc=(head.match(/encoding=["']([\w-]+)["']/i)||[])[1]||"utf-8";
  if(u8[0]===0xFF&&u8[1]===0xFE)enc="utf-16le";if(u8[0]===0xFE&&u8[1]===0xFF)enc="utf-16be";
  let t;try{t=new TextDecoder(enc).decode(u8)}catch(e){t=new TextDecoder().decode(u8)}
  return t.replace(/^\uFEFF/,"")}
const xml=(t,type)=>{const d=new DOMParser().parseFromString(t,type||"application/xml");return d.getElementsByTagName("parsererror").length?null:d};
const ln=e=>(e.localName||e.nodeName).toLowerCase().replace(/^.*:/,"");
const kids=(e,n)=>[...e.children].filter(x=>ln(x)===n);
const find=(e,n)=>[...e.getElementsByTagName("*")].filter(x=>ln(x)===n);
const attr=(e,n)=>{for(const a of e.attributes)if(a.name.toLowerCase().replace(/^.*:/,"")===n)return a.value;return null};
const norm=t=>t.replace(/\u00ad/g,"").replace(/[ \t\r\u00a0]+/g," ").replace(/ ?\n ?/g,"\n").trim();
// собирает главы: абзацы, сноски, цитаты
function maker(){
  const chs=[];let ch=null;
  const open=(title,part)=>{ch={id:String(chs.length+1),title:title||"",p:[],notes:[]};if(part)ch.part=part;chs.push(ch);return ch};
  return{chs,open,get ch(){return ch||open("")},
    add(t,k){t=norm(t);if(!t.replace(/[\s\uE000-\uE003]/g,""))return;
      if(ch&&ch.p.length>=MAXP&&k!=="h"){const m=ch.title.match(/^(.*?)(?: · (\d+))?$/);open(m[1]+" · "+((+m[2]||1)+1),ch.part)}
      if(!ch)open("");
      const all=/^[«"“(—\s]*\uE002([^\uE003]*)\uE003[\s.!?…»"”)]*$/.test(t);
      const o={s:splitSentences(t)};if(k)o.k=k;else if(all&&t.length>40)o.k="q";ch.p.push(o)},
    note(t){t=norm(t).replace(/^[\[(]?\d+[\])]?[.\s]+(?=\S)/,"").slice(0,6000);this.ch.notes.push(t);return"\uE000"+(this.ch.notes.length-1)+"\uE001"},
    done(){return chs.filter(c=>c.p.length).map((c,i)=>{c.id=String(i+1);if(!c.title){const f=c.p[0].s[0].replace(/[\uE000-\uE003]\d*/g,"");c.title=f.length>50?f.slice(0,48)+"…":f}return c})}}}
// ── fb2 ──
function fb2(t){
  let d=xml(t);if(!d){d=xml(t.replace(/&(?!#?\w+;)/g,"&amp;").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,""))}
  if(!d){d=new DOMParser().parseFromString(t,"text/html")}
  const ti=find(d,"title-info")[0],tx=(e,n)=>{const x=e&&find(e,n)[0];return x?x.textContent.replace(/\s+/g," ").trim():""};
  const au=ti?find(ti,"author")[0]:null,title=tx(ti,"book-title")||"Без названия",author=au?[tx(au,"first-name"),tx(au,"last-name")].filter(Boolean).join(" "):"";
  const bodies=find(d,"body");if(!bodies.length)throw Error("В файле нет текста книги.");
  const ids={};bodies.slice(1).forEach(b=>find(b,"section").forEach(s=>{const id=attr(s,"id");if(id)ids[id]=s}));
  const M=maker();
  const inl=e=>{let o="";for(const x of e.childNodes){
    if(x.nodeType===3||x.nodeType===4){o+=x.data.replace(/\s+/g," ");continue}if(x.nodeType!==1)continue;
    const n=ln(x);
    if(n==="a"){const h=(attr(x,"href")||"").replace(/^#/,"");
      if(ids[h]){const s=ids[h];o+=M.note([...s.children].filter(c=>ln(c)!=="title").map(c=>c.textContent.replace(/\s+/g," ").trim()).join("\n"));continue}}
    if(n==="emphasis"){const q=inl(x);o+=/\uE002/.test(q)||!q.trim()?q:"\uE002"+q+"\uE003";continue}
    if(n==="image"||n==="binary")continue;
    o+=inl(x)}return o};
  const block=(e,q)=>{for(const x of e.children){const n=ln(x);
    if(n==="section"){sect(x);continue}
    if(n==="title"){M.add([...x.children].map(p=>p.textContent.trim()).filter(Boolean).join(". "),"h");continue}
    if(n==="cite"||n==="epigraph"||n==="annotation"){block(x,1);continue}
    if(n==="poem"){block(x,q);continue}
    if(n==="stanza"){M.add(find(x,"v").map(inl).join("\n"),"q");continue}
    if(n==="subtitle"){M.add(inl(x),"h");continue}
    if(n==="table"){find(x,"tr").forEach(r=>M.add([...r.children].map(c=>inl(c).trim()).join("; ")));continue}
    if(n==="p"||n==="v"||n==="text-author"||n==="date")M.add(inl(x),q?"q":"")}};
  const sect=s=>{const tt=kids(s,"title")[0],subs=kids(s,"section");
    const name=tt?[...tt.children].map(p=>p.textContent.replace(/\s+/g," ").trim()).filter(Boolean).join(". "):"";
    if(name||!M.chs.length||M.ch.p.length>60)M.open(name);
    block(s)};
  const b=bodies[0];kids(b,"section").length?block(b):(M.open(title),block(b));
  return{title,author,chapters:M.done()}}
// ── epub ──
async function epub(z,step){
  const T=async n=>{const u=await z.read(n);return u?decode(u):null};
  const c=xml(await T("META-INF/container.xml")||"");
  let opf=c&&find(c,"rootfile")[0]?attr(find(c,"rootfile")[0],"full-path"):z.names.find(n=>/\.opf$/i.test(n));
  const o=xml(await T(opf)||"");if(!o)throw Error("Не разобрал описание книги внутри epub.");
  if(z.names.includes("META-INF/encryption.xml")&&/adept|content|rights/i.test(await T("META-INF/encryption.xml"))&&z.names.some(n=>/rights\.xml$/.test(n)))throw Error("Книга защищена (DRM), открыть её нельзя.");
  const base=opf.includes("/")?opf.slice(0,opf.lastIndexOf("/")+1):"";
  const res=(b,h)=>{let p=(b+decodeURIComponent(h.split("#")[0])).split("/"),r=[];for(const x of p){if(x==="..")r.pop();else if(x&&x!==".")r.push(x)}return r.join("/")};
  const tx=n=>{const x=find(o,n)[0];return x?x.textContent.replace(/\s+/g," ").trim():""};
  const man={};find(o,"item").forEach(i=>{man[attr(i,"id")]={h:res(base,attr(i,"href")||""),t:attr(i,"media-type")||"",p:attr(i,"properties")||""}});
  const spine=find(o,"itemref").map(i=>man[attr(i,"idref")]).filter(Boolean);
  // оглавление
  const toc={};const nav=Object.values(man).find(m=>/\bnav\b/.test(m.p)),ncx=Object.values(man).find(m=>/ncx/.test(m.t));
  if(ncx){const d=xml(await T(ncx.h)||""),b=ncx.h.slice(0,ncx.h.lastIndexOf("/")+1);if(d)find(d,"navpoint").forEach(n=>{const s=find(n,"content")[0],l=find(n,"text")[0];if(s&&l){const k=res(b,attr(s,"src")||"");toc[k]=toc[k]||l.textContent.replace(/\s+/g," ").trim()}})}
  else if(nav){const d=new DOMParser().parseFromString(await T(nav.h)||"","text/html"),b=nav.h.slice(0,nav.h.lastIndexOf("/")+1);d.querySelectorAll("nav a[href]").forEach(a=>{const k=res(b,a.getAttribute("href"));toc[k]=toc[k]||a.textContent.replace(/\s+/g," ").trim()})}
  // стили: классы с отступом слева или курсивом считаются цитатой
  const ind=new Set(),ital=new Set();
  for(const m of Object.values(man))if(/css/.test(m.t)){const s=await T(m.h)||"";
    for(const r of s.replace(/\/\*[\s\S]*?\*\//g,"").matchAll(/([^{}]+)\{([^}]*)\}/g)){
      const cl=[...r[1].matchAll(/\.([\w-]+)/g)].map(x=>x[1]);if(!cl.length)continue;
      const l=r[2].match(/margin-left\s*:\s*([\d.]+)(em|px|pt|%|rem)/i)||r[2].match(/margin\s*:\s*\S+\s+\S+\s+\S+\s+([\d.]+)(em|px|pt|%|rem)/i);
      if(l&&+l[1]>=({em:1,rem:1,"%":3,px:12,pt:9})[l[2].toLowerCase()])cl.forEach(x=>ind.add(x));
      if(/font-style\s*:\s*(italic|oblique)/i.test(r[2]))cl.forEach(x=>ital.add(x))}}
  const docs={};const doc=async n=>{if(!(n in docs)){const t=await T(n);docs[n]=t?new DOMParser().parseFromString(t.replace(/<(title|script|style|a|span|div|p|i|b|em|sup)((?:\s[^<>]*)?)\/>/gi,"<$1$2></$1>"),"text/html"):null}return docs[n]};
  // сноски заранее: ссылка → текст
  const isRef=a=>{const h=a.getAttribute("href")||"";if(!h.includes("#"))return false;const t=a.textContent.trim();
    return /noteref/.test(a.getAttribute("epub:type")||"")||/^[\[({]?(\d{1,4}|[*†‡]+)[\])}]?$/.test(t)};
  const M=maker(),BL=/^(P|DIV|H[1-6]|LI|DD|DT|UL|OL|DL|BLOCKQUOTE|SECTION|ARTICLE|ASIDE|FIGURE|FIGCAPTION|TABLE|TBODY|THEAD|TR|TD|TH|PRE|HEADER|FOOTER|MAIN|NAV|HR|CENTER|BODY)$/;
  const has=(e,S)=>[...e.classList].some(c=>S.has(c));
  let k=0;
  for(const it of spine){
    if(step)step(++k/spine.length);if(k%4===0)await new Promise(r=>setTimeout(r));
    const d=await doc(it.h);if(!d||!d.body)continue;if(/\bnav\b/.test(it.p))continue;
    const b=it.h.slice(0,it.h.lastIndexOf("/")+1),notes=new Map();
    for(const a of d.querySelectorAll("a[href]"))if(isRef(a)){
      const bl=a.closest("p,li,div,td,dd,aside");if(bl&&bl.textContent.trim().startsWith(a.textContent.trim()))continue; // обратная ссылка из самой сноски
      const [f,id]=a.getAttribute("href").split("#"),td=f?await doc(res(b,f)):d;let t=null;try{t=td&&td.getElementById(decodeURIComponent(id))}catch(e){}
      if(!t)continue;if(!t.textContent.trim()||!BL.test(t.tagName))t=t.closest("p,li,dd,aside,div")||t;
      let s=t.textContent.replace(/\s+/g," ").trim();
      if(/^[\[(]?[\d*]+[\])]?\.?$/.test(s)&&t.nextElementSibling)s+=" "+t.nextElementSibling.textContent.replace(/\s+/g," ").trim();
      if(s&&s.length<20000)notes.set(a,s)}
    const inl=e=>{let o="";for(const x of e.childNodes){
      if(x.nodeType===3){o+=x.data.replace(/\s+/g," ");continue}if(x.nodeType!==1)continue;
      if(notes.has(x)){o+=M.note(notes.get(x));continue}
      if(x.tagName==="BR"){o+="\n";continue}if(/^(SCRIPT|STYLE|IMG|SVG|IFRAME|OBJECT)$/i.test(x.tagName))continue;
      const q=inl(x);if((/^(I|EM|CITE)$/.test(x.tagName)||has(x,ital))&&q.trim()&&!/\uE002/.test(q))o+="\uE002"+q+"\uE003";else o+=q}return o};
    let first=true;
    const start=t=>{if(first){first=false;M.open(t||toc[it.h]||"")}};
    const walk=(e,q)=>{
      let buf="";const flush=()=>{if(buf.trim()){start();M.add(buf,q?"q":"")}buf=""};
      for(const x of e.childNodes){
        if(x.nodeType===3){buf+=x.data.replace(/\s+/g," ");continue}if(x.nodeType!==1)continue;
        if(!BL.test(x.tagName)){if(x.querySelector&&[...x.querySelectorAll("*")].some(y=>BL.test(y.tagName))){flush();walk(x,q)}else{const w=x.ownerDocument.createElement("span");
            // inl работает по детям, поэтому сам элемент обрабатываем через временного родителя
            buf+=inl({childNodes:[x]})}continue}
        flush();if(x.tagName==="HR")continue;
        const qq=q||x.tagName==="BLOCKQUOTE"||/\b(cite|quote|quotation|epigraph)/i.test(x.className)||has(x,ind)||(x.tagName==="P"&&has(x,ital));
        if(/^H[1-6]$/.test(x.tagName)){const t=x.textContent.replace(/\s+/g," ").trim();if(!t)continue;
          if(first)start(toc[it.h]||t);else if(x.tagName<"H4"&&M.ch.p.some(p=>p.k!=="h"))M.open(t);M.add(inl(x),"h");continue}
        if(x.tagName==="TR"){start();M.add([...x.children].map(c=>inl(c).trim()).filter(Boolean).join("; "));continue}
        walk(x,qq)}
      flush()};
    walk(d.body,0)}
  return{title:tx("title")||"Без названия",author:find(o,"creator").map(x=>x.textContent.trim()).slice(0,3).join(", "),chapters:M.done()}}
G.parseBook=async function(name,buf,step){
  const u=new Uint8Array(buf);let r;
  if(u[0]===0x50&&u[1]===0x4B){const z=zip(buf);
    if(z.names.includes("META-INF/container.xml")||z.names.some(n=>/\.opf$/i.test(n)))r=await epub(z,step);
    else{const f=z.names.find(n=>/\.fb2$/i.test(n));if(!f)throw Error("В архиве нет ни epub, ни fb2.");r=fb2(decode(await z.read(f)))}}
  else{const h=new TextDecoder("latin1").decode(u.subarray(0,2000));
    if(/BOOKMOBI/.test(h))throw Error("Это MOBI, его пока не умею. Нужен epub или fb2 той же книги.");
    if(/^%PDF/.test(h))throw Error("Это PDF, его не умею. Нужен epub или fb2.");
    if(/<FictionBook/i.test(h)||/\.fb2$/i.test(name))r=fb2(decode(u));
    else if(/\.txt$/i.test(name)){const M=maker();let t=new TextDecoder().decode(u);if((t.match(/\uFFFD/g)||[]).length>20)t=new TextDecoder("windows-1251").decode(u);t.split(/\n\s*\n|\r?\n/).forEach(p=>M.add(p));r={title:name.replace(/\.txt$/i,""),author:"",chapters:M.done()}}
    else throw Error("Не узнал формат. Нужен файл epub или fb2.")}
  if(!r.chapters.length)throw Error("Не нашёл в файле текста.");
  return r};
})(typeof module!=="undefined"&&module.exports&&typeof window==="undefined"?module.exports:self);

// Прогон читалки без браузера: npm test (сначала npm run build).
// Раскладки в jsdom нет: строки стоят через 40 точек, экран 800 точек. Голос подставной.
"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm"),assert=require("assert");
const {JSDOM}=require("jsdom"),{IDBFactory}=require("fake-indexeddb"),JSZip=require("jszip");
const SITE=path.join(__dirname,"site"),rd=f=>fs.readFileSync(path.join(SITE,f),"utf8"),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const wait=async(f,n)=>{for(let i=0;i<600;i++){if(await f())return;await sleep(10)}throw Error("не дождался: "+n)};
async function page({idb,ls={},net=true,voices=["ru"],hash=""}){
  const d=new JSDOM(rd("index.html"),{url:"https://books.test/"+hash,runScripts:"outside-only",pretendToBeVisual:true}),w=d.window,c=d.getInternalVMContext();
  for(const k in ls)w.localStorage.setItem(k,ls[k]);
  const g={net,said:[],asked:[],y:0,manual:false,q:[]};
  w.scrollTo=(x,y)=>{g.y=y};let ix=new WeakMap(),first=null;
  const at=e=>{const a=w.document.querySelectorAll("#text .s");if(a[0]!==first){first=a[0];ix=new WeakMap();a.forEach((x,i)=>ix.set(x,i))}return 60+ix.get(e)*40-g.y};
  w.Element.prototype.getBoundingClientRect=function(){if(this.id==="top")return{top:0,bottom:50};if(this.id==="bar")return{top:740,bottom:800};if(this.classList.contains("s")){const t=at(this);return{top:t,bottom:t+36}}return{top:0,bottom:0}};
  w.Element.prototype.scrollIntoView=function(){if(this.classList.contains("s"))g.y+=at(this)-400};
  g.scroll=y=>{g.y=y;w.dispatchEvent(new w.Event("scroll"))};
  const V=voices.map((l,i)=>({lang:l==="ru"?"ru-RU":l,name:l+i,voiceURI:l+i,localService:true,default:i===0}));
  const syn={speaking:false,pending:false,paused:false,getVoices:()=>V,resume(){},
    speak(u){syn.speaking=true;g.said.push(u);g.cur=u;if(!g.manual)setTimeout(()=>g.end(u),1);setTimeout(()=>g.cur===u&&u.onstart&&u.onstart(),0)},
    cancel(){const u=g.cur;g.cur=null;syn.speaking=false;if(u&&u.onerror)u.onerror({error:"canceled"})}};
  g.end=u=>{u=u||g.cur;if(!u||g.cur!==u)return;g.cur=null;syn.speaking=false;u.onend&&u.onend()};
  Object.assign(w,{indexedDB:idb,fetch:async u=>{g.asked.push(u);if(!g.net)throw TypeError("нет сети");const f=path.join(SITE,u.split("?")[0]);return{ok:fs.existsSync(f),json:async()=>JSON.parse(fs.readFileSync(f,"utf8"))}},
    matchMedia:()=>({matches:false}),DecompressionStream,Response,Blob,TextDecoder,confirm:()=>true,structuredClone});
  if(voices.length||voices.none===undefined){w.speechSynthesis=syn;w.SpeechSynthesisUtterance=class{constructor(t){this.text=t;this.rate=1;this.pitch=1}}}
  g.err=[];w.console.error=e=>g.err.push(e);
  for(const f of["split.js","parse.js","app.js"])vm.runInContext(rd(f),c,{filename:f});
  await vm.runInContext("ready",c);
  g.w=w;g.$=i=>w.document.getElementById(i);g.js=x=>vm.runInContext(x,c);
  g.click=(e,n)=>{e=typeof e==="string"?g.$(e):e;assert(e&&!e.closest("[hidden]"),"нажатие в невидимое: "+(n||""));e.click()};
  g.btn=(t,r)=>[...w.document.querySelectorAll((r||"")+" button")].find(b=>b.textContent.startsWith(t)&&!b.closest("[hidden]"));
  g.ls=()=>Object.fromEntries(Array.from({length:w.localStorage.length},(_,i)=>w.localStorage.key(i)).map(k=>[k,w.localStorage.getItem(k)]));
  g.cur_=()=>[...w.document.querySelectorAll(".cur")].map(x=>x.textContent);
  g.file=async(name,buf)=>{const f=g.$("file");Object.defineProperty(f,"files",{configurable:true,value:[{name,arrayBuffer:async()=>{const a=new w.ArrayBuffer(buf.length);new w.Uint8Array(a).set(buf);return a}}]});await f.onchange()};
  g.close=()=>{g.js("halt()");w.close()};
  return g}
const H=JSON.parse(rd("books/hamlet-kro.json"));
const T=[];const test=(n,f)=>T.push([n,f]);
const lib=(g,t)=>[...g.w.document.querySelectorAll(".book")].find(x=>x.querySelector("h2").textContent===t);
const pick=(g,b,e)=>{const x=[...lib(g,b).querySelectorAll("button")].find(q=>q.textContent===e);g.click(x)};
const shown=async g=>wait(()=>!g.$("read").hidden&&g.$("text").children.length,"книга открылась");

test("первый экран молчит; роман открывается текстом",async()=>{
  const g=await page({idb:new IDBFactory()});assert.equal(g.w.document.querySelectorAll(".book").length,2);
  pick(g,"Война и мир","Полностью");await shown(g);assert.equal(g.said.length,0);assert(/Eh bien/.test(g.$("text").textContent));
  assert(g.btn("Кратко об этой части"));g.close()});
test("голос начинает с фразы на экране, остановка оставляет текст на месте",async()=>{
  const g=await page({idb:new IDBFactory()});pick(g,"Гамлет","Кронеберг");await shown(g);
  g.manual=true;g.js("userAt=0");g.scroll(60+30*40);const want=g.js("(p=>span(p.p,p.s).textContent)(place())");
  const vis=[...g.w.document.querySelectorAll(".s")].find(x=>x.getBoundingClientRect().top>=46).textContent;assert.equal(want,vis);
  g.click("play");assert.deepEqual(g.cur_(),[vis]);
  for(let i=0;i<8;i++){g.end();await sleep(320)}
  const now=g.cur_();assert.notDeepEqual(now,[vis]);g.click("play");assert.deepEqual(g.cur_(),now);
  const a=g.js("place()"),c=g.js("cur");assert.deepEqual([a.p,a.s],[c.p,c.s]);
  const n=g.said.length;g.click("play");assert(g.said.length>n);assert.deepEqual(g.cur_(),now,"продолжил с той же фразы");
  // нажатие на фразу при голосе переносит его, без голоса ничего не начинает
  const s=[...g.w.document.querySelectorAll(".s")][40];g.click(s);assert.equal(g.cur_()[0],s.textContent);
  g.click("play");const k=g.said.length;g.click([...g.w.document.querySelectorAll(".s")][10]);assert.equal(g.said.length,k);g.close()});
test("перевод переключается на той же реплике и обратно, голос идёт дальше",async()=>{
  const g=await page({idb:new IDBFactory(),hash:"#hamlet:kro/3.1/"+H.chapters.find(c=>c.id==="3.1").p.findIndex(q=>/^Быть, или/.test(q.s[0]))+"/0"});await shown(g);
  assert(/^Быть, или/.test(g.cur_()[0]));
  for(const e of["Гнедич","Полевой","Кронеберг"]){g.click(g.btn(e,"#eds"));await wait(()=>g.js("ed")===({"Гнедич":"gne","Полевой":"pol","Кронеберг":"kro"})[e],e);assert(/Быть,? ил/.test(g.w.document.querySelector(".cur").closest("p").textContent),e)}
  g.manual=true;g.click("play");g.click(g.btn("Гнедич","#eds"));await wait(()=>g.js("ed")==="gne"&&g.js("T.on"),"голос после переключения");assert(/^Быть/.test(g.cur_()[0]));g.close()});
test("пересказ и полный текст",async()=>{
  const g=await page({idb:new IDBFactory(),hash:"#wp:full/2.3.5/3/0"});await shown(g);
  g.click(g.btn("Кратко","#eds"));await wait(()=>g.js("ed")==="short","кратко");assert.equal(g.js("ch().id"),"2.3");
  g.click(g.btn("Полностью","#eds"));await wait(()=>g.js("ed")==="full","назад");assert.deepEqual(JSON.parse(g.js("JSON.stringify([ch().id,cur.p])")),["2.3.5",3]);
  g.click("toc");g.click(g.btn("Кратко об этой части","#sheet"));await wait(()=>g.js("ed")==="short","из оглавления");assert.equal(g.js("ch().id"),"1.1");
  g.click(g.btn("Читать полностью","#text"));await wait(()=>g.js("ed")==="full","к главе");assert.equal(g.js("ch().id"),"1.1.1");g.close()});
test("сеть пропала: книга и все переводы открываются с устройства",async()=>{
  const idb=new IDBFactory();let g=await page({idb});pick(g,"Гамлет","Кронеберг");await shown(g);await wait(()=>g.ls()["have:hamlet"],"все переводы сохранены");
  g.scroll(2000);await sleep(400);const pos=g.ls()["pos:hamlet"],ls=g.ls();g.close();
  g=await page({idb,ls,net:false});pick(g,"Гамлет","Продолжить");await shown(g);const o=JSON.parse(pos).eds.kro;assert(o.p>0);assert.deepEqual(JSON.parse(g.js("JSON.stringify([ch().id,cur.p,cur.s])")),[o.c,o.p,o.s]);
  g.click(g.btn("Полевой","#eds"));await wait(()=>g.js("ed")==="pol","перевод без сети");
  g.click("back");pick(g,"Война и мир","Полностью");await wait(()=>/сеть не отвечает/.test(g.$("msg").textContent),"понятный отказ");g.close()});
const BOOK=JSON.parse(rd("books/wp.json")),X=t=>t.replace(/[\uE000-\uE003]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;");
async function epub(){const z=new JSZip(),n=BOOK.chapters.length;z.file("mimetype","application/epub+zip");
  z.file("META-INF/container.xml",'<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  const it=BOOK.chapters.map((c,i)=>i);
  z.file("OEBPS/c.opf",`<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Длинная книга</dc:title><dc:creator>Проба</dc:creator></metadata><manifest><item id="ncx" href="t.ncx" media-type="application/x-dtbncx+xml"/>${it.map(i=>`<item id="i${i}" href="t/${i}.xhtml" media-type="application/xhtml+xml"/>`).join("")}</manifest><spine toc="ncx">${it.map(i=>`<itemref idref="i${i}"/>`).join("")}</spine></package>`);
  z.file("OEBPS/t.ncx",`<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/"><navMap>${it.map(i=>`<navPoint id="n${i}"><navLabel><text>${BOOK.chapters[i].id} ${BOOK.chapters[i].title}</text></navLabel><content src="t/${i}.xhtml"/></navPoint>`).join("")}</navMap></ncx>`);
  it.forEach(i=>z.file(`OEBPS/t/${i}.xhtml`,`<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><body><h2>${BOOK.chapters[i].title}</h2>${BOOK.chapters[i].p.map(p=>"<p>"+X(p.s.join(" "))+"</p>").join("")}</body></html>`));
  return z.generateAsync({type:"nodebuffer",compression:"DEFLATE"})}
test("свой длинный epub: два нажатия до голоса, продолжение с места, конец книги",async()=>{
  const idb=new IDBFactory(),buf=await epub();let g=await page({idb}),taps=0;const tap=(e,n)=>{taps++;g.click(e,n)};
  assert.equal(g.w.document.querySelector("#lib button").id,"own");tap("own");const t0=Date.now();await g.file("book.epub",buf);await shown(g);
  console.log("   epub",(buf.length/1e6).toFixed(1),"МБ, глав",g.js("book.chapters.length"),"разобран за",Date.now()-t0,"мс");
  assert.equal(g.js("book.chapters.length"),BOOK.chapters.length);assert.equal(g.said.length,0);
  g.manual=true;tap("play","Слушать сразу после импорта");assert.equal(taps,2);assert.equal(g.said.length,1);assert(!g.asked.some(u=>/own|epub/.test(u)));
  // глава дочитывается сама и переходит в следующую
  g.manual=false;g.js("run(ch().p.length-1,0)");await wait(()=>g.js("ci")===1,"следующая глава");g.click("play");
  const P=JSON.parse(g.js("JSON.stringify((()=>{const p=book.chapters[300].p.findIndex((q,i)=>i>3&&q.s.length>1);return[300,p,1]})())"));g.js(`show(${P})`);const ls=g.ls();g.close();
  g=await page({idb,ls,net:false});pick(g,"Длинная книга","Продолжить");await shown(g);assert.deepEqual(JSON.parse(g.js("JSON.stringify([ci,cur.p,cur.s])")),P);
  g.js("show(360,ch().p.length-1,0)");g.js("start({p:ch().p.length-1,s:0})");await wait(()=>/закончилась/.test(g.$("noteText").textContent),"конец книги");assert.equal(g.js("T.on"),false);g.close()});
test("fb2: главы, автор, сноски",async()=>{
  const g=await page({idb:new IDBFactory()});const x=`<?xml version="1.0" encoding="utf-8"?><FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink"><description><title-info><author><first-name>Иван</first-name><last-name>Пробный</last-name></author><book-title>Проба</book-title></title-info></description><body><section><title><p>Первая</p></title><p>Вот фраза<a l:href="#n1" type="note">[1]</a>. Вторая фраза.</p></section><section><title><p>Вторая</p></title><p>Он сказал: «Это длинная цитата из книги», и ушёл.</p></section></body><body name="notes"><section id="n1"><title><p>1</p></title><p>Текст сноски.</p></section></body></FictionBook>`;
  await g.file("a.fb2",Buffer.from(x));await shown(g);assert.equal(g.$("bt").textContent,"Проба");assert.equal(g.js("book.chapters.length"),2);assert(/Пробный/.test(g.js("book.author")));
  g.click(g.w.document.querySelector(".fn"));assert(/Текст сноски/.test(g.$("noteText").textContent));g.click("noteSay");assert(/Текст сноски/.test(g.said.at(-1).text));await sleep(50);assert(g.$("note").hidden);
  g.click("play");await wait(()=>!g.js("T.on"),"дочитал");const s=g.said.map(u=>[u.text,u.pitch]);assert(s.some(([t,p])=>/длинная цитата/.test(t)&&p<1),"цитата ниже: "+JSON.stringify(s));assert(s.some(([t,p])=>/Он сказал/.test(t)&&p===1));
  await g.file("b.pdf",Buffer.from("%PDF-1.4"));g.close()});
test("два русских голоса: цитата вторым",async()=>{
  const g=await page({idb:new IDBFactory(),voices:["ru","ru"]});await g.file("a.txt",Buffer.from("Он сказал: «Это длинная цитата из книги», и ушёл.\n\nКонец."));await shown(g);g.click("play");await wait(()=>!g.js("T.on"),"дочитал");
  assert(g.said.some(u=>/длинная/.test(u.text)&&u.voice.name==="ru1"));assert(g.said.some(u=>/Он сказал/.test(u.text)&&u.voice.name==="ru0"));g.close()});
test("нет русского голоса: понятное сообщение",async()=>{
  const g=await page({idb:new IDBFactory(),voices:["en"]});pick(g,"Гамлет","Гнедич");await shown(g);g.click("play");assert(/не нашёлся русский голос/.test(g.$("noteText").textContent));assert.equal(g.said.length,0);assert.equal(g.js("T.on"),false);g.close()});
test("битый файл и pdf: отказ словами",async()=>{
  const g=await page({idb:new IDBFactory()});for(const [n,b] of [["a.pdf","%PDF-1.4 xxx"],["a.epub","PK\x03\x04мусор"],["a.fb2",""]]){await g.file(n,Buffer.from(b));assert(g.$("read").hidden);const m=g.$("msg").textContent;console.log("  ",n,"→",m);assert(/[А-Яа-я]{3}/.test(m)&&!/undefined|null/.test(m))}g.close()});
(async()=>{let bad=0;for(const [n,f] of T){if(process.argv[2]&&!n.includes(process.argv[2]))continue;const t=Date.now();try{await f();console.log("ок  ",n,Date.now()-t+"мс")}catch(e){bad++;console.log("НЕТ ",n,"\n",e.stack)}}
  console.log(bad?"провалено "+bad:"всё прошло");process.exit(bad?1:0)})();

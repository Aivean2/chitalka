// «Война и мир»: пять страниц Викитеки → books/wp.json
"use strict";
const fs=require("fs"),path=require("path"),h=require("./html.js"),{splitSentences}=require("../site/split.js");
const S=(process.env.SRC||__dirname+"/../src")+"/";
const HOM={"Х":"X","І":"I","V":"V","М":"M","С":"C"};
const WANT={1:[25,21,19],2:[16,21,26,13,22],3:[23,39,34],4:[16,19,19,20],e:[16,12]};
const ROM=n=>{let r="";for(const [v,s] of [[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]])while(n>=v){r+=s;n-=v}return r.replace(/^(X+)L/,"XL")};
const VN={1:"Том первый",2:"Том второй",3:"Том третий",4:"Том четвёртый",e:"Эпилог"},PN=["","Часть первая","Часть вторая","Часть третья","Часть четвёртая","Часть пятая"];
const parts=[],chapters=[];
for(const v of ["1","2","3","4","e"]){
  let p=0,c=0,ch=null;
  const newCh=()=>{c++;ch={id:`${v}.${p}.${c}`,part:`${v}.${p}`,title:"Глава "+ROM(c),p:[],notes:[]};chapters.push(ch)};
  // Страница третьего тома в Викитеке обрывается посреди главы 3.3.33; остаток взят со сканов 401–410 (wp3b)
  for(const f of v==="3"?["wp3","wp3b"]:[v==="e"?"wpe":"wp"+v]){
  const d=h.load(S+f+".html"),refs={};
  d.querySelectorAll("ol.references>li").forEach(li=>{refs[li.id]=li.querySelector(".reference-text").textContent.trim()});
  d.querySelectorAll(".references-small,ol.references").forEach(e=>e.remove());
  const el=x=>{
    if(x.matches("sup.reference")){const id=x.querySelector("a").getAttribute("href").slice(1);if(!refs[id])throw Error("нет сноски "+id);
      ch.notes.push(refs[id]);return "\uE000"+(ch.notes.length-1)+"\uE001"}
    if(x.tagName==="FIGURE"||x.matches('.thumb,[typeof*="mw:File"]'))return "";
    if(x.tagName==="I"&&x.textContent.trim())return "\uE002"+x.textContent.replace(/\s+/g," ")+"\uE003"};
  const root=d.querySelector(".mw-parser-output");
  const kids=[];(function w(n){for(const x of n.children){if(x.matches(".prp-pages-output,.drama,.text")||(x.tagName==="DIV"&&!x.className&&x.querySelector(".prp-pages-output")))w(x);else kids.push(x)}})(root);
  for(const x of kids){
    const raw=x.textContent.replace(/\s+/g," ").trim();if(!raw)continue;
    const T=raw.toUpperCase();
    if(/^ПЕЧАТНЫЕ ВАРИАНТЫ/.test(T))break;
    if(/^ЧАСТЬ /.test(T)&&raw.length<20){p++;c=0;ch=null;parts.push({id:`${v}.${p}`,title:`${VN[v]}. ${PN[p]}`});continue}
    if(!p)continue;
    if(/^[IVXLХІ]+\.?$/.test(T)){const r=[...T.replace(".","")].map(q=>HOM[q]||q).join("");newCh();if(ROM(c)!==r)console.log("номер",v,p,c,r);continue}
    if(/^[—–-]+$/.test(raw)||/^Обложка первого|^Конец\.$/.test(raw))continue;
    if(!ch){newCh()}
    const poem=x.matches(".poem")||x.querySelector(".poem");
    let t;
    if(x.tagName==="TABLE")t=[...x.querySelectorAll("tr")].map(r=>[...r.children].map(e=>e.textContent.trim()).join(" ")).join("\n");
    else t=h.text({childNodes:[x]},{el});
    t=t.replace(/[ ]+/g," ").trim();
    if(!t.replace(/[\s\uE000-\uE003]/g,""))continue;
    if(!poem&&x.tagName==="P"&&!/right/.test(x.className)&&t.split("\n").length<3)t=t.replace(/\s*\n\s*/g," ");
    // абзац, разорванный переходом на новую страницу
    const last=ch.p[ch.p.length-1];
    if(!poem&&last&&!last.k&&/[а-яёa-z,;\uE001\uE003]$/.test(last.s[last.s.length-1])&&/^[а-яё]/.test(t)){last.s=splitSentences(last.s.join(" ")+" "+t);console.log("склеен",ch.id,t.slice(0,40));continue}
    ch.p.push(poem?{k:"q",s:[t.replace(/\n{2,}/g,"\n")]}:{s:splitSentences(t)});
  }
  }
  WANT[v].forEach((n,i)=>{const g=chapters.filter(q=>q.part===`${v}.${i+1}`).length;if(g!==n)console.log("ГЛАВ НЕ ТО",v,i+1,g,n)});
}
const book={id:"wp",title:"Война и мир",author:"Лев Толстой",source:"ru.wikisource.org, академическое издание",parts,chapters};
const out=path.join(__dirname,"../site/books");fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(out+"/wp.json",JSON.stringify(book));
const R=require("./wp_retell.js"),RN=n=>ROM(n);
const short={id:"wp",title:book.title,author:"Лев Толстой, краткий пересказ",source:"пересказ Aivean2",parts:[],chapters:parts.map(pt=>({id:pt.id,title:pt.title,notes:[],
  p:R[pt.id].map(([a,b,t])=>({a:`${pt.id}.${a}`,full:`${pt.id}.${a}`,lab:a===b?"глава "+RN(a):`главы ${RN(a)}–${RN(b)}`,s:splitSentences(t)}))}))};
fs.writeFileSync(out+"/wp-short.json",JSON.stringify(short));
console.log("глав",chapters.length,"абзацев",chapters.reduce((a,c)=>a+c.p.length,0),"предл.",chapters.reduce((a,c)=>a+c.p.reduce((b,q)=>b+q.s.length,0),0),"сносок",chapters.reduce((a,c)=>a+c.notes.length,0));

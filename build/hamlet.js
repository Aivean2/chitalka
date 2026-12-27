// «Гамлет»: Полевой, Кронеберг, Гнедич → books/hamlet-*.json с общим адресом реплики (по сценам Кронеберга)
"use strict";
const fs=require("fs"),path=require("path"),h=require("./html.js"),{splitSentences}=require("../site/split.js");
const {modern}=require("./oldspell.js");
const S=(process.env.SRC||__dirname+"/../src")+"/";
const DIR="\uE010";
const lines=(f,pre,mark)=>{const d=h.load(S+f+".html");
  d.querySelectorAll("figure,.thumb,table,.mw-heading .mw-editsection,sup.reference,ol.references").forEach(e=>{if(e.tagName!=="TABLE"||e.querySelector("img"))e.remove()});
  const el=x=>mark&&x.matches(mark)&&x.textContent.trim()?"\n"+DIR+x.textContent.replace(/\s+/g," ").trim()+"\n":undefined;
  return h.text(d.body,{pre,el}).split("\n").map(x=>x.replace(/[\s\u00a0]+/g," ").trim()).filter(Boolean)};
// ── разбор ──
function parse(L,{names,alias={},isAct,isScene,skip=[],verseInline,joinDir}){
  const N=names.slice().sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.]/g,"\\.")).join("|");
  const alone=new RegExp(`^(${N})[.:]?(?:\\s*[(](.*?)[)][.]?)?[.:]?$`),inl=new RegExp(`^(${N})(?:\\s*[(]([^)]*)[)])?[.:]{1,2}\\s+(.+)$`);
  let act=0,sc=0,ch=null,b=null;const out=[];
  const put=o=>{ch.p.push(o);return o};
  let open=false; // незакрытая ремарка из нескольких строк
  for(let l of L){
    if(isAct(l)){act++;sc=0;ch=null;continue}
    if(!act||skip.some(r=>r.test(l)))continue;
    if(isScene(l)){sc++;ch={act,sc,id:`${act}.${sc}`,p:[]};out.push(ch);b=null;continue}
    if(!ch){sc++;ch={act,sc,id:`${act}.${sc}`,p:[]};out.push(ch)}
    const dir=l[0]===DIR;if(dir)l=l.slice(1);
    let m;
    if(open){const q=ch.p[ch.p.length-1];q.t+=" "+l;if(/[)][.]?$/.test(l))open=false;continue}
    if(!dir&&(m=l.match(alone))){b=put({who:alias[m[1]]||m[1],how:m[2]||"",t:"",v:1});continue}
    if(!dir&&(m=l.match(inl))){b=put({who:alias[m[1]]||m[1],how:m[2]||"",t:m[3],v:verseInline?1:0});continue}
    if(dir||/^[(].*[)][.]*$/.test(l)||(/^[(]/.test(l)&&!/[)]/.test(l)&&(open=true))||!b){const q=ch.p[ch.p.length-1];if(!b&&!dir&&joinDir&&q&&q.k==="d"&&!/[.)]$/.test(q.t))q.t+=" "+l;else put({k:"d",t:l});continue}
    const last=ch.p[ch.p.length-1];
    if(last!==b)b=put({who:b.who,cont:1,how:"",t:l,v:b.v});
    else b.t+=(b.t?(b.v?"\n":" "):"")+l;
  }
  for(const c of out)c.p=c.p.filter(p=>p.t);
  return out}
// ── переводы ──
const F={};
{const names=["Франциско","Бернардо","Горацио","Марцелло","Гамлет","Король","Королева","Полоний","Лаэрт","Офелия","Корнелий и Вольтиманд","Вольтиманд","Корнелий","Все","Марцелло и Бернардо","Горацио и Марцелло","Тень","Рейнальдо","Розенкранц","Гильденштерн","Розенкранц и Гильденштерн","Гильденштерн и Розенкранц","Актер","1-й актер","Первый актер","Пролог","Люциан","Луциан","Фортинбрас","Капитан","Придворный","Дворянин","Слуга","Матрос","1-й матрос","Вестник","Датчане","1-ый могильщик","2-ой могильщик","1-ый актер","1-ый матрос","1-й могильщик","2-й могильщик","Первый могильщик","Второй могильщик","Священник","Озрик","Осрик","Лорд","Посол","1-й посол","Король на сцене","Королева на сцене","Король и Полоний"];
 let L=[];for(let i=1;i<=5;i++)L=L.concat(lines("kro"+i,false,".rem,center"));
 F.kro={L,opt:{names,isAct:l=>/^\uE010?ДЕЙСТВИЕ (ПЕРВОЕ|ВТОРОЕ|ТРЕТЬЕ|ЧЕТВ[ЕЁ]РТОЕ|ПЯТОЕ)/.test(l),isScene:l=>/^\uE010?СЦЕНА [IVX]+\.?$/.test(l),skip:[/Картина |картины |Статуя|АКТ[ЕР]|Гравюра|литограф|в роли Гамлета|В РОЛИ|^\uE010?ОФЕЛИЯ|^\uE010?ГАМЛЕТ и|^\uE010?СЦЕНА ПРЕДСТАВЛЕНИЯ|^\uE010?Картина |ГАМЛЕТ и МАТЬ|^—+$|^\uE010—+$/]}}}
{const names=["Франциско","Бернардо","Горацио","Марцелл","Гамлет","Король","Королева","Полоний","Лаэрт","Офелия","Вольтиманд","Корнелиус","Все","Дух","Рейнальдо","Розенкранц","Гильденстерн","Фортинбрас","Капитан","Джентльмен","Слуга","Первый матрос","Матрос","Вестник","Датчане","Первый шут","Второй шут","1-й шут","2-й шут","Священник","Осрик","Первый посол","Придворный","Первый актер","Актер","Пролог","Луциан","1-й комедиант","1-й могильщик","2-й могильщик"];
 F.gne={L:lines("gne",true,null),opt:{names,joinDir:true,isAct:l=>/^АКТ [IV]+$/.test(l),isScene:l=>/^Сцена \d+$/.test(l)}}}
{const A={"Перв":"Первый могильщик","Втор":"Второй могильщик","Гам":"Гамлет","Гимд":"Гамлет","Гамлетъ":"Гамлет","Гор":"Горацио","Кор":"Король","Кор-ва":"Королева","Офел":"Офелия","Оф":"Офелия","Лаертъ":"Лаэрт","Іаертъ":"Лаэрт","Пол":"Полоний","Полк":"Полоний","Марц":"Марцелло","Мауц":"Марцелло","Мар":"Марцелло","Розен":"Розенкранц","Осрикъ":"Осрик","Могил":"Могильщик","Гильд":"Гильденштерн","Берн":"Бернардо","Рейн":"Рейнольдо","Рейи":"Рейнольдо","Тѣнь":"Тень","Фран":"Франциско","Фор":"Фортинбрас","Форт":"Фортинбрас","Фортинбр":"Фортинбрас","Фортинбрасъ":"Фортинбрас","Всѣ":"Все","Акт":"Актер","Пос":"Посол","Корн":"Корнелий","Слуга":"Слуга","Гор. и Марц":"Горацио и Марцелло","Мар. и Бер":"Марцелло и Бернардо","Розен. и Гильд":"Розенкранц и Гильденштерн","Волт":"Волтиманд","Кап":"Капитан"};
 let L=lines("pol",false,'.align-right,[style*="text-align: center"]');const e=L.findIndex(l=>/ПРИМѢЧАНІЯ И ДОПОЛНЕНІЯ/.test(l)&&L.indexOf(l)>300);
 const a=L.findIndex((l,i)=>/ДѢЙСТВІЕ ПЕРВОЕ/.test(l));L=L.slice(a,L.length);const z=L.findIndex(l=>/ПРИМѢЧАНІЯ И ДОПОЛНЕНІЯ/.test(l));L=L.slice(0,z).map(l=>l.replace(/\s*\b\d{1,2}\)/g,""));
 F.pol={L,opt:{names:Object.keys(A),alias:A,verseInline:true,isAct:l=>/ДѢЙСТВІЕ (ПЕРВОЕ|ВТОРОЕ|ТРЕТЬЕ|ЧЕТВЕРТОЕ|ПЯТОЕ)/.test(l),isScene:l=>/ЯВЛЕНІЕ [IVX]+\.?/.test(l)}}}
const E={};for(const k in F)E[k]=parse(F[k].L,F[k].opt);
for(const c of E.pol)for(const p of c.p){p.t=modern(p.t);if(p.how)p.how=modern(p.how)}
// ── общий адрес ──
const CLS=w=>({"Марцелл":"Марцелло","Дух":"Тень","Гильденстерн":"Гильденштерн","Озрик":"Осрик","Рейнольдо":"Рейнальдо","Первый шут":"Могильщик","1-ый могильщик":"Могильщик","2-ой могильщик":"2","1-ый актер":"Актер","1-й комедиант":"Актер","1-ый матрос":"Матрос","1-й могильщик":"Могильщик","Первый могильщик":"Могильщик","Первый":"Могильщик","Второй":"2","Второй шут":"2","2-й могильщик":"2","Второй могильщик":"2","Корнелиус":"Корнелий","Волтиманд":"Вольтиманд","Джентльмен":"Придворный","Дворянин":"Придворный"}[w]||w);
const stem=t=>new Set((t.toLowerCase().match(/[а-яё]{5,}/g)||[]).map(x=>x.slice(0,5)));
const flat=(E,act)=>{const o=[];E.filter(c=>c.act===act).forEach(c=>c.p.forEach(p=>{if(p.k!=="d")o.push(p)}));return o};
const rep={};
for(const c of E.kro)c.p.forEach((p,i)=>{p.a=`${c.id}.${i+1}`});
for(const k of ["gne","pol"])for(let act=1;act<=5;act++){
  const A=flat(E.kro,act),B=flat(E[k],act);A.concat(B).forEach(p=>{p._s=stem(p.t)});
  const n=A.length,m=B.length,D=Array.from({length:n+1},()=>new Float64Array(m+1)),W=Array.from({length:n+1},()=>new Uint8Array(m+1));
  const G=-.35;for(let i=1;i<=n;i++){D[i][0]=i*G;W[i][0]=1}for(let j=1;j<=m;j++){D[0][j]=j*G;W[0][j]=2}
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){const a=A[i-1],b=B[j-1];
    let s=CLS(a.who)===CLS(b.who)?1:-1.2;const r=Math.abs(Math.log((a.t.length+12)/(b.t.length+12)));s-=Math.min(1,r*.5);
    let q=0;for(const x of a._s)if(b._s.has(x))q++;s+=Math.min(2.5,q*.7);
    const x=D[i-1][j-1]+s,y=D[i-1][j]+G,z=D[i][j-1]+G;const M=Math.max(x,y,z);D[i][j]=M;W[i][j]=M===x?0:M===y?1:2}
  let i=n,j=m,hit=0;while(i||j){const w=i&&j?W[i][j]:i?1:2;if(w===0){B[j-1].a=A[i-1].a;hit++;i--;j--}else if(w===1)i--;else j--}
  (rep[k]=rep[k]||[]).push(`${act}: ${hit}/${m} к ${n}`)}
// реплики без пары берут адрес предыдущей
for(const k of ["gne","pol"])for(let act=1;act<=5;act++){let l=null;const ps=[];E[k].filter(c=>c.act===act).forEach(c=>ps.push(...c.p));
  for(const p of ps){if(p.a)l=p.a;else if(l)p.a=l}let nx=null;for(const p of ps.slice().reverse()){if(p.a)nx=p.a;else p.a=nx}}
const RA=["","I","II","III","IV","V"];
const ED={kro:["Кронеберг","Андрей Кронеберг, 1844"],gne:["Гнедич","Пётр Гнедич, 1917"],pol:["Полевой","Николай Полевой, 1837; сокращённый, старая орфография переведена в новую программой"]};
fs.mkdirSync(path.join(__dirname,"../site/books"),{recursive:true});
for(const k in E){
  const chapters=E[k].map(c=>({id:c.id,part:String(c.act),title:(k==="pol"?"Явление ":"Сцена ")+c.sc,notes:[],p:c.p.map(p=>{
    const o={a:p.a,s:splitSentences(p.t)};if(p.k)o.k=p.k;if(p.who&&!p.cont)o.who=p.who;if(p.how)o.how=p.how;return o})}));
  fs.writeFileSync(path.join(__dirname,`../site/books/hamlet-${k}.json`),JSON.stringify({id:"hamlet",ed:k,title:"Гамлет",author:"Уильям Шекспир",tr:ED[k][1],source:"ru.wikisource.org",parts:[1,2,3,4,5].map(a=>({id:String(a),title:"Действие "+RA[a]})),chapters}));
  console.log(k,"сцен",chapters.length,"реплик",E[k].reduce((a,c)=>a+c.p.filter(p=>p.k!=="d").length,0),rep[k]||"");
}
if(process.argv[2]==="dbg")fs.writeFileSync("ham.json",JSON.stringify(E,(k,v)=>k==="_s"?undefined:v,1));

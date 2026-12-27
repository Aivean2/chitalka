// Скачивает тексты из Викитеки в src/. Пауза 6 с между запросами: сервер общий.
"use strict";const fs=require("fs"),D=(process.env.SRC||__dirname+"/../src")+"/";
const W="Война и мир (Толстой)/",P={wpe:W+"Эпилог",pol:"Гамлет (Шекспир; Полевой)/ДО",gne:"Гамлет, принц датский (Шекспир; Гнедич)/1917 (СО)"};
for(const n of [1,2,3,4])P["wp"+n]=W+"Том "+n;
["I","II","III","IV","V"].forEach((r,i)=>P["kro"+(i+1)]="Гамлет (Шекспир; Кронеберг)/ПСС 1902 (ВТ)/Действие "+r);
const Q=Object.entries(P).map(([k,page])=>[k,{page,redirects:1}]);
// страница третьего тома обрывается в главе 3.3.33, конец лежит на сканах
Q.push(["wp3b",{text:'<pages index="L. N. Tolstoy. All in 90 volumes. Volume 11.pdf" from=401 to=410 />',title:W+"Том 3",contentmodel:"wikitext"}]);
const sleep=s=>new Promise(r=>setTimeout(r,s*1000));
(async()=>{fs.mkdirSync(D,{recursive:true});for(const [k,q] of Q){const f=D+k+".html";if(fs.existsSync(f))continue;
  for(let i=0;;i++){try{const r=await fetch("https://ru.wikisource.org/w/api.php?"+new URLSearchParams({action:"parse",prop:"text",format:"json",formatversion:2,...q}),{headers:{"User-Agent":"chitalka/1.0 (https://github.com/Aivean2/chitalka)"}}),j=await r.json();
      if(!j.parse)throw Error(JSON.stringify(j).slice(0,200));fs.writeFileSync(f,j.parse.text);console.log(k,j.parse.text.length);break}catch(e){if(i>5)throw e;console.log("ещё раз:",k,e.message);await sleep(20)}}
  await sleep(6)}})();

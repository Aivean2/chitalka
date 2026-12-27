// Список книг для читалки; v меняется вместе с текстом любого издания
"use strict";const fs=require("fs"),c=require("crypto"),D=__dirname+"/../site/books/";
const L=[{id:"wp",title:"Война и мир",author:"Лев Толстой",about:"весь роман и краткий пересказ по частям",eds:[["full","Полностью","wp"],["short","Кратко","wp-short"]]},
 {id:"hamlet",title:"Гамлет",author:"Уильям Шекспир",about:"три перевода, переключаются на той же реплике",eds:[["kro","Кронеберг","hamlet-kro"],["gne","Гнедич","hamlet-gne"],["pol","Полевой","hamlet-pol"]]}];
for(const b of L){const h=c.createHash("sha1");let n=0;b.eds=b.eds.map(([ed,label,f])=>{const x=fs.readFileSync(D+f+".json");h.update(x);n+=require("zlib").gzipSync(x).length;return{ed,label,file:f+".json"}});
 b.size=(n/1e6).toFixed(1).replace(".",",")+" МБ";b.v=h.digest("hex").slice(0,10)}
fs.writeFileSync(D+"index.json",JSON.stringify(L));console.log(L.map(b=>b.id+" "+b.size+" "+b.v).join("\n"));

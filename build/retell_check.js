// Опоры пересказа обязаны лежать в названных главах; главы каждой части покрыты без дыр
"use strict";const R=require("./wp_retell.js"),B=require("../site/books/wp.json");
const T={};B.chapters.forEach(c=>T[c.id]=c.p.map(p=>p.s.join(" ")).concat(c.notes).join(" ").replace(/\u0301/g,""));let bad=0;const v=process.argv[2]==="-v";
for(const p of B.parts){const n=B.chapters.filter(c=>c.part===p.id).length;let at=0;
  for(const [a,b,,k] of R[p.id]){if(a!==at+1){bad++;console.log("ДЫРА",p.id,a,at)}at=b;
    for(const w of k.split(";")){const re=new RegExp(w.replace(/\u0301/g,"")),h=[],o=[];for(let i=1;i<=n;i++)if(re.test(T[`${p.id}.${i}`]))(i>=a&&i<=b?h:o).push(i);
      if(!h.length){bad++;console.log("НЕТ",p.id,`${a}-${b}`,w,"есть в главах",o.join(",")||"нигде")}else if(v)console.log(p.id,`${a}-${b}`,w,"→",h.join(","),"| вне:",o.slice(0,8).join(","))}}
  if(at!==n){bad++;console.log("КОНЕЦ",p.id,at,n)}}
console.log(bad?"ОШИБОК "+bad:"пересказ сошёлся с главами");process.exitCode=bad?1:0;

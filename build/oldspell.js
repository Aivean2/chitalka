// Дореформенная орфография → современная. Правила, без словаря; остаток правится таблицей FIX.
"use strict";
const keep=(a,b)=>a[0]===a[0].toUpperCase()?(a.length>1&&a===a.toUpperCase()?b.toUpperCase():b[0].toUpperCase()+b.slice(1)):b;
const FIXW=require("./pol_fix.json");
const WORD={"ея":"её","нея":"неё","онѣ":"они","однѣ":"одни","однѣхъ":"одних","однѣми":"одними","итти":"идти","притти":"прийти","еслибъ":"если б","еслибы":"если бы","чтобъ":"чтоб","мнѣнья":"мненья"};
function word(w){
  const l=w.toLowerCase();if(WORD[l])return keep(w,WORD[l]);
  let x=l;
  if(/[аяыі]/.test(x)&&x.length>4){
    if(!/^(благо|яго|влаг)/.test(x)){
      x=x.replace(/([шщчж])аго(ся)?$/,"$1его$2").replace(/([^б]|об|[а-яѣі]б)аго$/,(m,a)=>a+"ого").replace(/яго(ся)?$/,"его$1")}
    x=x.replace(/ыя(ся)?$/,"ые$1").replace(/([кгхшщжч])ія(ся)?$/,"$1ие$2").replace(/^(послѣдн|прежн|древн|син|дальн|ближн|верхн|нижн|вечерн|утренн|искренн|сосѣдн|крайн)ія$/,"$1ие")}
  x=x.replace(/ъ$/,"").replace(/ѣ/g,"е").replace(/і/g,"и").replace(/ѳ/g,"ф").replace(/ѵ/g,"и");
  x=x.replace(/^(не|)без(?=[пткфхцчшщс])/,"$1бес").replace(/^(не|)(ра|во|и|ни)з(?=с)/,"$1$2с").replace(/^черезч/,"чересч");
  return keep(w,x)}
exports.modern=t=>{
  t=t.replace(/\u0301/g,"");
  t=t.replace(/([А-Яа-яѣіѳѵ]+)-(ль|ли|бъ|бы|жъ|же)(?![А-Яа-яѣі])/g,"$1 $2").replace(/(какъ|такъ|что|если)-бы/gi,"$1 бы");
  t=t.replace(/[А-Яа-яЁёѣіѳѵѢІѲѴ]+/g,word);
  t=t.replace(/\.{4,}/g,"…").replace(/\.{3}/g,"…");
  t=t.replace(/[А-Яа-яЁё]+/g,w=>FIXW[w.toLowerCase()]?keep(w,FIXW[w.toLowerCase()]):w);
  return t};

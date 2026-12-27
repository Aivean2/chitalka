// Разбивка абзаца на предложения. Один файл на сборщик и на страницу.
(function(g){"use strict";
const ABBR=/(?:^|[\s(«„"—])(?:[A-ZА-ЯЁ]|г|гг|т|е|д|п|др|пр|см|ср|стр|гл|св|кн|гр|м|р|им|ул|тов|проф|ген|напр|т\.\s?е|т\.\s?д|т\.\s?п|и\.\s?о|[Mm]r|[Mm]rs|[Mm]me|[Mm]lle|Dr|St)\.$/;
g.splitSentences=function(t){
  const out=[];let st=0;const re=/[.!?…]+[»“”")\]]*(?:\uE000\d+\uE001)*[»“”")\]]*(?=\s)/g;let m;
  while((m=re.exec(t))){
    const end=m.index+m[0].length,rest=t.slice(end).replace(/^\s+/,"");
    if(!rest)break;
    if(!/^(?:[—–-]\s*)?[«„“"(\[\uE002]*[A-ZА-ЯЁÀ-ÖØ-Þ0-9]/.test(rest)&&!/^\.{3}|^…/.test(rest))continue;
    const head=t.slice(st,m.index+1);
    if(m[0][0]==="."&&!/^\.\.|^…/.test(m[0])&&ABBR.test(head))continue;
    const s=t.slice(st,end).trim();if(s)out.push(s);st=end}
  const s=t.slice(st).trim();if(s)out.push(s);return out};
})(typeof module!=="undefined"?module.exports:self);

// HTML Викитеки → DOM без мусора (номера страниц, скрытые отступы, правки)
"use strict";
const fs=require("fs");
const {JSDOM}=require("jsdom");
exports.load=f=>{
  const d=new JSDOM(fs.readFileSync(f,"utf8")).window.document;
  d.querySelectorAll('style,link,script,#headertemplate,.ws-noexport,.pagenumber,.mw-editsection,#toc,[style*="visibility:hidden"]').forEach(e=>e.remove());
  return d};
const BLOCK=/^(P|DIV|H[1-6]|CENTER|LI|DD|DT|DL|UL|OL|TABLE|TR|BLOCKQUOTE|HR)$/;
// текст со строками: <br> и блоки дают \n; ref превращается в \uE000номер\uE001
exports.text=(n,cb)=>{let o="";const w=x=>{
  if(x.nodeType===3){o+=x.data.replace(/[\n\t]+/g,cb&&cb.pre?"\n":" ");return}
  if(x.nodeType!==1)return;
  if(cb&&cb.el){const r=cb.el(x);if(r!==undefined){o+=r;return}}
  if(x.tagName==="BR"){o+="\n";return}
  const b=BLOCK.test(x.tagName);if(b)o+="\n";x.childNodes.forEach(w);if(b)o+="\n"};
  n.childNodes.forEach(w);return o.replace(/\u00a0/g," ").replace(/[ ]+/g," ").replace(/ ?\n ?/g,"\n")};

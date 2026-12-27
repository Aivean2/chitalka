// Показывает site/ на этом компьютере: node serve.js [порт]. Наружу не открывается.
"use strict";const http=require("http"),fs=require("fs"),path=require("path"),R=path.join(__dirname,"site"),port=+process.argv[2]||8080;
const T={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".webmanifest":"application/manifest+json",".svg":"image/svg+xml",".png":"image/png"};
http.createServer((q,s)=>{let p;try{p=decodeURIComponent(new URL(q.url,"http://x").pathname)}catch(e){p="/нет"}
  const f=path.join(R,p.endsWith("/")?p+"index.html":p);
  if(!f.startsWith(R+path.sep)||!T[path.extname(f)]||!fs.existsSync(f)){s.writeHead(404);s.end();return}
  s.writeHead(200,{"Content-Type":T[path.extname(f)],"Cache-Control":"no-cache"});fs.createReadStream(f).pipe(s)}).listen(port,"127.0.0.1",()=>console.log("http://localhost:"+port));

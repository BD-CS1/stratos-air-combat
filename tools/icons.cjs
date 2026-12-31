// Convert the game's existing vector emblem into platform icons. No external downloads.
const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const assets = fs.existsSync('dist/index.html') ? 'dist/media' : 'docs/media';
const mark = fs.readFileSync(assets+'/mark.svg','utf8').match(/<svg[^>]*>(.*)<\/svg>/s)[1];
for(const [name, size, scale] of [['icon-192',192,4.65],['icon-512',512,4.65],['maskable-512',512,4.04],['apple-touch-icon',180,4.35]]){
 const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="sky" x2=".36" y2="1"><stop stop-color="#203b53"/><stop offset=".65" stop-color="#0b1726"/><stop offset="1" stop-color="#060d17"/></linearGradient>
    <linearGradient id="amber" x2=".25" y2="1"><stop stop-color="#ffb76c"/><stop offset=".55" stop-color="#ff852f"/><stop offset="1" stop-color="#ff581f"/></linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <path fill="#8295b7" opacity=".055" d="M-10 368 256 92 522 368v44L256 136-10 412Zm0 61 266-275 266 275v10L256 164-10 439Z"/>
  <g transform="translate(256 254) scale(${scale}) translate(-45 -28)">${mark.replace('#ff772e','url(#amber)')}</g>
 </svg>`;
 execFileSync('inkscape',['--pipe','--export-filename='+assets+'/'+name+'.png','-w',String(size),'-h',String(size)],{input:svg});
}

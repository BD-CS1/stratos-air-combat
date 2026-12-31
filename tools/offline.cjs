// Regenerate the offline inventory after changing any runtime file.
const fs = require('node:fs');
const {createHash}=require('node:crypto');
const base = fs.existsSync('dist/index.html') ? 'dist/' : 'docs/';
const worker=fs.readFileSync(base+'sw.js','utf8');
const section=/\/\/ AUTO START[\s\S]*?\/\/ AUTO END/;
if(!section.test(worker))throw Error('Missing worker inventory');
const hash=createHash('sha256').update(worker.replace(section,''));
const paths=fs.readdirSync(base,{recursive:true,withFileTypes:true})
 .filter(p=>p.isFile())
 .map(p=>require('node:path').relative(base,require('node:path').join(p.parentPath,p.name)).replaceAll('\\','/'))
 .filter(p=>p!=='sw.js'&&!p.startsWith('.')&&!p.startsWith('releases/')&&!p.endsWith('.txt')).sort();
for(const path of paths)hash.update(path+'\0').update(fs.readFileSync(base+path));
const files=paths.map(p=>p==='index.html'?'./':p);
const id=hash.digest('hex').slice(0,16);
const result=worker.replace(section,"// AUTO START\nconst BUILD = '"+id+"';\nconst FILES = "+JSON.stringify(files,null,1)+";\n// AUTO END");
if(process.argv.includes('--check')){
 if(result!==worker)throw Error('Run node tools/offline.cjs to rebuild the precache');
}else fs.writeFileSync(base+'sw.js',result);
console.log(files.length+' offline files / '+id);

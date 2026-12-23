// Lists the texts the app uses that have no translation yet, and the ones no longer used.
const fs=require('fs'),path=require('path');
const out=[];
const walk=(dir)=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);
 if(e.isDirectory()){if(e.name==='__tests__'||e.name==='demo')continue;walk(p);}
 else if(/\.(ts|tsx)$/.test(e.name)){const src=fs.readFileSync(p,'utf8');
 const lit=String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`;
 const trRe=new RegExp(String.raw`\btr\(\s*`+lit,'g');const countRe=new RegExp(String.raw`\btrCount\([^,]+,\s*`+lit+String.raw`\s*,\s*`+lit,'g');
 const un=(s)=>s.replace(/\\(.)/g,'$1');
 for(const m of src.matchAll(trRe))out.push([un(m[1]??m[2]??''),p]);
 for(const m of src.matchAll(countRe)){out.push([un(m[1]??m[2]??''),p]);out.push([un(m[3]??m[4]??''),p]);}}}};
walk('src');
const used=new Set(out.map(o=>o[0]));
const nl=JSON.parse(fs.readFileSync('src/i18n/nl.json','utf8'));
const missing=[...new Map(out.filter(o=>!(o[0] in nl)).map(o=>[o[0],o[1]])).entries()];
const unused=Object.keys(nl).filter(k=>!used.has(k)&&!k.startsWith('data:'));
console.log('MISSING',missing.length);for(const [k,p] of missing)console.log('  '+path.basename(p)+' | '+k);
console.log('UNUSED',unused.length);
const de=JSON.parse(fs.readFileSync('src/i18n/de.json','utf8')),fr=JSON.parse(fs.readFileSync('src/i18n/fr.json','utf8'));
for(const k of unused)console.log('  '+k+'\n      nl: '+nl[k]+'\n      de: '+de[k]+'\n      fr: '+fr[k]);

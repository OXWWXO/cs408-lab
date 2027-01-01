import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
let html = await readFile(path.join(root, 'index.html'), 'utf8');
import vm from 'node:vm';
import { mkdir } from 'node:fs/promises';
const sources=[
  "exams/ds.js",
  "exams/prompts-ds.js",
  "exams/prompts-arch.js",
  "exams/arch.js",
  "exams/os.js",
  "exams/prompts-os.js",
  "exams/net.js",
  "exams/prompts-net.js"
];
const records = await Promise.all([...sources,'exams/runs.js','exam.js'].map(f=>readFile(f,'utf8')));
const {bank,groups}=vm.runInNewContext(records.join('\n')+';({bank:EXAM_BANK,groups:EXAM_GROUPS})');
await mkdir('chapters',{recursive:true});
for(const index of new Set(bank.map(q=>q.chapter))){
  const payload=bank.filter(q=>q.chapter===index).map(({id,prompt,steps})=>({id,prompt,steps}));
  await writeFile('chapters/'+index+'.js','hydrateExam('+JSON.stringify(payload)+');\n');
}
const catalog=bank.map(({prompt,steps,...q})=>({...q,count:steps.length}));
await writeFile('catalog.js','const examCatalog='+JSON.stringify({catalog,groups:groups.map(g=>g.slice(0,2))})+';\n');
html=html.replace('<script defer src="catalog.js"></script>',()=>sources.map(f=>'<script defer src="'+f+'"></script>').join('\n'));
const styles = await readFile(path.join(root, 'style.css'), 'utf8');
const brand = await readFile(path.join(root, 'brand.svg'));
const brandData = `data:image/svg+xml;base64,${brand.toString('base64')}`;
const scriptPaths = [...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map((match) => match[1]);
const scripts = await Promise.all(scriptPaths.map((relativePath) => readFile(path.join(root, relativePath), 'utf8')));

html = html.replace(/\s*<link rel="manifest" href="manifest\.json"\s*\/>/i, '');
html = html.replace(/\s*<script data-pwa-sw>[\s\S]*?<\/script>/i, '');
html = html.replace(/\s*<link rel="stylesheet" href="style\.css"\s*\/>/i, '');
html = html.replace(/\s*<script defer src="[^"]+"><\/script>/g, '');
html = html.replaceAll('href="brand.svg"', `href="${brandData}"`);
html = html.replaceAll('src="brand.svg"', `src="${brandData}"`);
// Use callbacks so tokens such as $$ in the embedded sources stay literal.
html = html.replace('</head>', () => `<style>\n${styles.replace(/<\/style/gi, '<\\/style')}\n</style>\n  </head>`);
const scriptBlocks = scriptPaths.map((relativePath, index) =>
  `\n<script>\n/* ${relativePath} */\n${scripts[index].replace(/<\/script/gi, '<\\/script')}\n</script>`,
).join('\n');
html = html.replace('</body>', () => `${scriptBlocks}\n</body>`);
html = html.replace(/^[\t ]+$/gm, '');
await writeFile(path.join(root, 'CS408Lab.html'), html, 'utf8');
console.log(`Built CS408Lab.html with ${scriptPaths.length} scripts and ${Math.round(Buffer.byteLength(html) / 1024)} KB.`);

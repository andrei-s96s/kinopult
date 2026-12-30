import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const { version } = JSON.parse(readFileSync('package.json','utf8'));
const source = readFileSync('src/kinopult.js');
if (!/^\d+\.\d+\.\d+(?:-beta\.\d+)?$/.test(version) || !source.toString('utf8').includes("var VERSION = '"+version+"';")) throw Error('Version mismatch');
const files = ['docs/kinopult.js','docs/beta/kinopult.js','docs/v'+version+'/kinopult.js'];
const check = process.argv.includes('--check');
for (const file of files) {
  if (existsSync(file) && readFileSync(file).equals(source)) continue;
  if (check) throw Error('Distribution differs: '+file);
  if (file.startsWith('docs/v') && existsSync(file)) throw Error('Never overwrite a pinned release; increment the version: '+file);
  mkdirSync(dirname(file),{recursive:true});
  writeFileSync(file,source);
}
console.log('KinoPult '+version+' '+createHash('sha256').update(source).digest('hex'));

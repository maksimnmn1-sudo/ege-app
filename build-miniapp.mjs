import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const files = ['index.html', 'app.js', 'data.js', 'storage.js', 'config.js', 'extras.js', 'mascot.js', 'style.css', 'theme.css', 'sw.js', 'legal.js', 'legal.html'];
const databases = [
  'data_russian_language.js', 'data_social_studies.js', 'data_math_profile.js', 'data_math_basic.js',
  'data_history.js', 'data_biology.js', 'data_informatics.js', 'data_english.js'
];

await mkdir(join(dist, 'db'), { recursive: true });
// Не публикуем ничего лишнего, включая приватные файлы или код серверного бота.
for (const [dir, allowed] of [[dist, [...files, 'db']], [join(dist, 'db'), databases]]) {
  const unexpected = (await readdir(dir)).filter(name => !allowed.includes(name));
  if (unexpected.length) throw new Error(`В каталоге сборки есть посторонние файлы: ${unexpected.join(', ')}`);
}
for (const file of files) await copyFile(join(root, file), join(dist, file));
for (const file of databases) await copyFile(join(root, 'db', file), join(dist, 'db', file));

const config = await readFile(join(dist, 'config.js'), 'utf8');
await writeFile(join(dist, 'config.js'), config
  .replace(/PAYMENTS_SERVERLESS:\s*false/, 'PAYMENTS_SERVERLESS: true')
  .replace(/ALLOW_PASSWORD_UNLOCK:\s*true/, 'ALLOW_PASSWORD_UNLOCK: false'));
const app = await readFile(join(dist, 'app.js'), 'utf8');
await writeFile(join(dist, 'app.js'), app.replace(/const UNLOCK_PASSWORD = '[^']*';/, "const UNLOCK_PASSWORD = '';"));
console.log('Готова сборка dist/ с включённой оплатой для будущего развёртывания.');

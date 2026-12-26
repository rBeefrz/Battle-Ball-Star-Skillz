import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { build } from 'esbuild';

const PORT = Number(process.env.PORT ?? 5173);
const RECORDED_MOTION = 'art/source/motion.json';
const ART_TYPES = /\.(png|webp|jpe?g)$/;
const NOT_IN_GAME = /^(source|concepts|inspiration)\//;

/** Exposes every picture in /art as a data URL, keyed by its path without the extension. */
const artPlugin = {
  name: 'art',
  setup({ onResolve, onLoad }) {
    onResolve({ filter: /^virtual:art$/ }, () => ({ path: 'art', namespace: 'art' }));
    onLoad({ filter: /.*/, namespace: 'art' }, async () => {
      const files = (await readdir('art', { recursive: true }))
        .map((file) => file.replaceAll('\\', '/'))
        .filter((file) => ART_TYPES.test(file) && !NOT_IN_GAME.test(file));
      const entries = await Promise.all(files.map(async (file) => [file.replace(ART_TYPES, ''), await toDataUrl(file)]));
      return { contents: JSON.stringify(Object.fromEntries(entries)), loader: 'json' };
    });
  },
};

/** Recorded movement baked by `npm run motion`. It stays out of git, so it is often not there. */
const motionPlugin = {
  name: 'motion',
  setup({ onResolve, onLoad }) {
    onResolve({ filter: /^virtual:motion$/ }, () => ({ path: 'motion', namespace: 'motion' }));
    onLoad({ filter: /.*/, namespace: 'motion' }, async () => {
      const hasRecordings = existsSync(RECORDED_MOTION);
      if (!hasRecordings) console.log('No recorded movement found: using the built-in animation');
      return { contents: hasRecordings ? await readFile(RECORDED_MOTION, 'utf8') : '{}', loader: 'json' };
    });
  },
};

async function toDataUrl(file) {
  const extension = file.split('.').pop().replace('jpg', 'jpeg');
  return `data:image/${extension};base64,${(await readFile(`art/${file}`)).toString('base64')}`;
}

/** Bundles the whole game into one self-contained HTML page. */
async function buildPage() {
  const result = await build({
    entryPoints: ['src/main.ts'], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, plugins: [artPlugin, motionPlugin],
    loader: { '.woff2': 'dataurl' },
  });
  const script = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
  const shell = await readFile('src/index.html', 'utf8');
  return shell.replace('/*GAME*/', () => script);
}

async function serve() {
  createServer(async (_request, response) => {
    try {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(await buildPage());
    } catch (error) {
      response.end(`<pre>${String(error).replaceAll('<', '&lt;')}</pre>`);
    }
  }).listen(PORT, '127.0.0.1', () => console.log(`Play at http://localhost:${PORT} (refresh to rebuild)`));
}

if (process.argv.includes('--serve')) {
  await serve();
} else {
  await mkdir('dist', { recursive: true });
  await writeFile('dist/index.html', await buildPage());
  console.log('Built dist/index.html');
}

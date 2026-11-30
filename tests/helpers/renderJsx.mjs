import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const OUT_DIR = path.join(process.cwd(), 'node_modules', '.cache', 'pof-jsx-tests');

export async function importJsx(entryPath) {
  mkdirSync(OUT_DIR, { recursive: true });
  const outfile = path.join(OUT_DIR, `${path.basename(entryPath, '.jsx')}-${process.pid}-${Date.now()}.mjs`);
  await build({
    entryPoints: [entryPath], bundle: true, format: 'esm', platform: 'node', outfile, jsx: 'automatic',
    external: ['react', 'react-dom', 'react/jsx-runtime'], logLevel: 'silent',
  });
  return import(pathToFileURL(outfile).href);
}

const PRELOAD_LINKS = /^(?:<link rel="preload"[^>]*\/>)+/;

export function render(Component, props) {
  return renderToStaticMarkup(createElement(Component, props)).replace(PRELOAD_LINKS, '');
}

import { lstat, open, readFile, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';

const protectedTrees = ['site', 'scripts', 'tests', 'docs', '.git', '.github', 'node_modules'];
const inside = (dir, target) => {
  const rel = path.relative(dir, target);
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
};

// Both old and current builds put this signature in JS and CSS before checking the size budget.
// Read only that prefix. A failed budget check may leave the HTML and worker unstamped.
async function hasBanner(file, chunk = '') {
  const label = chunk ? 'chunk ' + chunk + ', loaded by lazy-chunks.js' : 'bundled by scripts/build.mjs';
  const banner = Buffer.from('/* Night City // RED — ' + label + '; sources in site/. */');
  const handle = await open(file, 'r');
  try {
    const bytes = Buffer.alloc(banner.length);
    await handle.read(bytes);
    return bytes.equals(banner);
  } finally { await handle.close(); }
}

async function replaceable(root, out) {
  const entries = await readdir(out, { withFileTypes: true });
  if (!entries.length) return true;
  const required = ['index.html', 'manifest.webmanifest', 'sw.js', 'nc-red.js', 'nc-red.css'];
  if (!required.every(name => entries.some(entry => entry.name === name && entry.isFile()))) return false;
  for (const name of ['nc-red.js', 'nc-red.css']) if (!await hasBanner(path.join(out, name))) return false;

  // The previous worker lists its own assets, including chunks that may have since been removed.
  // Refuse unrelated files mixed into a genuine build, including hidden files and nested folders.
  const worker = await readFile(path.join(out, 'sw.js'), 'utf8');
  const pending = worker.includes('const PRECACHE = __PRECACHE__;');
  const known = new Set([...required, '404.html', '.nojekyll']);
  if (!pending) {
    const list = worker.match(/^const PRECACHE = (\[.*\]);$/m);
    if (!list) return false;
    try {
      for (const url of JSON.parse(list[1])) known.add(url.split('?')[0]);
    } catch { return false; }
  }
  async function containsOnlyAssets(files, prefix = '') {
    if (!files.length) return false;
    for (const entry of files) {
      const name = prefix + entry.name;
      if (entry.isDirectory()) {
        const children = await readdir(path.join(out, name), { withFileTypes: true });
        if (!await containsOnlyAssets(children, name + '/')) return false;
      } else if (!entry.isFile()) return false;
      else if (!known.has(name)) {
        const chunk = pending && name.match(/^nc-([a-z][a-z0-9-]*)\.js$/);
        if (chunk && await hasBanner(path.join(out, name), chunk[1])) continue;
        // Runtime-only assets and files copied before a failed budget check still exist in site/.
        if (!pending && !name.startsWith('vendor/pdfjs/')) return false;
        const source = await lstat(path.join(root, 'site', name)).catch(() => null);
        if (!source?.isFile()) return false;
      }
    }
    return true;
  }
  return containsOnlyAssets(entries);
}

// The builder replaces its output directory. Check both the spelling supplied by the caller and
// the real destination through parent symlinks or Windows junctions, even for a new subdirectory.
export async function assertBuildOutput(root, out) {
  const unsafe = () => { throw new Error('Unsafe build output: choose an empty directory or a previous Night City build. Got ' + out); };
  const check = (base, dest) => {
    if (inside(dest, base) || protectedTrees.some(dir => inside(path.join(base, dir), dest))) unsafe();
  };
  check(root, out);
  let ancestor = out;
  for (;;) {
    let info;
    try { info = await lstat(ancestor); }
    catch (error) {
      if (error.code !== 'ENOENT' || path.dirname(ancestor) === ancestor) throw error;
      ancestor = path.dirname(ancestor);
      continue;
    }
    // Never remove an individual file or the link itself, even when it points at an allowed directory.
    if (ancestor === out && !info.isDirectory()) unsafe();
    const dest = path.join(await realpath(ancestor), path.relative(ancestor, out));
    check(await realpath(root), dest);
    // A project may itself link to its sources outside the checkout.
    for (const name of protectedTrees) {
      let tree;
      try { tree = await realpath(path.join(root, name)); }
      catch (error) {
        if (error.code === 'ENOENT') continue;
        throw error;
      }
      if (inside(dest, tree) || inside(tree, dest)) unsafe();
    }
    if (ancestor === out && !await replaceable(root, out)) unsafe();
    return;
  }
}

import { build } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import './audit.mjs'
import './notices.mjs'

// An ES module with no imports can run from file://. Put each asset in a Blob
// so the WebGL renderer, HTMLAudio and fetch work without a local HTTP server.
const result = await build({
  logLevel: 'error',
  build: {
    write: false,
    copyPublicDir: false,
    assetsInlineLimit: 0,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const chunks = result.output.filter(f => f.type === 'chunk')
assert.equal(chunks.length, 1)
const pack = {}
for (const { relativePath } of JSON.parse(readFileSync('assets-manifest.json', 'utf8'))) {
  pack[relativePath.slice(7)] = readFileSync('public/' + relativePath).toString('base64')
}
const style = result.output.find(f => f.fileName.endsWith('.css')).source
const css = style
  .replace(/,\s*url\([^)]*\.woff\)\s*format\(["']?woff["']?\)/g, '')
  .replace(/url\(([^)]+)\)/g, (_, raw) => {
    const url = raw.replace(/['"]/g, '')
    if (url.endsWith('.woff2')) {
      const f = result.output.find(v => v.fileName.endsWith('/' + url.split('/').at(-1)))
      return 'url(data:font/woff2;base64,' + Buffer.from(f.source).toString('base64') + ')'
    }
    const file = Object.keys(pack).find(name => url.endsWith(name))
    assert.ok(file, 'Not embedded: ' + url)
    return 'var(--' + file.replaceAll(/[\/.]/g, '-') + ')'
  })
const script = `
const files = globalThis.astralFiles=Object.create(null);
for(const [name,text] of Object.entries(${JSON.stringify(pack)})){
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),ch=>ch.charCodeAt(0));
  const type=name.endsWith('.ogg')?'audio/ogg':'image/webp';
  const url=files[name]=URL.createObjectURL(new Blob([bytes],{type}));
  if(type==='image/webp')document.documentElement.style.setProperty('--'+name.replaceAll('/','-').replace('.','-'),'url('+url+')');
}
`
const licenses = readFileSync('public/THIRD_PARTY_NOTICES.txt', 'utf8')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
const doc = readFileSync('index.html', 'utf8')
  .replace(/href="\.\/assets\/([^"]+\.webp)"/g, (_, name) => {
    assert.ok(pack[name], 'Missing icon: ' + name)
    return 'href="data:image/webp;base64,' + pack[name] + '"'
  })
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    /  <script type="module".*<\/script>/,
    () =>
      '<pre hidden>' +
      licenses +
      '</pre><script>' +
      script +
      '</script><script type="module">' +
      chunks[0].code.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
mkdirSync('release', { recursive: true })
writeFileSync('release/Astral-Requiem.html', doc)
console.log('release/Astral-Requiem.html', (Buffer.byteLength(doc) / 1048576).toFixed(1), 'MiB')

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const notes = ['Astral Requiem · Third-party software and fonts']
for (const [dir, pkg] of Object.entries(lock.packages)) {
  if (!dir || pkg.dev) continue
  const name = dir.replace('node_modules/', '')
  const file = readdirSync(dir).find(f => /^licen[cs]e(\.md|\.txt)?$/i.test(f))
  let text
  if (file) text = readFileSync(dir + '/' + file, 'utf8')
  else if (name === '@pixi/colord') {
    text =
      'Copyright (c) Vlad Shilov\n\n' +
      readFileSync('node_modules/react/LICENSE', 'utf8')
        .split('Permission is hereby')
        .map((s, i) => (i ? 'Permission is hereby' + s : ''))
        .join('')
  } else throw new Error('Missing LICENSE for ' + name)
  notes.push([name + ' ' + pkg.version + ' (' + pkg.license + ')', text.trim()].join('\n'))
}
writeFileSync('public/THIRD_PARTY_NOTICES.txt', notes.join('\n\n----------------------\n\n'))

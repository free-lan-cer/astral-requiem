// The offline build provides in-memory blob URLs. Web builds use relative paths.
declare global {
  var astralFiles: Record<string, string> | undefined
}
export function asset(name: string) {
  return globalThis.astralFiles?.[name] ?? './assets/' + name + (name.endsWith('.ogg') ? '?v=220' : '')
}
export const picture = (id: string) => asset(id + '.webp')
export const background = (id: string) => 'url("' + picture(id) + '")'

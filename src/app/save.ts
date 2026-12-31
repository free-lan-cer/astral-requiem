import { stages } from '../data/stages'
import { levels, type Level } from '../data/patterns'
import { clamp } from '../game/core/pool'

export type Options = { bgm: number; sfx: number; shake: boolean; dim: boolean }
export type Profile = {
  version: 1
  options: Options
  best: Record<Level, number>
  cleared: Record<Level, number>
}
export const saveKey = 'astral-requiem.1'
export function initial(): Profile {
  return {
    version: 1,
    options: { bgm: 55, sfx: 46, shake: true, dim: false },
    best: { easy: 0, normal: 0, hard: 0 },
    cleared: { easy: 0, normal: 0, hard: 0 },
  }
}
export function restore(storage?: Pick<Storage, 'getItem'>): Profile {
  const p = initial()
  try {
    const data = JSON.parse((storage ?? localStorage).getItem(saveKey) ?? 'null')
    if (data?.version !== 1) return p
    for (const level of levels) {
      if (Number.isSafeInteger(data.best?.[level])) p.best[level] = Math.max(0, data.best[level])
      if (Number.isInteger(data.cleared?.[level])) p.cleared[level] = clamp(data.cleared[level], 0, stages.length)
    }
    for (const k of ['bgm', 'sfx'] as const)
      if (Number.isFinite(data.options?.[k])) p.options[k] = clamp(data.options[k], 0, 100)
    for (const k of ['shake', 'dim'] as const)
      if (typeof data.options?.[k] === 'boolean') p.options[k] = data.options[k]
  } catch {
    return initial()
  }
  return p
}
export function save(data: Profile) {
  try {
    localStorage.setItem(saveKey, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

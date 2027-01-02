import type { Level } from '../../data/patterns'

// Boss difficulty increases simultaneous rows and density. Extra attacks
// retain fixed trajectories and slower main shapes leave time to read them.
export const bossRules = {
  easy: {
    rows: 1,
    columns: 10,
    stride: 48,
    corridor: 132,
    extraTicks: 14,
    mainSpeed: 0.94,
    refugeStride: 15,
  },
  normal: {
    rows: 2,
    columns: 2,
    stride: 37,
    corridor: 128,
    extraTicks: 14,
    mainSpeed: 0.94,
    refugeStride: 12,
  },
  hard: {
    rows: 3,
    columns: 5,
    stride: 29,
    corridor: 125,
    extraTicks: 14,
    mainSpeed: 0.94,
    refugeStride: 10,
  },
} satisfies Record<Level, object>

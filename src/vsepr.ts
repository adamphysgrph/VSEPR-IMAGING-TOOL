/** VSEPR geometry lookup for a central atom with bonding domains + lone pairs. */

export type MoleculeState = {
  bonds: number
  lonePairs: number
  centralLabel: string
  ligandLabel: string
  title: string
}

export type VseprResult = {
  stericNumber: number
  axe: string
  electronGeometry: string
  molecularGeometry: string
  bondAngle: string
  description: string
  valid: boolean
}

export const MAX_BONDS = 6
export const MAX_LONE_PAIRS = 4
export const MAX_DOMAINS = 6

const TABLE: Record<
  string,
  Omit<VseprResult, 'stericNumber' | 'axe' | 'valid'>
> = {
  '2-0': {
    electronGeometry: 'Linear',
    molecularGeometry: 'Linear',
    bondAngle: '180°',
    description: 'Two bonding domains push to opposite sides of the central atom.',
  },
  '3-0': {
    electronGeometry: 'Trigonal planar',
    molecularGeometry: 'Trigonal planar',
    bondAngle: '120°',
    description: 'Three bonding domains sit in a flat triangle around the center.',
  },
  '2-1': {
    electronGeometry: 'Trigonal planar',
    molecularGeometry: 'Bent',
    bondAngle: '~120°',
    description: 'One lone pair squeezes the two bonds into a bent shape.',
  },
  '4-0': {
    electronGeometry: 'Tetrahedral',
    molecularGeometry: 'Tetrahedral',
    bondAngle: '109.5°',
    description: 'Four bonding domains fill a tetrahedron — classic methane geometry.',
  },
  '3-1': {
    electronGeometry: 'Tetrahedral',
    molecularGeometry: 'Trigonal pyramidal',
    bondAngle: '~107°',
    description: 'A lone pair occupies one tetrahedral corner, leaving a pyramid of bonds.',
  },
  '2-2': {
    electronGeometry: 'Tetrahedral',
    molecularGeometry: 'Bent',
    bondAngle: '~104.5°',
    description: 'Two lone pairs bend the remaining bonds — water’s familiar V shape.',
  },
  '5-0': {
    electronGeometry: 'Trigonal bipyramidal',
    molecularGeometry: 'Trigonal bipyramidal',
    bondAngle: '90° / 120°',
    description: 'Five domains: three equatorial plus two axial positions.',
  },
  '4-1': {
    electronGeometry: 'Trigonal bipyramidal',
    molecularGeometry: 'Seesaw',
    bondAngle: '~90° / ~120°',
    description: 'The lone pair prefers an equatorial site, tipping the molecule into a seesaw.',
  },
  '3-2': {
    electronGeometry: 'Trigonal bipyramidal',
    molecularGeometry: 'T-shaped',
    bondAngle: '~90°',
    description: 'Two equatorial lone pairs leave three bonds in a T arrangement.',
  },
  '2-3': {
    electronGeometry: 'Trigonal bipyramidal',
    molecularGeometry: 'Linear',
    bondAngle: '180°',
    description: 'Three equatorial lone pairs leave only the axial bonds — a straight line.',
  },
  '6-0': {
    electronGeometry: 'Octahedral',
    molecularGeometry: 'Octahedral',
    bondAngle: '90°',
    description: 'Six bonding domains point to the vertices of an octahedron.',
  },
  '5-1': {
    electronGeometry: 'Octahedral',
    molecularGeometry: 'Square pyramidal',
    bondAngle: '~90°',
    description: 'One lone pair leaves five bonds in a square pyramid.',
  },
  '4-2': {
    electronGeometry: 'Octahedral',
    molecularGeometry: 'Square planar',
    bondAngle: '90°',
    description: 'Two opposite lone pairs leave four bonds in a flat square.',
  },
}

export function classify(bonds: number, lonePairs: number): VseprResult {
  const stericNumber = bonds + lonePairs
  const axe = `AX${bonds}${lonePairs > 0 ? `E${lonePairs === 1 ? '' : lonePairs}` : ''}`
  const key = `${bonds}-${lonePairs}`
  const entry = TABLE[key]

  if (!entry || stericNumber < 2 || stericNumber > MAX_DOMAINS) {
    return {
      stericNumber,
      axe,
      electronGeometry: '—',
      molecularGeometry: 'Incomplete',
      bondAngle: '—',
      description:
        stericNumber < 2
          ? 'Add bonds or lone pairs until there are at least two electron domains.'
          : 'VSEPR models for intro chemistry usually stop at six electron domains.',
      valid: false,
    }
  }

  return {
    stericNumber,
    axe,
    ...entry,
    valid: true,
  }
}

/** Unit vectors for bonding domains in a 2D projection of common VSEPR shapes. */
export function bondDirections(
  bonds: number,
  lonePairs: number,
): { x: number; y: number }[] {
  const steric = bonds + lonePairs
  const result = classify(bonds, lonePairs)

  // Prefer molecular geometry for drawing bond endpoints when valid.
  const shape = result.valid ? result.molecularGeometry : 'fallback'

  switch (shape) {
    case 'Linear':
      return [
        { x: 1, y: 0 },
        { x: -1, y: 0 },
      ].slice(0, bonds)
    case 'Trigonal planar':
      return [
        { x: 0, y: -1 },
        { x: 0.866, y: 0.5 },
        { x: -0.866, y: 0.5 },
      ].slice(0, bonds)
    case 'Bent':
      if (steric === 3) {
        return [
          { x: 0.866, y: 0.5 },
          { x: -0.866, y: 0.5 },
        ]
      }
      // water-like
      return [
        { x: 0.72, y: 0.7 },
        { x: -0.72, y: 0.7 },
      ]
    case 'Tetrahedral':
      return [
        { x: 0, y: -1 },
        { x: 0.94, y: 0.34 },
        { x: -0.94, y: 0.34 },
        { x: 0, y: 0.85 },
      ].slice(0, bonds)
    case 'Trigonal pyramidal':
      return [
        { x: 0, y: 0.95 },
        { x: 0.9, y: -0.35 },
        { x: -0.9, y: -0.35 },
      ]
    case 'Trigonal bipyramidal':
      return [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: 1, y: 0 },
        { x: -0.5, y: 0.15 },
        { x: -0.5, y: -0.15 },
      ].slice(0, bonds)
    case 'Seesaw':
      return [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: 0.95, y: 0.1 },
        { x: -0.7, y: 0.2 },
      ]
    case 'T-shaped':
      return [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: 1, y: 0 },
      ]
    case 'Octahedral':
      return [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0.55, y: 0.55 },
        { x: -0.55, y: -0.55 },
      ].slice(0, bonds)
    case 'Square pyramidal':
      return [
        { x: 0, y: -0.95 },
        { x: 1, y: 0.15 },
        { x: -1, y: 0.15 },
        { x: 0.55, y: 0.85 },
        { x: -0.55, y: 0.85 },
      ]
    case 'Square planar':
      return [
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: -1 },
      ]
    default:
      return evenlySpaced(bonds)
  }
}

/** Lone-pair lobe directions — fill remaining electron-domain slots. */
export function lonePairDirections(
  bonds: number,
  lonePairs: number,
): { x: number; y: number }[] {
  const steric = bonds + lonePairs
  if (lonePairs <= 0) return []

  const result = classify(bonds, lonePairs)
  const mol = result.valid ? result.molecularGeometry : ''

  // Hand-tuned placements so lobes don't overlap drawn bonds.
  if (mol === 'Bent' && steric === 3) {
    return [{ x: 0, y: -1 }]
  }
  if (mol === 'Bent' && steric === 4) {
    return [
      { x: 0.45, y: -0.9 },
      { x: -0.45, y: -0.9 },
    ]
  }
  if (mol === 'Trigonal pyramidal') {
    return [{ x: 0, y: -1 }]
  }
  if (mol === 'Seesaw') {
    return [{ x: -0.95, y: -0.15 }]
  }
  if (mol === 'T-shaped') {
    return [
      { x: -0.85, y: 0.35 },
      { x: -0.85, y: -0.35 },
    ]
  }
  if (mol === 'Linear' && steric === 5) {
    return [
      { x: 0.7, y: 0.55 },
      { x: -0.35, y: 0.75 },
      { x: -0.35, y: -0.75 },
    ]
  }
  if (mol === 'Square pyramidal') {
    return [{ x: 0, y: 0.15 }]
  }
  if (mol === 'Square planar') {
    return [
      { x: 0.55, y: 0.55 },
      { x: -0.55, y: -0.55 },
    ]
  }

  // Generic: place opposite of bond cluster / evenly around.
  const bondDirs = bondDirections(bonds, 0)
  const usedAngles = bondDirs.map((d) => Math.atan2(d.y, d.x))
  const candidates = evenlySpaced(Math.max(steric, lonePairs + bonds))
  const free = candidates.filter((c) => {
    const a = Math.atan2(c.y, c.x)
    return usedAngles.every((u) => angularDistance(a, u) > 0.45)
  })
  return free.slice(0, lonePairs)
}

function evenlySpaced(n: number): { x: number; y: number }[] {
  if (n <= 0) return []
  return Array.from({ length: n }, (_, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n
    return { x: Math.cos(angle), y: Math.sin(angle) }
  })
}

function angularDistance(a: number, b: number): number {
  let d = Math.abs(a - b) % (Math.PI * 2)
  if (d > Math.PI) d = Math.PI * 2 - d
  return d
}

export const PRESETS: { name: string; state: MoleculeState; tip: string }[] = [
  {
    name: 'CO₂',
    tip: 'Linear · AX₂',
    state: {
      bonds: 2,
      lonePairs: 0,
      centralLabel: 'C',
      ligandLabel: 'O',
      title: 'Carbon dioxide',
    },
  },
  {
    name: 'BF₃',
    tip: 'Trigonal planar · AX₃',
    state: {
      bonds: 3,
      lonePairs: 0,
      centralLabel: 'B',
      ligandLabel: 'F',
      title: 'Boron trifluoride',
    },
  },
  {
    name: 'CH₄',
    tip: 'Tetrahedral · AX₄',
    state: {
      bonds: 4,
      lonePairs: 0,
      centralLabel: 'C',
      ligandLabel: 'H',
      title: 'Methane',
    },
  },
  {
    name: 'NH₃',
    tip: 'Trigonal pyramidal · AX₃E',
    state: {
      bonds: 3,
      lonePairs: 1,
      centralLabel: 'N',
      ligandLabel: 'H',
      title: 'Ammonia',
    },
  },
  {
    name: 'H₂O',
    tip: 'Bent · AX₂E₂',
    state: {
      bonds: 2,
      lonePairs: 2,
      centralLabel: 'O',
      ligandLabel: 'H',
      title: 'Water',
    },
  },
  {
    name: 'PCl₅',
    tip: 'Trigonal bipyramidal · AX₅',
    state: {
      bonds: 5,
      lonePairs: 0,
      centralLabel: 'P',
      ligandLabel: 'Cl',
      title: 'Phosphorus pentachloride',
    },
  },
  {
    name: 'SF₆',
    tip: 'Octahedral · AX₆',
    state: {
      bonds: 6,
      lonePairs: 0,
      centralLabel: 'S',
      ligandLabel: 'F',
      title: 'Sulfur hexafluoride',
    },
  },
  {
    name: 'XeF₄',
    tip: 'Square planar · AX₄E₂',
    state: {
      bonds: 4,
      lonePairs: 2,
      centralLabel: 'Xe',
      ligandLabel: 'F',
      title: 'Xenon tetrafluoride',
    },
  },
]

export const DEFAULT_STATE: MoleculeState = {
  bonds: 4,
  lonePairs: 0,
  centralLabel: 'C',
  ligandLabel: 'H',
  title: 'Student model',
}

export function canAddBond(state: MoleculeState): boolean {
  return state.bonds < MAX_BONDS && state.bonds + state.lonePairs < MAX_DOMAINS
}

export function canAddLonePair(state: MoleculeState): boolean {
  return (
    state.lonePairs < MAX_LONE_PAIRS &&
    state.bonds + state.lonePairs < MAX_DOMAINS
  )
}

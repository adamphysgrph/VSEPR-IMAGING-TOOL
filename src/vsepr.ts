/** VSEPR geometry for a generic central atom (bonds + lone pairs). */

export type Vec3 = { x: number; y: number; z: number }

export type MoleculeState = {
  bonds: number
  lonePairs: number
  title: string
}

export type VseprResult = {
  stericNumber: number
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
  Omit<VseprResult, 'stericNumber' | 'valid'>
> = {
  '2-0': {
    electronGeometry: 'Linear',
    molecularGeometry: 'Linear',
    bondAngle: '180°',
    description: 'Two bonding domains push to opposite sides of the nucleus.',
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
    description: 'Four bonding domains fill a tetrahedron around the nucleus.',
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
    description: 'Two lone pairs bend the remaining bonds into a V shape.',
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
    description: 'The lone pair prefers an equatorial site, tipping the model into a seesaw.',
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
  const key = `${bonds}-${lonePairs}`
  const entry = TABLE[key]

  if (!entry || stericNumber < 2 || stericNumber > MAX_DOMAINS) {
    return {
      stericNumber,
      electronGeometry: '—',
      molecularGeometry: 'Incomplete',
      bondAngle: '—',
      description:
        stericNumber < 2
          ? 'Add bonds or lone pairs until there are at least two electron domains.'
          : 'Intro VSEPR models usually stop at six electron domains.',
      valid: false,
    }
  }

  return {
    stericNumber,
    ...entry,
    valid: true,
  }
}

function v(x: number, y: number, z: number): Vec3 {
  return { x, y, z }
}

function norm(vec: Vec3): Vec3 {
  const len = Math.hypot(vec.x, vec.y, vec.z) || 1
  return { x: vec.x / len, y: vec.y / len, z: vec.z / len }
}

/** Parent electron-domain slots for a steric number (unit vectors). */
function electronSlots(steric: number): Vec3[] {
  switch (steric) {
    case 2:
      return [v(1, 0, 0), v(-1, 0, 0)]
    case 3:
      return [
        v(1, 0, 0),
        v(-0.5, Math.sqrt(3) / 2, 0),
        v(-0.5, -Math.sqrt(3) / 2, 0),
      ]
    case 4:
      return [
        norm(v(1, 1, 1)),
        norm(v(1, -1, -1)),
        norm(v(-1, 1, -1)),
        norm(v(-1, -1, 1)),
      ]
    case 5:
      // Equatorial first (lone pairs prefer these), then axial.
      return [
        v(1, 0, 0),
        v(-0.5, Math.sqrt(3) / 2, 0),
        v(-0.5, -Math.sqrt(3) / 2, 0),
        v(0, 0, 1),
        v(0, 0, -1),
      ]
    case 6:
      // ±z first so two lone pairs land opposite (square planar).
      return [
        v(0, 0, 1),
        v(0, 0, -1),
        v(1, 0, 0),
        v(-1, 0, 0),
        v(0, 1, 0),
        v(0, -1, 0),
      ]
    default:
      return []
  }
}

/**
 * Split electron-domain slots into bond directions and lone-pair directions.
 * Lone pairs take preferred slots (equatorial in TBP, opposite in octahedral).
 */
export function domainLayout(
  bonds: number,
  lonePairs: number,
): { bonds: Vec3[]; lonePairs: Vec3[] } {
  const steric = bonds + lonePairs
  if (steric <= 0) return { bonds: [], lonePairs: [] }

  const slots =
    steric >= 2 && steric <= 6
      ? electronSlots(steric)
      : evenlyOnSphere(Math.max(steric, 1))

  // Lone pairs consume preferred slots first; bonds take the rest.
  const loneDirs = slots.slice(0, lonePairs)
  const bondDirs = slots.slice(lonePairs, lonePairs + bonds)
  return { bonds: bondDirs, lonePairs: loneDirs }
}

function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  }
}

/**
 * Principal symmetry axis for spinning (Cₙ / C∞).
 * Returned in the same frame as domainLayout directions.
 */
export function principalAxis(bonds: number, lonePairs: number): Vec3 {
  const layout = domainLayout(bonds, lonePairs)
  const { molecularGeometry: shape } = classify(bonds, lonePairs)
  const b = layout.bonds
  const lp = layout.lonePairs

  if (b.length === 0 && lp.length === 0) return v(0, 1, 0)

  switch (shape) {
    case 'Linear':
      // C∞ along the bond axis
      return b[0] ? norm(b[0]) : v(1, 0, 0)
    case 'Trigonal planar':
      // C₃ = normal to the plane (frisbee axis)
      if (b.length >= 2) return norm(cross(b[0], b[1]))
      return v(0, 0, 1)
    case 'Bent': {
      // C₂ along the in-plane bond bisector
      if (b.length >= 2) {
        const bisector = norm(add(b[0], b[1]))
        if (Math.hypot(bisector.x, bisector.y, bisector.z) > 0.2) return bisector
      }
      if (lp.length >= 1) return norm(lp[0])
      return v(0, 1, 0)
    }
    case 'Tetrahedral':
      // Spin about a C₃ (through one ligand)
      return b[0] ? norm(b[0]) : v(0, 1, 0)
    case 'Trigonal pyramidal':
      // C₃ through the lone pair
      return lp[0] ? norm(lp[0]) : v(0, 1, 0)
    case 'Trigonal bipyramidal':
      // C₃ = axial axis (last two slots when no LPs)
      if (b.length >= 5) return norm(add(b[3], { x: -b[4].x, y: -b[4].y, z: -b[4].z }))
      if (b.length >= 2) return norm(b[b.length - 1])
      return v(0, 0, 1)
    case 'Seesaw':
      // Axis through the equatorial lone pair
      return lp[0] ? norm(lp[0]) : v(0, 1, 0)
    case 'T-shaped':
      // C₂ along the unique equatorial stem (first bond after LPs)
      return b[0] ? norm(b[0]) : v(1, 0, 0)
    case 'Octahedral':
      // C₄ along one bond pair
      return b[0] ? norm(b[0]) : v(0, 0, 1)
    case 'Square pyramidal':
      // C₄ through the lone pair / apex
      return lp[0] ? norm(lp[0]) : v(0, 1, 0)
    case 'Square planar':
      // C₄ = normal to the plane (along the lone pairs)
      return lp[0] ? norm(lp[0]) : v(0, 0, 1)
    default: {
      if (lp.length > 0) return norm(lp[0])
      if (b.length >= 2) {
        const n = cross(b[0], b[1])
        if (Math.hypot(n.x, n.y, n.z) > 0.2) return norm(n)
      }
      return b[0] ? norm(b[0]) : v(0, 1, 0)
    }
  }
}

function evenlyOnSphere(n: number): Vec3[] {
  if (n <= 0) return []
  if (n === 1) return [v(0, 1, 0)]
  // Fibonacci sphere
  const out: Vec3[] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2
    const radius = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = golden * i
    out.push(v(Math.cos(theta) * radius, y, Math.sin(theta) * radius))
  }
  return out
}

export const PRESETS: { name: string; state: MoleculeState; tip: string }[] = [
  {
    name: 'Linear',
    tip: '2 bonds',
    state: { bonds: 2, lonePairs: 0, title: 'Linear' },
  },
  {
    name: 'Trigonal planar',
    tip: '3 bonds',
    state: { bonds: 3, lonePairs: 0, title: 'Trigonal planar' },
  },
  {
    name: 'Tetrahedral',
    tip: '4 bonds',
    state: { bonds: 4, lonePairs: 0, title: 'Tetrahedral' },
  },
  {
    name: 'Trigonal pyramidal',
    tip: '3 bonds · 1 lone pair',
    state: { bonds: 3, lonePairs: 1, title: 'Trigonal pyramidal' },
  },
  {
    name: 'Bent',
    tip: '2 bonds · 2 lone pairs',
    state: { bonds: 2, lonePairs: 2, title: 'Bent' },
  },
  {
    name: 'Trigonal bipyramidal',
    tip: '5 bonds',
    state: { bonds: 5, lonePairs: 0, title: 'Trigonal bipyramidal' },
  },
  {
    name: 'Seesaw',
    tip: '4 bonds · 1 lone pair',
    state: { bonds: 4, lonePairs: 1, title: 'Seesaw' },
  },
  {
    name: 'T-shaped',
    tip: '3 bonds · 2 lone pairs',
    state: { bonds: 3, lonePairs: 2, title: 'T-shaped' },
  },
  {
    name: 'Octahedral',
    tip: '6 bonds',
    state: { bonds: 6, lonePairs: 0, title: 'Octahedral' },
  },
  {
    name: 'Square planar',
    tip: '4 bonds · 2 lone pairs',
    state: { bonds: 4, lonePairs: 2, title: 'Square planar' },
  },
]

export const DEFAULT_STATE: MoleculeState = {
  bonds: 4,
  lonePairs: 0,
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

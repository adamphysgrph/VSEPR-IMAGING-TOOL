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
    bondAngle: '~87° / ~117°',
    description: 'The lone pair prefers an equatorial site, tipping the model into a seesaw.',
  },
  '3-2': {
    electronGeometry: 'Trigonal bipyramidal',
    molecularGeometry: 'T-shaped',
    bondAngle: '~87.5°',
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
    bondAngle: '~84.8° / ~89.5°',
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
  return adjustBondAnglesForLonePairs(
    { bonds: bondDirs, lonePairs: loneDirs },
    bonds,
    lonePairs,
  )
}

/** Nudge bonds to textbook angles when lone pairs compress the shape. */
function adjustBondAnglesForLonePairs(
  layout: { bonds: Vec3[]; lonePairs: Vec3[] },
  bonds: number,
  lonePairs: number,
): { bonds: Vec3[]; lonePairs: Vec3[] } {
  const shape = classify(bonds, lonePairs).molecularGeometry
  if (
    shape === 'Bent' &&
    layout.bonds.length === 2 &&
    lonePairs === 2
  ) {
    return {
      ...layout,
      bonds: setPairAngle(layout.bonds[0], layout.bonds[1], 104.5),
    }
  }
  if (
    shape === 'Bent' &&
    layout.bonds.length === 2 &&
    lonePairs === 1
  ) {
    return {
      ...layout,
      bonds: setPairAngle(layout.bonds[0], layout.bonds[1], 119),
    }
  }
  if (
    shape === 'Trigonal pyramidal' &&
    layout.bonds.length === 3 &&
    layout.lonePairs[0]
  ) {
    return {
      ...layout,
      bonds: setPyramidBondAngle(layout.bonds, layout.lonePairs[0], 107),
    }
  }
  if (
    shape === 'Seesaw' &&
    layout.bonds.length === 4 &&
    layout.lonePairs[0]
  ) {
    return {
      ...layout,
      bonds: setSeesawBondAngles(layout.bonds, layout.lonePairs[0]),
    }
  }
  if (shape === 'T-shaped' && layout.bonds.length === 3) {
    return {
      ...layout,
      bonds: setTShapedBondAngles(layout.bonds),
    }
  }
  if (
    shape === 'Square pyramidal' &&
    layout.bonds.length === 5 &&
    layout.lonePairs[0]
  ) {
    return {
      ...layout,
      bonds: setSquarePyramidalBondAngles(layout.bonds, layout.lonePairs[0]),
    }
  }
  return layout
}

/**
 * Square pyramidal: apical–basal angles near 84.8°, basal–basal near 89.5°.
 * Bond order from domainLayout is the apical bond, then the four basal bonds.
 */
function setSquarePyramidalBondAngles(bonds: Vec3[], lone: Vec3): Vec3[] {
  if (bonds.length < 5) return bonds
  const apex = norm({ x: -lone.x, y: -lone.y, z: -lone.z })
  const tilt = Math.cos((84.8 * Math.PI) / 180)
  const radial = Math.sqrt(Math.max(0, 1 - tilt * tilt))
  const basal = bonds.slice(1, 5).map((bond) => {
    let side = sub(bond, {
      x: apex.x * dot(bond, apex),
      y: apex.y * dot(bond, apex),
      z: apex.z * dot(bond, apex),
    })
    if (Math.hypot(side.x, side.y, side.z) < 1e-6) side = cross(apex, v(1, 0, 0))
    side = norm(side)
    return norm({
      x: apex.x * tilt + side.x * radial,
      y: apex.y * tilt + side.y * radial,
      z: apex.z * tilt + side.z * radial,
    })
  })
  return [apex, ...basal]
}

/**
 * T-shaped: axial–equatorial angles sit around 87–88°.
 * Bond order from domainLayout is the equatorial stem, then two axial bonds.
 */
function setTShapedBondAngles(bonds: Vec3[]): Vec3[] {
  if (bonds.length < 3) return bonds
  const eq = norm(bonds[0])
  let axis = sub(bonds[1], {
    x: eq.x * dot(bonds[1], eq),
    y: eq.y * dot(bonds[1], eq),
    z: eq.z * dot(bonds[1], eq),
  })
  if (Math.hypot(axis.x, axis.y, axis.z) < 1e-6) axis = cross(eq, v(0, 1, 0))
  axis = norm(axis)
  if (dot(axis, bonds[1]) < 0) {
    axis = { x: -axis.x, y: -axis.y, z: -axis.z }
  }

  const sinPhi = Math.cos((87.5 * Math.PI) / 180)
  const cosPhi = Math.sqrt(Math.max(0, 1 - sinPhi * sinPhi))
  const top = norm({
    x: axis.x * cosPhi + eq.x * sinPhi,
    y: axis.y * cosPhi + eq.y * sinPhi,
    z: axis.z * cosPhi + eq.z * sinPhi,
  })
  const bot = norm({
    x: axis.x * -cosPhi + eq.x * sinPhi,
    y: axis.y * -cosPhi + eq.y * sinPhi,
    z: axis.z * -cosPhi + eq.z * sinPhi,
  })
  return [eq, top, bot]
}

/**
 * Seesaw: equatorial pair at ~117°, axial–equatorial at ~87°.
 * Bond order from domainLayout is two equatorial, then two axial.
 */
function setSeesawBondAngles(bonds: Vec3[], lone: Vec3): Vec3[] {
  if (bonds.length < 4) return bonds
  const L = norm(lone)
  let axis = sub(bonds[2], {
    x: L.x * dot(bonds[2], L),
    y: L.y * dot(bonds[2], L),
    z: L.z * dot(bonds[2], L),
  })
  if (Math.hypot(axis.x, axis.y, axis.z) < 1e-6) axis = cross(L, v(0, 1, 0))
  axis = norm(axis)

  const eqBisector = norm({ x: -L.x, y: -L.y, z: -L.z })
  let side = norm(cross(axis, L))
  if (dot(side, bonds[0]) < 0) {
    side = { x: -side.x, y: -side.y, z: -side.z }
  }

  const half = ((117 / 2) * Math.PI) / 180
  const eq1 = norm({
    x: eqBisector.x * Math.cos(half) + side.x * Math.sin(half),
    y: eqBisector.y * Math.cos(half) + side.y * Math.sin(half),
    z: eqBisector.z * Math.cos(half) + side.z * Math.sin(half),
  })
  const eq2 = norm({
    x: eqBisector.x * Math.cos(half) - side.x * Math.sin(half),
    y: eqBisector.y * Math.cos(half) - side.y * Math.sin(half),
    z: eqBisector.z * Math.cos(half) - side.z * Math.sin(half),
  })

  const sinPhi = Math.min(
    0.95,
    Math.max(0, Math.cos((87 * Math.PI) / 180) / Math.cos(half)),
  )
  const cosPhi = Math.sqrt(Math.max(0, 1 - sinPhi * sinPhi))
  const top = norm({
    x: axis.x * cosPhi + eqBisector.x * sinPhi,
    y: axis.y * cosPhi + eqBisector.y * sinPhi,
    z: axis.z * cosPhi + eqBisector.z * sinPhi,
  })
  const bot = norm({
    x: axis.x * -cosPhi + eqBisector.x * sinPhi,
    y: axis.y * -cosPhi + eqBisector.y * sinPhi,
    z: axis.z * -cosPhi + eqBisector.z * sinPhi,
  })
  return [eq1, eq2, top, bot]
}

function setPairAngle(a: Vec3, b: Vec3, degrees: number): [Vec3, Vec3] {
  const A = norm(a)
  const B = norm(b)
  const bisector = norm(add(A, B))
  let plane = cross(A, B)
  if (Math.hypot(plane.x, plane.y, plane.z) < 1e-6) {
    plane = cross(A, v(0, 1, 0))
    if (Math.hypot(plane.x, plane.y, plane.z) < 1e-6) plane = cross(A, v(1, 0, 0))
  }
  plane = norm(plane)
  const perp = norm(cross(plane, bisector))
  const half = ((degrees / 2) * Math.PI) / 180
  const left = norm({
    x: bisector.x * Math.cos(half) + perp.x * Math.sin(half),
    y: bisector.y * Math.cos(half) + perp.y * Math.sin(half),
    z: bisector.z * Math.cos(half) + perp.z * Math.sin(half),
  })
  const right = norm({
    x: bisector.x * Math.cos(half) - perp.x * Math.sin(half),
    y: bisector.y * Math.cos(half) - perp.y * Math.sin(half),
    z: bisector.z * Math.cos(half) - perp.z * Math.sin(half),
  })
  return [left, right]
}

function setPyramidBondAngle(
  bonds: Vec3[],
  apex: Vec3,
  degrees: number,
): Vec3[] {
  if (bonds.length < 3) return bonds
  const axis = norm(apex)
  // Place bonds evenly around axis with the given mutual angle.
  // cos(α) = cos²(θ) + sin²(θ)cos(120°) = 1.5 cos²(θ) - 0.5
  // => cos²(θ) = (2cos(α)+1)/3 ; θ = angle from -axis to each bond.
  const cosA = Math.cos((degrees * Math.PI) / 180)
  const cosTheta = Math.sqrt(Math.max(0, (2 * cosA + 1) / 3))
  const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta))

  let ref = cross(axis, v(0, 1, 0))
  if (Math.hypot(ref.x, ref.y, ref.z) < 1e-6) ref = cross(axis, v(1, 0, 0))
  ref = norm(ref)
  const bitangent = norm(cross(axis, ref))

  // Bonds point opposite the apex (lone pair), hence -cosTheta.
  return [0, 1, 2].map((i) => {
    const ang = (i * 2 * Math.PI) / 3
    const radial = {
      x: ref.x * Math.cos(ang) + bitangent.x * Math.sin(ang),
      y: ref.y * Math.cos(ang) + bitangent.y * Math.sin(ang),
      z: ref.z * Math.cos(ang) + bitangent.z * Math.sin(ang),
    }
    return norm({
      x: axis.x * -cosTheta + radial.x * sinTheta,
      y: axis.y * -cosTheta + radial.y * sinTheta,
      z: axis.z * -cosTheta + radial.z * sinTheta,
    })
  })
}

function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  }
}

function angleDeg(a: Vec3, b: Vec3): number {
  const c = Math.min(1, Math.max(-1, dot(norm(a), norm(b))))
  return (Math.acos(c) * 180) / Math.PI
}

/**
 * Highest-order rotation axis (Cₙ / C∞) in the same frame as domainLayout.
 * Home view maps this axis to world +Y so spin looks like a vertical rod.
 */
export function principalAxis(bonds: number, lonePairs: number): Vec3 {
  const layout = domainLayout(bonds, lonePairs)
  const { molecularGeometry: shape } = classify(bonds, lonePairs)
  const b = layout.bonds
  const lp = layout.lonePairs

  if (b.length === 0 && lp.length === 0) return v(0, 1, 0)

  switch (shape) {
    case 'Linear':
      // C∞ along the molecular axis
      return b[0] ? norm(b[0]) : v(1, 0, 0)
    case 'Trigonal planar':
      // C₃ ⊥ plane
      if (b.length >= 2) return norm(cross(b[0], b[1]))
      return v(0, 0, 1)
    case 'Bent': {
      // C₂ = bond-angle bisector; point it toward the lone-pair side so
      // Home shows LPs on top and the V opening downward (textbook).
      if (b.length >= 2) {
        const bisector = norm(add(b[0], b[1]))
        if (Math.hypot(bisector.x, bisector.y, bisector.z) > 0.2) {
          if (lp.length > 0) {
            return norm({
              x: -bisector.x,
              y: -bisector.y,
              z: -bisector.z,
            })
          }
          return bisector
        }
      }
      if (lp.length >= 1) return norm(lp[0])
      return v(0, 1, 0)
    }
    case 'Tetrahedral':
      // C₃ through one ligand (ligand sits on the spin pole)
      return b[0] ? norm(b[0]) : v(0, 1, 0)
    case 'Trigonal pyramidal':
      // C₃ through the lone pair (apex)
      return lp[0] ? norm(lp[0]) : v(0, 1, 0)
    case 'Trigonal bipyramidal': {
      // C₃ = axial axis
      if (b.length >= 5) return norm(sub(b[3], b[4]))
      // With lone pairs removed from ends, last bond is still axial-ish
      return b[b.length - 1] ? norm(b[b.length - 1]) : v(0, 0, 1)
    }
    case 'Seesaw':
      // Axial pair (~174°) stands vertical; lone pair and equatorial bonds
      // sweep horizontally around that axis.
      if (b.length >= 4) return norm(sub(b[2], b[3]))
      return b[2] ? norm(b[2]) : v(0, 0, 1)
    case 'T-shaped':
      // C₂ along the unique equatorial stem
      return b[0] ? norm(b[0]) : v(1, 0, 0)
    case 'Octahedral':
      // C₄ along a ligand axis
      return b[0] ? norm(b[0]) : v(0, 0, 1)
    case 'Square pyramidal':
      // C₄ through the apical lone pair
      return lp[0] ? norm(lp[0]) : v(0, 1, 0)
    case 'Square planar':
      // C₄ ⊥ plane (along opposite lone pairs)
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

export type BondAngleArc = {
  a: Vec3
  b: Vec3
  degrees: number
}

/**
 * Bond–bond angle arcs to draw in 3D (deduped teaching angles).
 * Skips opposite (~180°) ligands when there are more than two bonds.
 */
export function bondAngleArcs(
  bonds: number,
  lonePairs: number,
): BondAngleArc[] {
  const { bonds: dirs } = domainLayout(bonds, lonePairs)
  if (dirs.length < 2) return []

  const pairs: BondAngleArc[] = []
  for (let i = 0; i < dirs.length; i++) {
    for (let j = i + 1; j < dirs.length; j++) {
      const degrees = angleDeg(dirs[i], dirs[j])
      if (degrees < 5) continue
      // Opposite ligands clutter octahedral / TBP; keep 180° only for true linear.
      if (degrees > 160 && dirs.length > 2) continue
      pairs.push({ a: dirs[i], b: dirs[j], degrees })
    }
  }

  const buckets = new Map<string, BondAngleArc[]>()
  for (const pair of pairs) {
    const key = (Math.round(pair.degrees * 2) / 2).toFixed(1)
    const list = buckets.get(key) ?? []
    list.push(pair)
    buckets.set(key, list)
  }

  const perBucket = dirs.length <= 3 ? 99 : 2
  const out: BondAngleArc[] = []
  for (const list of buckets.values()) {
    out.push(...list.slice(0, perBucket))
  }
  // Prefer smaller / more distinctive angles first, then cap for clarity.
  out.sort((x, y) => x.degrees - y.degrees)
  return out.slice(0, 8)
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

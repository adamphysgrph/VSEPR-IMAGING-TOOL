import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Billboard, Line, Text, TrackballControls } from '@react-three/drei'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type RefObject,
} from 'react'
import * as THREE from 'three'
import type { AtomStyle } from './examples'
import {
  bondAngleArcs,
  classify,
  domainLayout,
  principalAxis,
  type BondAngleArc,
  type MoleculeState,
  type Vec3,
} from './vsepr'

type TrackballHandle = {
  target: THREE.Vector3
  enabled: boolean
  update: () => void
  noPan?: boolean
}

export type MoleculeViewHandle = {
  exportPng: () => string | null
  resetHome: () => void
}

export type Appearance = {
  central: AtomStyle
  ligand: AtomStyle
}

type Props = {
  state: MoleculeState
  exportId?: string
  appearance?: Appearance
  autoSpin?: boolean
  showBondAngles?: boolean
}

const BOND_LEN = 1.55
const LONE_LEN = 0.9
const SPIN_RAD_PER_SEC = 0.85
const HOME_DURATION_MS = 850
const ANGLE_ARC_RADIUS = 0.72
const GENERIC_CENTRAL: AtomStyle = {
  element: '',
  color: '#2a3338',
  radius: 0.42,
}
const GENERIC_LIGAND: AtomStyle = {
  element: '',
  color: '#e8eef2',
  radius: 0.28,
}

type HomeAnim = {
  active: boolean
  start: number
  duration: number
  fromPos: THREE.Vector3
  toPos: THREE.Vector3
  fromTarget: THREE.Vector3
  toTarget: THREE.Vector3
  fromSpin: number
  toSpin: number
}

/** Shape-aware home camera: axis stays upright, framing actually readable. */
function homeCameraPosition(bonds: number, lonePairs: number): THREE.Vector3 {
  const shape = classify(bonds, lonePairs).molecularGeometry
  switch (shape) {
    case 'Linear':
      // Slight side angle so the 180° arc reads clearly.
      return new THREE.Vector3(2.2, 0.5, 5.5)
    case 'Trigonal planar':
    case 'Square planar':
      // Look down onto the horizontal plane (axis still vertical).
      return new THREE.Vector3(0.35, 4.2, 3.8)
    case 'Octahedral':
      return new THREE.Vector3(2.4, 2.6, 4.6)
    case 'Tetrahedral':
      return new THREE.Vector3(1.95, 1.55, 5.3)
    case 'Trigonal pyramidal':
      return new THREE.Vector3(1.8, 1.45, 5.25)
    case 'Bent':
      // 3/4 view so both the V and the LP lobes read.
      return new THREE.Vector3(1.9, 1.35, 4.8)
    case 'Trigonal bipyramidal':
      return new THREE.Vector3(2.3, 1.45, 5.0)
    case 'Seesaw':
      return new THREE.Vector3(2.1, 1.6, 4.9)
    case 'T-shaped':
      return new THREE.Vector3(1.9, 1.25, 4.9)
    case 'Square pyramidal':
      return new THREE.Vector3(1.7, 2.5, 4.6)
    default: {
      const steric = Math.max(2, bonds + lonePairs)
      const dist = 5.4 + Math.max(0, steric - 2) * 0.28
      return new THREE.Vector3(1.2, 1.1, dist)
    }
  }
}

function smoothstep(t: number): number {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

function toVec3(v: Vec3): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.y, v.z)
}

function twistAroundY(
  q: THREE.Quaternion,
  fromFlat: THREE.Vector3,
  toFlat: THREE.Vector3,
) {
  if (fromFlat.lengthSq() < 1e-6 || toFlat.lengthSq() < 1e-6) return
  const a = fromFlat.clone().normalize()
  const b = toFlat.clone().normalize()
  const twist = new THREE.Quaternion().setFromUnitVectors(a, b)
  q.premultiply(twist)
}

/**
 * Orient so the highest-order symmetry axis is world +Y (vertical rod),
 * then twist for a clean textbook home silhouette.
 */
function illustrationQuaternion(bonds: number, lonePairs: number): THREE.Quaternion {
  const layout = domainLayout(bonds, lonePairs)
  const shape = classify(bonds, lonePairs).molecularGeometry
  const q = new THREE.Quaternion()
  if (layout.bonds.length === 0 && layout.lonePairs.length === 0) return q

  const axis = principalAxis(bonds, lonePairs)
  const up = toVec3(axis).normalize()
  if (up.lengthSq() < 1e-8) return q
  q.setFromUnitVectors(up, new THREE.Vector3(0, 1, 0))

  const basals = layout.bonds
    .map((bond) => ({
      bond,
      aligned: Math.abs(
        bond.x * axis.x + bond.y * axis.y + bond.z * axis.z,
      ),
    }))
    .filter((item) => item.aligned < 0.92)
    .map((item) => item.bond)

  // Face a bond-plane toward the camera (good for bent / T / seesaw).
  const facePlane = () => {
    if (layout.bonds.length < 2) return false
    const b0 = toVec3(layout.bonds[0]).applyQuaternion(q)
    const b1 = toVec3(layout.bonds[1]).applyQuaternion(q)
    const normal = new THREE.Vector3().crossVectors(b0, b1)
    normal.y = 0
    if (normal.lengthSq() < 1e-6) return false
    if (normal.z < 0) normal.negate()
    twistAroundY(q, normal, new THREE.Vector3(0, 0, 1))
    return true
  }

  // Put a basal ligand toward the back so a face/gap opens toward camera.
  const faceBasalGap = () => {
    if (basals.length === 0) return false
    const first = toVec3(basals[0]).applyQuaternion(q)
    const flat = new THREE.Vector3(first.x, 0, first.z)
    if (flat.lengthSq() < 1e-6) return false
    // Ligand to the back (−Z) leaves the open face toward +Z.
    twistAroundY(q, flat, new THREE.Vector3(0, 0, -1))
    return true
  }

  switch (shape) {
    case 'Linear':
      break
    case 'Bent':
    case 'T-shaped':
    case 'Seesaw':
      facePlane()
      break
    case 'Trigonal pyramidal':
    case 'Tetrahedral':
    case 'Square pyramidal':
      faceBasalGap()
      break
    case 'Trigonal planar':
    case 'Square planar':
    case 'Trigonal bipyramidal':
    case 'Octahedral':
      // One equatorial ligand toward +X gives depth from an elevated camera.
      if (basals.length > 0) {
        const first = toVec3(basals[0]).applyQuaternion(q)
        const flat = new THREE.Vector3(first.x, 0, first.z)
        twistAroundY(q, flat, new THREE.Vector3(1, 0, 0))
      } else if (!facePlane()) {
        faceBasalGap()
      }
      break
    default:
      if (!facePlane()) faceBasalGap()
      break
  }

  return q
}

export const MoleculeView = forwardRef<MoleculeViewHandle, Props>(
  function MoleculeView(
    {
      state,
      exportId = 'molecule-stage',
      appearance,
      autoSpin = false,
      showBondAngles = true,
    },
    ref,
  ) {
    const result = classify(state.bonds, state.lonePairs)
    const exportApi = useMemo(
      () => ({ current: null as null | (() => string | null) }),
      [],
    )
    const controlsApi = useMemo(
      () => ({ current: null as null | (() => void) }),
      [],
    )
    const spinApi = useMemo(
      () => ({
        angle: 0,
        homeAnim: null as HomeAnim | null,
      }),
      [],
    )

    useImperativeHandle(ref, () => ({
      exportPng: () => exportApi.current?.() ?? null,
      resetHome: () => controlsApi.current?.(),
    }))

    const look = appearance ?? {
      central: GENERIC_CENTRAL,
      ligand: GENERIC_LIGAND,
    }

    const homePos = homeCameraPosition(state.bonds, state.lonePairs)
    const shapeKey = `${state.bonds}-${state.lonePairs}-${state.title}`

    return (
      <div
        id={exportId}
        className="molecule-stage"
        role="img"
        aria-label={`${state.title}: ${result.molecularGeometry}. Drag to rotate.`}
      >
        <div className="molecule-canvas-wrap">
          <Canvas
            camera={{
              position: homePos.toArray() as [number, number, number],
              fov: 38,
              near: 0.1,
              far: 60,
              up: [0, 1, 0],
            }}
            gl={{
              antialias: true,
              preserveDrawingBuffer: true,
              alpha: false,
            }}
            dpr={[1, 2]}
            onCreated={({ gl }) => {
              gl.setClearColor(new THREE.Color('#0c2422'))
            }}
          >
            <ExportBridge api={exportApi} />
            <ControlsBridge
              api={controlsApi}
              spinApi={spinApi}
              bonds={state.bonds}
              lonePairs={state.lonePairs}
              shapeKey={shapeKey}
            />
            <color attach="background" args={['#0c2422']} />
            <ambientLight intensity={0.62} />
            <directionalLight position={[4, 7, 3]} intensity={1.2} />
            <directionalLight position={[-4, -1, -3]} intensity={0.32} />
            <hemisphereLight args={['#c8e8e2', '#1a2e2a', 0.35]} />
            <MoleculeModel
              bonds={state.bonds}
              lonePairs={state.lonePairs}
              appearance={look}
              autoSpin={autoSpin}
              showBondAngles={showBondAngles}
              spinApi={spinApi}
            />
          </Canvas>
        </div>

        <div className="stage-caption">
          <span className="caption-shape">
            {result.valid ? result.molecularGeometry : 'Build a valid model'}
          </span>
          <span className="caption-hint">
            Drag freely to tumble · right-drag to pan · scroll to zoom
          </span>
        </div>
      </div>
    )
  },
)

function ExportBridge({
  api,
}: {
  api: { current: null | (() => string | null) }
}) {
  const { gl } = useThree()
  useEffect(() => {
    api.current = () => {
      try {
        return gl.domElement.toDataURL('image/png')
      } catch {
        return null
      }
    }
    return () => {
      api.current = null
    }
  }, [api, gl])
  return null
}

function ControlsBridge({
  api,
  spinApi,
  bonds,
  lonePairs,
  shapeKey,
}: {
  api: { current: null | (() => void) }
  spinApi: { angle: number; homeAnim: HomeAnim | null }
  bonds: number
  lonePairs: number
  shapeKey: string
}) {
  const { camera } = useThree()
  const controlsRef = useRef<TrackballHandle | null>(null)
  const bondsRef = useRef(bonds)
  const lonePairsRef = useRef(lonePairs)
  bondsRef.current = bonds
  lonePairsRef.current = lonePairs

  const startHomeAnim = (instant: boolean) => {
    const controls = controlsRef.current
    if (!controls) return
    const toPos = homeCameraPosition(bondsRef.current, lonePairsRef.current)
    const toTarget = new THREE.Vector3(0, 0, 0)
    const fromSpin = spinApi.angle
    const toSpin = Math.round(fromSpin / (Math.PI * 2)) * Math.PI * 2

    if (instant) {
      camera.position.copy(toPos)
      camera.up.set(0, 1, 0)
      controls.target.copy(toTarget)
      spinApi.angle = toSpin
      spinApi.homeAnim = null
      controls.update()
      return
    }

    spinApi.homeAnim = {
      active: true,
      start: performance.now(),
      duration: HOME_DURATION_MS,
      fromPos: camera.position.clone(),
      toPos,
      fromTarget: controls.target.clone(),
      toTarget,
      fromSpin,
      toSpin,
    }
  }

  useEffect(() => {
    api.current = () => startHomeAnim(false)
    return () => {
      api.current = null
    }
  })

  useEffect(() => {
    startHomeAnim(true)
  }, [shapeKey])

  useFrame(() => {
    const controls = controlsRef.current
    if (!controls) return
    const anim = spinApi.homeAnim
    controls.enabled = !anim?.active
    if (!anim?.active) return

    const u = smoothstep((performance.now() - anim.start) / anim.duration)
    camera.position.lerpVectors(anim.fromPos, anim.toPos, u)
    camera.up.set(0, 1, 0)
    controls.target.lerpVectors(anim.fromTarget, anim.toTarget, u)
    spinApi.angle = anim.fromSpin + (anim.toSpin - anim.fromSpin) * u
    controls.update()

    if (u >= 1) {
      anim.active = false
      spinApi.homeAnim = null
      spinApi.angle = anim.toSpin
      controls.enabled = true
    }
  })

  return (
    <TrackballControls
      ref={controlsRef as never}
      makeDefault
      rotateSpeed={6.5}
      zoomSpeed={1.15}
      panSpeed={0.7}
      staticMoving={false}
      dynamicDampingFactor={0.12}
      minDistance={2.4}
      maxDistance={12}
      noPan={false}
      target={[0, 0, 0]}
    />
  )
}

function MoleculeModel({
  bonds,
  lonePairs,
  appearance,
  autoSpin,
  showBondAngles,
  spinApi,
}: {
  bonds: number
  lonePairs: number
  appearance: Appearance
  autoSpin: boolean
  showBondAngles: boolean
  spinApi: { angle: number; homeAnim: HomeAnim | null }
}) {
  const layout = useMemo(
    () => domainLayout(bonds, lonePairs),
    [bonds, lonePairs],
  )
  const arcs = useMemo(
    () => (showBondAngles ? bondAngleArcs(bonds, lonePairs) : []),
    [bonds, lonePairs, showBondAngles],
  )
  const orient = useMemo(
    () => illustrationQuaternion(bonds, lonePairs),
    [bonds, lonePairs],
  )
  const spinGroup = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    if (autoSpin && !spinApi.homeAnim?.active) {
      spinApi.angle += delta * SPIN_RAD_PER_SEC
    }
    if (spinGroup.current) {
      // Local Y == principal axis after outer orientation.
      spinGroup.current.rotation.set(0, spinApi.angle, 0)
    }
  })

  return (
    // Spin MUST wrap orientation: rotate about world +Y after the principal
    // axis has been mapped to +Y. (Inner spin + outer orient spins the wrong axis.)
    <group ref={spinGroup}>
      <group quaternion={orient}>
        <mesh>
          <sphereGeometry args={[appearance.central.radius, 48, 48]} />
          <meshStandardMaterial
            color={appearance.central.color}
            roughness={0.38}
            metalness={0.12}
          />
        </mesh>

        {layout.bonds.map((dir, i) => (
          <Bond
            key={`b-${i}`}
            dir={dir}
            ligand={appearance.ligand}
            centralRadius={appearance.central.radius}
          />
        ))}
        {layout.lonePairs.map((dir, i) => (
          <LonePair
            key={`lp-${i}`}
            dir={dir}
            centralRadius={appearance.central.radius}
          />
        ))}
        {arcs.map((arc, i) => (
          <BondAngleMark
            key={`ang-${i}`}
            arc={arc}
            lonePairDirs={layout.lonePairs}
          />
        ))}
      </group>
    </group>
  )
}

/**
 * Where the angle mark should bulge: in the open gap between lone-pair
 * lobes (e.g. at 60° between two of three 120° LPs on XeF₂), or straight
 * opposite a single lobe. Falls back to a stable default with no LPs.
 */
function arcBulgeDirection(
  bondA: THREE.Vector3,
  bondB: THREE.Vector3,
  lonePairDirs: Vec3[],
): THREE.Vector3 {
  const axis = bondA.clone().sub(bondB)
  if (axis.lengthSq() < 1e-8) axis.copy(bondA)
  axis.normalize()

  const projected: THREE.Vector3[] = []
  for (const d of lonePairDirs) {
    const v = toVec3(d)
    v.addScaledVector(axis, -v.dot(axis))
    if (v.lengthSq() > 1e-6) projected.push(v.normalize())
  }

  if (projected.length === 1) {
    // Opposite a single lobe.
    return projected[0].clone().negate()
  }

  if (projected.length >= 2) {
    // Pick a basis in the equatorial plane and sort LPs by angle.
    let ref = new THREE.Vector3(0, 1, 0).cross(axis)
    if (ref.lengthSq() < 1e-6) ref = new THREE.Vector3(1, 0, 0).cross(axis)
    ref.normalize()
    const bitan = new THREE.Vector3().crossVectors(axis, ref).normalize()

    const angled = projected.map((p) => ({
      p,
      ang: Math.atan2(p.dot(bitan), p.dot(ref)),
    }))
    angled.sort((x, y) => x.ang - y.ang)

    // Widest gap between consecutive lobes (all 120° for XeF₂ → any gap;
    // bisector sits at 60° from each of those two lobes).
    let bestI = 0
    let bestSpan = -1
    for (let i = 0; i < angled.length; i++) {
      const a0 = angled[i].ang
      const a1 = angled[(i + 1) % angled.length].ang + (i + 1 === angled.length ? Math.PI * 2 : 0)
      const span = a1 - a0
      if (span > bestSpan) {
        bestSpan = span
        bestI = i
      }
    }
    const midAng = angled[bestI].ang + bestSpan * 0.5
    return ref
      .clone()
      .multiplyScalar(Math.cos(midAng))
      .addScaledVector(bitan, Math.sin(midAng))
      .normalize()
  }

  // No LPs: keep a readable default.
  let fallback = new THREE.Vector3(0, 1, 0).cross(axis)
  if (fallback.lengthSq() < 1e-6) fallback = new THREE.Vector3(0, 0, 1).cross(axis)
  return fallback.normalize()
}

function Bond({
  dir,
  ligand,
  centralRadius,
}: {
  dir: Vec3
  ligand: AtomStyle
  centralRadius: number
}) {
  const end = useMemo(
    () => toVec3(dir).multiplyScalar(BOND_LEN),
    [dir.x, dir.y, dir.z],
  )
  const mid = useMemo(() => end.clone().multiplyScalar(0.5), [end])
  const quat = useMemo(() => {
    const q = new THREE.Quaternion()
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().normalize())
    return q
  }, [end])
  const cylLen = BOND_LEN - centralRadius * 0.35 - ligand.radius * 0.35

  return (
    <group>
      <mesh position={mid} quaternion={quat}>
        <cylinderGeometry args={[0.065, 0.065, Math.max(0.2, cylLen), 22]} />
        <meshStandardMaterial color="#9aa8b0" roughness={0.45} metalness={0.05} />
      </mesh>
      <mesh position={end}>
        <sphereGeometry args={[ligand.radius, 40, 40]} />
        <meshStandardMaterial
          color={ligand.color}
          roughness={0.4}
          metalness={0.05}
        />
      </mesh>
    </group>
  )
}

function makeSimpleLobeGeometry(): THREE.BufferGeometry {
  const points: THREE.Vector2[] = []
  const segments = 32
  const maxR = 0.32
  const domeStart = 0.52
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const y = t * LONE_LEN
    let r: number
    if (t <= domeStart) {
      // Stretch out from a narrow neck into the balloon body.
      const u = t / domeStart
      const eased = u * u * (3 - 2 * u)
      r = maxR * (0.22 + 0.78 * eased)
    } else {
      // Hemispherical dome — round tip, not pointed.
      const u = (t - domeStart) / (1 - domeStart)
      r = maxR * Math.sqrt(Math.max(0, 1 - u * u))
    }
    points.push(new THREE.Vector2(Math.max(0, r), y))
  }
  const geo = new THREE.LatheGeometry(points, 32)
  geo.computeVertexNormals()
  return geo
}

/** Simple lobe with the electron pair sitting inside. */
function LonePair({
  dir,
  centralRadius,
}: {
  dir: Vec3
  centralRadius: number
}) {
  const lobeGeo = useMemo(() => makeSimpleLobeGeometry(), [])
  const { base, quat, left, right } = useMemo(() => {
    const n = toVec3(dir).normalize()
    const base = n.clone().multiplyScalar(centralRadius * 0.55)
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      n,
    )

    let side = new THREE.Vector3(0, 1, 0).cross(n)
    if (side.lengthSq() < 1e-6) {
      side = new THREE.Vector3(1, 0, 0).cross(n)
    }
    side.normalize().multiplyScalar(0.1)

    // Electron pair sits in the fat part of the lobe.
    const pairCenter = n.clone().multiplyScalar(centralRadius * 0.55 + LONE_LEN * 0.62)
    return {
      base,
      quat,
      left: pairCenter.clone().add(side),
      right: pairCenter.clone().sub(side),
    }
  }, [dir.x, dir.y, dir.z, centralRadius])

  return (
    <group>
      <group position={base} quaternion={quat}>
        <mesh geometry={lobeGeo}>
          <meshStandardMaterial
            color="#e8b45a"
            transparent
            opacity={0.38}
            roughness={0.7}
            metalness={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
      <mesh position={left}>
        <sphereGeometry args={[0.085, 18, 18]} />
        <meshStandardMaterial
          color="#ffe29a"
          roughness={0.4}
          metalness={0.05}
        />
      </mesh>
      <mesh position={right}>
        <sphereGeometry args={[0.085, 18, 18]} />
        <meshStandardMaterial
          color="#ffe29a"
          roughness={0.4}
          metalness={0.05}
        />
      </mesh>
    </group>
  )
}

function formatAngleLabel(degrees: number): string {
  if (Math.abs(degrees - 109.471) < 0.4) return '109.5°'
  if (Math.abs(degrees - 104.5) < 1.2) return '~104.5°'
  if (Math.abs(degrees - 107) < 1.2) return '~107°'
  if (Math.abs(degrees - 84.8) < 0.4) return '~84.8°'
  if (Math.abs(degrees - 89.5) < 0.4) return '~89.5°'
  if (Math.abs(degrees - 87.5) < 0.3) return '~87.5°'
  if (Math.abs(degrees - 87) < 1.2) return '~87°'
  if (Math.abs(degrees - 117) < 1.2) return '~117°'
  if (Math.abs(degrees - 120) < 0.6) return '120°'
  if (Math.abs(degrees - 90) < 0.6) return '90°'
  if (Math.abs(degrees - 180) < 0.6) return '180°'
  if (degrees > 115 && degrees < 122) return '~120°'
  return `${Math.round(degrees)}°`
}

function BondAngleMark({
  arc,
  lonePairDirs,
}: {
  arc: BondAngleArc
  lonePairDirs: Vec3[]
}) {
  const { curvePoints, labelPos, label } = useMemo(() => {
    const a = toVec3(arc.a).normalize()
    const b = toVec3(arc.b).normalize()
    const angle = a.angleTo(b) || Math.PI

    // Mid of the mark: between the two bonds, or — for linear 180° with
    // equatorial LPs — in the gap between two LP lobes (60° bisector when
    // three LPs sit 120° apart), / opposite a single lobe.
    let mid = a.clone().add(b)
    if (mid.lengthSq() < 1e-6 || angle > Math.PI - 1e-3) {
      mid = arcBulgeDirection(a, b, lonePairDirs)
    } else {
      mid.normalize()
    }

    let axis = new THREE.Vector3().crossVectors(a, b)
    if (axis.lengthSq() < 1e-8) {
      axis = new THREE.Vector3().crossVectors(a, mid)
    }
    axis.normalize()
    const probe = a.clone().applyAxisAngle(axis, angle * 0.5).normalize()
    if (probe.dot(mid) < 0) axis.negate()

    const segments = Math.max(16, Math.ceil((angle / Math.PI) * 32))
    const curvePoints: THREE.Vector3[] = []
    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      curvePoints.push(
        a
          .clone()
          .applyAxisAngle(axis, angle * t)
          .multiplyScalar(ANGLE_ARC_RADIUS),
      )
    }

    const labelPos = mid.clone().multiplyScalar(ANGLE_ARC_RADIUS + 0.2)

    return {
      curvePoints,
      labelPos,
      label: formatAngleLabel(arc.degrees),
    }
  }, [arc.a, arc.b, arc.degrees, lonePairDirs])

  return (
    <group>
      <Line
        points={curvePoints}
        color="#9fd9c8"
        lineWidth={2}
        transparent
        opacity={0.92}
      />
      <Billboard position={labelPos} follow>
        <Text
          fontSize={0.16}
          color="#d8fff2"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.012}
          outlineColor="#06201c"
        >
          {label}
        </Text>
      </Billboard>
    </group>
  )
}

export type MoleculeViewRef = RefObject<MoleculeViewHandle | null>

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
}

const BOND_LEN = 1.55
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

/** Mild depth cue; principal axis stays clearly vertical on screen. */
function homeCameraPosition(steric: number): THREE.Vector3 {
  // Pull back a bit for skinny linear models so ligands aren't clipped.
  const dist = 5.7 + Math.max(0, steric - 2) * 0.28
  return new THREE.Vector3(0.1, 0.32, dist)
}

function smoothstep(t: number): number {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

function toVec3(v: Vec3): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.y, v.z)
}

/**
 * Orient so the highest-order symmetry axis is world +Y (vertical rod),
 * then twist so the structure faces the camera (bond plane when possible).
 */
function illustrationQuaternion(bonds: number, lonePairs: number): THREE.Quaternion {
  const layout = domainLayout(bonds, lonePairs)
  const q = new THREE.Quaternion()
  if (layout.bonds.length === 0 && layout.lonePairs.length === 0) return q

  const axis = principalAxis(bonds, lonePairs)
  const up = toVec3(axis).normalize()
  if (up.lengthSq() < 1e-8) return q
  q.setFromUnitVectors(up, new THREE.Vector3(0, 1, 0))

  // If two+ bonds span a plane with the axis, face that plane at the camera.
  if (layout.bonds.length >= 2) {
    const b0 = toVec3(layout.bonds[0]).applyQuaternion(q)
    const b1 = toVec3(layout.bonds[1]).applyQuaternion(q)
    const normal = new THREE.Vector3().crossVectors(b0, b1)
    normal.y = 0
    if (normal.lengthSq() > 1e-6) {
      normal.normalize()
      // Prefer the normal that points toward +Z (camera side).
      if (normal.z < 0) normal.negate()
      const twist = new THREE.Quaternion().setFromUnitVectors(
        normal,
        new THREE.Vector3(0, 0, 1),
      )
      q.premultiply(twist)
      return q
    }
  }

  // Fallback: twist a non-axial bond toward +Z.
  let pick: Vec3 | null = null
  for (const bond of layout.bonds) {
    const aligned = Math.abs(
      bond.x * axis.x + bond.y * axis.y + bond.z * axis.z,
    )
    if (aligned < 0.92) {
      pick = bond
      break
    }
  }
  pick = pick ?? layout.bonds[0] ?? layout.lonePairs[0] ?? null
  if (!pick) return q

  const facing = toVec3(pick).applyQuaternion(q)
  const flat = new THREE.Vector3(facing.x, 0, facing.z)
  if (flat.lengthSq() > 1e-6) {
    flat.normalize()
    const twist = new THREE.Quaternion().setFromUnitVectors(
      flat,
      new THREE.Vector3(0, 0, 1),
    )
    q.premultiply(twist)
  }

  return q
}

export const MoleculeView = forwardRef<MoleculeViewHandle, Props>(
  function MoleculeView(
    { state, exportId = 'molecule-stage', appearance, autoSpin = false },
    ref,
  ) {
    const result = classify(state.bonds, state.lonePairs)
    const steric = Math.max(2, state.bonds + state.lonePairs)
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

    const homePos = homeCameraPosition(steric)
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
              steric={steric}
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
  steric,
  shapeKey,
}: {
  api: { current: null | (() => void) }
  spinApi: { angle: number; homeAnim: HomeAnim | null }
  steric: number
  shapeKey: string
}) {
  const { camera } = useThree()
  const controlsRef = useRef<TrackballHandle | null>(null)
  const stericRef = useRef(steric)
  stericRef.current = steric

  const startHomeAnim = (instant: boolean) => {
    const controls = controlsRef.current
    if (!controls) return
    const toPos = homeCameraPosition(stericRef.current)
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
  spinApi,
}: {
  bonds: number
  lonePairs: number
  appearance: Appearance
  autoSpin: boolean
  spinApi: { angle: number; homeAnim: HomeAnim | null }
}) {
  const layout = useMemo(
    () => domainLayout(bonds, lonePairs),
    [bonds, lonePairs],
  )
  const arcs = useMemo(
    () => bondAngleArcs(bonds, lonePairs),
    [bonds, lonePairs],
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
          <BondAngleMark key={`ang-${i}`} arc={arc} />
        ))}
      </group>
    </group>
  )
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

/** Two simple electron dots — no teardrop lobe. */
function LonePair({
  dir,
  centralRadius,
}: {
  dir: Vec3
  centralRadius: number
}) {
  const { left, right } = useMemo(() => {
    const n = toVec3(dir).normalize()
    const centerPos = n.clone().multiplyScalar(centralRadius + 0.34)

    let side = new THREE.Vector3(0, 1, 0).cross(n)
    if (side.lengthSq() < 1e-6) {
      side = new THREE.Vector3(1, 0, 0).cross(n)
    }
    side.normalize().multiplyScalar(0.13)

    return {
      left: centerPos.clone().add(side),
      right: centerPos.clone().sub(side),
    }
  }, [dir.x, dir.y, dir.z, centralRadius])

  return (
    <group>
      <mesh position={left}>
        <sphereGeometry args={[0.11, 20, 20]} />
        <meshStandardMaterial
          color="#f0c36a"
          roughness={0.45}
          metalness={0.05}
        />
      </mesh>
      <mesh position={right}>
        <sphereGeometry args={[0.11, 20, 20]} />
        <meshStandardMaterial
          color="#f0c36a"
          roughness={0.45}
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
  if (Math.abs(degrees - 120) < 0.6) return '120°'
  if (Math.abs(degrees - 90) < 0.6) return '90°'
  if (Math.abs(degrees - 180) < 0.6) return '180°'
  if (degrees > 115 && degrees < 122) return '~120°'
  return `${Math.round(degrees)}°`
}

function BondAngleMark({ arc }: { arc: BondAngleArc }) {
  const { curvePoints, labelPos, label } = useMemo(() => {
    const a = toVec3(arc.a).normalize()
    const b = toVec3(arc.b).normalize()
    let axis = new THREE.Vector3().crossVectors(a, b)
    if (axis.lengthSq() < 1e-8) {
      // Collinear / 180°: swing the semicircle through +Y in layout space so
      // after principal-axis → world +Y the arc faces the home camera (+Z).
      axis = new THREE.Vector3().crossVectors(a, new THREE.Vector3(0, 1, 0))
      if (axis.lengthSq() < 1e-8) {
        axis = new THREE.Vector3().crossVectors(a, new THREE.Vector3(0, 0, 1))
      }
    }
    axis.normalize()

    const angle = a.angleTo(b) || Math.PI
    const segments = Math.max(16, Math.ceil((angle / Math.PI) * 32))
    const curvePoints: THREE.Vector3[] = []
    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      const p = a.clone().applyAxisAngle(axis, angle * t)
      curvePoints.push(p.multiplyScalar(ANGLE_ARC_RADIUS))
    }

    const labelPos = a
      .clone()
      .applyAxisAngle(axis, angle * 0.5)
      .multiplyScalar(ANGLE_ARC_RADIUS + 0.18)

    return {
      curvePoints,
      labelPos,
      label: formatAngleLabel(arc.degrees),
    }
  }, [arc.a, arc.b, arc.degrees])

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

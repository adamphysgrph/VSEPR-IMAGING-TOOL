import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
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
  classify,
  domainLayout,
  principalAxis,
  type MoleculeState,
  type Vec3,
} from './vsepr'

type OrbitControlsHandle = {
  target: THREE.Vector3
  enabled: boolean
  update: () => void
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
const LONE_LEN = 1.15
const SPIN_RAD_PER_SEC = 0.85
const HOME_DURATION_MS = 850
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

function homeCameraPosition(steric: number): THREE.Vector3 {
  const dist = 4.2 + Math.max(0, steric - 2) * 0.38
  return new THREE.Vector3(0.35, 1.55, dist)
}

function smoothstep(t: number): number {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

/**
 * Orient so the principal symmetry axis points +Y (spin axis),
 * then twist so a bond faces the camera (+Z).
 */
function illustrationQuaternion(bonds: number, lonePairs: number): THREE.Quaternion {
  const layout = domainLayout(bonds, lonePairs)
  const q = new THREE.Quaternion()
  if (layout.bonds.length === 0 && layout.lonePairs.length === 0) return q

  const axis = principalAxis(bonds, lonePairs)
  const up = new THREE.Vector3(axis.x, axis.y, axis.z).normalize()
  q.setFromUnitVectors(up, new THREE.Vector3(0, 1, 0))

  const pick =
    layout.bonds[0] ??
    layout.lonePairs[0] ??
    ({ x: 0, y: 0, z: 1 } as Vec3)
  const facing = new THREE.Vector3(pick.x, pick.y, pick.z)
    .applyQuaternion(q)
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
            Drag to orbit · right-drag to pan · scroll to zoom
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
  const controlsRef = useRef<OrbitControlsHandle | null>(null)
  const stericRef = useRef(steric)
  stericRef.current = steric

  const startHomeAnim = (instant: boolean) => {
    const controls = controlsRef.current
    if (!controls) return
    const toPos = homeCameraPosition(stericRef.current)
    const toTarget = new THREE.Vector3(0, 0.15, 0)
    // Unwrap spin angle toward 0 so the molecule eases to the textbook phase.
    const fromSpin = spinApi.angle
    const toSpin = Math.round(fromSpin / (Math.PI * 2)) * Math.PI * 2

    if (instant) {
      camera.position.copy(toPos)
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

  // New shape: settle immediately at home (no leftover spin from prior molecule).
  useEffect(() => {
    startHomeAnim(true)
  }, [shapeKey])

  useFrame(() => {
    const controls = controlsRef.current
    const anim = spinApi.homeAnim
    if (!controls || !anim?.active) return

    const u = smoothstep((performance.now() - anim.start) / anim.duration)
    camera.position.lerpVectors(anim.fromPos, anim.toPos, u)
    controls.target.lerpVectors(anim.fromTarget, anim.toTarget, u)
    spinApi.angle = anim.fromSpin + (anim.toSpin - anim.fromSpin) * u
    controls.update()

    if (u >= 1) {
      anim.active = false
      spinApi.homeAnim = null
      spinApi.angle = anim.toSpin
    }
  })

  return (
    <OrbitControls
      ref={controlsRef as never}
      makeDefault
      enableDamping
      dampingFactor={0.14}
      rotateSpeed={0.48}
      zoomSpeed={0.8}
      panSpeed={0.4}
      enablePan
      screenSpacePanning
      minDistance={2.6}
      maxDistance={11}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI - 0.22}
      autoRotate={false}
      target={[0, 0.15, 0]}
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
      spinGroup.current.rotation.y = spinApi.angle
    }
  })

  return (
    // Outer: textbook pose with principal axis = +Y
    <group quaternion={orient}>
      {/* Inner: spins about principal axis (local Y) — frisbee / Cₙ turntable */}
      <group ref={spinGroup}>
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
    () => new THREE.Vector3(dir.x, dir.y, dir.z).multiplyScalar(BOND_LEN),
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

function LonePair({
  dir,
  centralRadius,
}: {
  dir: Vec3
  centralRadius: number
}) {
  const lobeGeo = useMemo(() => makeTeardropGeometry(), [])
  const base = useMemo(() => {
    const n = new THREE.Vector3(dir.x, dir.y, dir.z).normalize()
    return n.multiplyScalar(centralRadius * 0.42)
  }, [dir.x, dir.y, dir.z, centralRadius])
  const quat = useMemo(() => {
    const q = new THREE.Quaternion()
    q.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(dir.x, dir.y, dir.z).normalize(),
    )
    return q
  }, [dir.x, dir.y, dir.z])

  return (
    <group position={base} quaternion={quat}>
      <mesh position={[0, 0.02, 0]} geometry={lobeGeo}>
        <meshPhysicalMaterial
          color="#f2b45a"
          transparent
          opacity={0.82}
          roughness={0.28}
          metalness={0}
          transmission={0.08}
          thickness={0.5}
          clearcoat={0.35}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0.12, LONE_LEN * 0.88, 0.03]}>
        <sphereGeometry args={[0.08, 18, 18]} />
        <meshStandardMaterial
          color="#fff6d6"
          emissive="#e8a54b"
          emissiveIntensity={0.4}
          roughness={0.25}
        />
      </mesh>
      <mesh position={[-0.12, LONE_LEN * 0.88, -0.03]}>
        <sphereGeometry args={[0.08, 18, 18]} />
        <meshStandardMaterial
          color="#fff6d6"
          emissive="#e8a54b"
          emissiveIntensity={0.4}
          roughness={0.25}
        />
      </mesh>
    </group>
  )
}

function makeTeardropGeometry(): THREE.BufferGeometry {
  const points: THREE.Vector2[] = []
  const segments = 32
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const y = t * LONE_LEN
    const neck = Math.pow(t, 0.55)
    const envelope = Math.sin(Math.PI * Math.min(1, t * 1.02))
    const tipRound = 1 - Math.pow(Math.max(0, t - 0.72) / 0.28, 2) * 0.35
    const r = 0.42 * neck * envelope * tipRound
    points.push(new THREE.Vector2(Math.max(0.012, r), y))
  }
  const geo = new THREE.LatheGeometry(points, 32)
  geo.computeVertexNormals()
  return geo
}

export type MoleculeViewRef = RefObject<MoleculeViewHandle | null>

import { Canvas, useThree } from '@react-three/fiber'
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
import { classify, domainLayout, type MoleculeState, type Vec3 } from './vsepr'

type OrbitControlsHandle = {
  target: THREE.Vector3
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

function homeCameraPosition(steric: number): THREE.Vector3 {
  const dist = 4.2 + Math.max(0, steric - 2) * 0.38
  return new THREE.Vector3(0.35, 1.55, dist)
}

/** Rotate the model so lone pairs face up and bonds face the camera — textbook pose. */
function illustrationQuaternion(bonds: number, lonePairs: number): THREE.Quaternion {
  const layout = domainLayout(bonds, lonePairs)
  const q = new THREE.Quaternion()
  if (layout.bonds.length === 0 && layout.lonePairs.length === 0) return q

  const avg = (dirs: Vec3[]) => {
    const a = new THREE.Vector3()
    for (const d of dirs) a.add(new THREE.Vector3(d.x, d.y, d.z))
    if (a.lengthSq() < 1e-8) return new THREE.Vector3(0, 1, 0)
    return a.normalize()
  }

  const upSource =
    layout.lonePairs.length > 0 ? avg(layout.lonePairs) : avg(layout.bonds)
  // Map upSource → +Y
  q.setFromUnitVectors(upSource, new THREE.Vector3(0, 1, 0))

  // Twist so the mean bond direction (after first rotation) faces +Z (toward camera).
  if (layout.bonds.length > 0) {
    const bondAvg = avg(layout.bonds).applyQuaternion(q)
    const flat = new THREE.Vector3(bondAvg.x, 0, bondAvg.z)
    if (flat.lengthSq() > 1e-6) {
      flat.normalize()
      const twist = new THREE.Quaternion().setFromUnitVectors(
        flat,
        new THREE.Vector3(0, 0, 1),
      )
      q.premultiply(twist)
    }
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

    useImperativeHandle(ref, () => ({
      exportPng: () => exportApi.current?.() ?? null,
      resetHome: () => controlsApi.current?.(),
    }))

    const look = appearance ?? {
      central: GENERIC_CENTRAL,
      ligand: GENERIC_LIGAND,
    }

    const homePos = homeCameraPosition(steric)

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
              autoSpin={autoSpin}
              steric={steric}
              shapeKey={`${state.bonds}-${state.lonePairs}-${state.title}`}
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
  autoSpin,
  steric,
  shapeKey,
}: {
  api: { current: null | (() => void) }
  autoSpin: boolean
  steric: number
  shapeKey: string
}) {
  const { camera } = useThree()
  const controlsRef = useRef<OrbitControlsHandle | null>(null)
  const stericRef = useRef(steric)
  stericRef.current = steric

  const goHome = () => {
    const controls = controlsRef.current
    if (!controls) return
    camera.position.copy(homeCameraPosition(stericRef.current))
    controls.target.set(0, 0.15, 0)
    controls.update()
  }

  useEffect(() => {
    api.current = goHome
    return () => {
      api.current = null
    }
  })

  useEffect(() => {
    goHome()
  }, [shapeKey])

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
      autoRotate={autoSpin}
      autoRotateSpeed={1.25}
      target={[0, 0.15, 0]}
    />
  )
}

function MoleculeModel({
  bonds,
  lonePairs,
  appearance,
}: {
  bonds: number
  lonePairs: number
  appearance: Appearance
}) {
  const layout = useMemo(
    () => domainLayout(bonds, lonePairs),
    [bonds, lonePairs],
  )
  const orient = useMemo(
    () => illustrationQuaternion(bonds, lonePairs),
    [bonds, lonePairs],
  )

  return (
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

/** Textbook balloon lobe with twin electron dots. */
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
    // Classic lobe: pointed near nucleus, full mid-body, rounded tip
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

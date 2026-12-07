import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  type RefObject,
} from 'react'
import * as THREE from 'three'
import { classify, domainLayout, type MoleculeState, type Vec3 } from './vsepr'

export type MoleculeViewHandle = {
  exportPng: () => string | null
}

type Props = {
  state: MoleculeState
  exportId?: string
}

const BOND_LEN = 1.55
const LONE_LEN = 1.15
const CENTRAL_R = 0.42
const LIGAND_R = 0.28

export const MoleculeView = forwardRef<MoleculeViewHandle, Props>(
  function MoleculeView({ state, exportId = 'molecule-stage' }, ref) {
    const result = classify(state.bonds, state.lonePairs)
    const exportApi = useMemo(() => ({ current: null as null | (() => string | null) }), [])

    useImperativeHandle(ref, () => ({
      exportPng: () => exportApi.current?.() ?? null,
    }))

    return (
      <div
        id={exportId}
        className="molecule-stage"
        role="img"
        aria-label={`${state.title}: ${result.molecularGeometry}. Drag to rotate.`}
      >
        <div className="molecule-canvas-wrap">
          <Canvas
            camera={{ position: [2.8, 1.8, 3.2], fov: 42, near: 0.1, far: 40 }}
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
            <color attach="background" args={['#0c2422']} />
            <ambientLight intensity={0.55} />
            <directionalLight position={[4, 6, 3]} intensity={1.15} />
            <directionalLight position={[-3, -2, -4]} intensity={0.35} />
            <MoleculeModel bonds={state.bonds} lonePairs={state.lonePairs} />
            <OrbitControls
              enablePan={false}
              minDistance={2.2}
              maxDistance={8}
              enableDamping
              dampingFactor={0.08}
            />
          </Canvas>
        </div>

        <div className="stage-caption">
          <span className="caption-shape">
            {result.valid ? result.molecularGeometry : 'Build a valid model'}
          </span>
          <span className="caption-hint">Drag to rotate · scroll to zoom</span>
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

function MoleculeModel({
  bonds,
  lonePairs,
}: {
  bonds: number
  lonePairs: number
}) {
  const layout = useMemo(
    () => domainLayout(bonds, lonePairs),
    [bonds, lonePairs],
  )

  return (
    <group>
      {/* Central nucleus — generic dark sphere */}
      <mesh>
        <sphereGeometry args={[CENTRAL_R, 48, 48]} />
        <meshStandardMaterial
          color="#2a3338"
          roughness={0.35}
          metalness={0.15}
        />
      </mesh>

      {layout.bonds.map((dir, i) => (
        <Bond key={`b-${i}`} dir={dir} />
      ))}
      {layout.lonePairs.map((dir, i) => (
        <LonePair key={`lp-${i}`} dir={dir} />
      ))}
    </group>
  )
}

function Bond({ dir }: { dir: Vec3 }) {
  const end = useMemo(
    () => new THREE.Vector3(dir.x, dir.y, dir.z).multiplyScalar(BOND_LEN),
    [dir.x, dir.y, dir.z],
  )
  const mid = useMemo(() => end.clone().multiplyScalar(0.5), [end])
  const quat = useMemo(() => {
    const q = new THREE.Quaternion()
    q.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      end.clone().normalize(),
    )
    return q
  }, [end])

  return (
    <group>
      <mesh position={mid} quaternion={quat}>
        <cylinderGeometry args={[0.07, 0.07, BOND_LEN, 20]} />
        <meshStandardMaterial color="#8a9aa3" roughness={0.45} metalness={0.05} />
      </mesh>
      <mesh position={end}>
        <sphereGeometry args={[LIGAND_R, 40, 40]} />
        <meshStandardMaterial
          color="#e8eef2"
          roughness={0.4}
          metalness={0.05}
        />
      </mesh>
    </group>
  )
}

function LonePair({ dir }: { dir: Vec3 }) {
  const tip = useMemo(
    () =>
      new THREE.Vector3(dir.x, dir.y, dir.z).multiplyScalar(LONE_LEN * 0.72),
    [dir.x, dir.y, dir.z],
  )
  const quat = useMemo(() => {
    const q = new THREE.Quaternion()
    q.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      tip.clone().normalize(),
    )
    return q
  }, [tip])

  return (
    <group position={tip} quaternion={quat}>
      {/* Textbook-style balloon lobe */}
      <mesh position={[0, 0.15, 0]} scale={[0.55, 0.95, 0.55]}>
        <sphereGeometry args={[0.38, 32, 32]} />
        <meshStandardMaterial
          color="#e8a54b"
          transparent
          opacity={0.72}
          roughness={0.55}
          metalness={0}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0.1, 0.42, 0]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshStandardMaterial color="#f5c56d" />
      </mesh>
      <mesh position={[-0.1, 0.42, 0]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshStandardMaterial color="#f5c56d" />
      </mesh>
    </group>
  )
}

export type MoleculeViewRef = RefObject<MoleculeViewHandle | null>

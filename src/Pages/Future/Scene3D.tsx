import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { useMemo, useRef } from "react"
import * as THREE from "three"

/* Background 3D scene for the Future home page.
   Starfield + holographic core (wireframe icosahedron, glowing inner gem, two orbit rings)
   + a cricket ball orbiting it. Camera drifts toward the pointer (parallax). */

const VIOLET = "#7c3aed"
const ROSE = "#f43f5e"
const CYAN = "#22d3ee"

function Stars({ count = 1600 }: { count?: number }) {
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const a = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      // points on a thick spherical shell around the camera
      const r = 8 + Math.random() * 22
      const th = Math.random() * Math.PI * 2
      const ph = Math.acos(2 * Math.random() - 1)
      a[i * 3] = r * Math.sin(ph) * Math.cos(th)
      a[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th)
      a[i * 3 + 2] = r * Math.cos(ph)
    }
    return a
  }, [count])
  useFrame((_, dt) => {
    if (!ref.current) return
    ref.current.rotation.y += dt * 0.012
    ref.current.rotation.x += dt * 0.004
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        size={0.06}
        color="#c4b5fd"
        transparent
        opacity={0.85}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

function Core() {
  const group = useRef<THREE.Group>(null)
  const shell = useRef<THREE.Mesh>(null)
  const gem = useRef<THREE.Mesh>(null)
  const ringA = useRef<THREE.Mesh>(null)
  const ringB = useRef<THREE.Mesh>(null)
  const ball = useRef<THREE.Group>(null)
  const { viewport, size } = useThree()

  // desktop: core sits right of the hero text; mobile: in the top part of the hero, above the text
  const wide = viewport.width > 7
  const baseX = wide ? viewport.width * 0.24 : 0
  const baseY = wide ? 0.1 : viewport.height * 0.2
  const scale = wide ? 1 : 0.6

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    // the canvas is fixed, so move the core up with the page scroll — it leaves with the hero
    const scrollUnits = (window.scrollY / size.height) * viewport.height
    if (group.current) {
      group.current.position.y = baseY + scrollUnits + Math.sin(t * 0.8) * 0.12
      group.current.visible = scrollUnits < viewport.height * 1.4
    }
    if (shell.current) {
      shell.current.rotation.x = t * 0.15
      shell.current.rotation.y = t * 0.22
    }
    if (gem.current) {
      gem.current.rotation.y = -t * 0.35
      const s = 1 + Math.sin(t * 2.2) * 0.04
      gem.current.scale.setScalar(s)
    }
    if (ringA.current) ringA.current.rotation.z = t * 0.5
    if (ringB.current) ringB.current.rotation.z = -t * 0.35
    if (ball.current) {
      const a = t * 0.9
      ball.current.position.set(Math.cos(a) * 2.7, Math.sin(a) * 0.9, Math.sin(a) * 1.6)
      ball.current.rotation.x = t * 3
      ball.current.rotation.z = t * 1.4
    }
  })

  return (
    <group ref={group} position={[baseX, baseY, 0]} scale={scale}>
      <mesh ref={shell}>
        <icosahedronGeometry args={[1.65, 1]} />
        <meshBasicMaterial color={VIOLET} wireframe transparent opacity={0.6} />
      </mesh>
      <mesh ref={gem}>
        <icosahedronGeometry args={[1.0, 0]} />
        <meshStandardMaterial
          color="#1e1b4b"
          emissive={VIOLET}
          emissiveIntensity={1.1}
          metalness={0.7}
          roughness={0.25}
          flatShading
        />
      </mesh>
      <mesh ref={ringA} rotation={[Math.PI / 2.4, 0.3, 0]}>
        <torusGeometry args={[2.25, 0.018, 8, 180]} />
        <meshBasicMaterial color={ROSE} transparent opacity={0.9} />
      </mesh>
      <mesh ref={ringB} rotation={[Math.PI / 1.7, -0.5, 0.4]}>
        <torusGeometry args={[2.55, 0.012, 8, 180]} />
        <meshBasicMaterial color={CYAN} transparent opacity={0.75} />
      </mesh>
      {/* cricket ball in orbit */}
      <group ref={ball}>
        <mesh>
          <sphereGeometry args={[0.26, 32, 32]} />
          <meshStandardMaterial color="#c81e3a" roughness={0.4} metalness={0.15} emissive="#5b0a17" emissiveIntensity={0.4} />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.262, 0.012, 6, 64]} />
          <meshBasicMaterial color="#fde68a" />
        </mesh>
      </group>
    </group>
  )
}

function Rig() {
  const target = useRef(new THREE.Vector3())
  useFrame(({ camera, pointer }) => {
    target.current.set(pointer.x * 0.6, pointer.y * 0.4, 7)
    camera.position.lerp(target.current, 0.04)
    camera.lookAt(0, 0, 0)
  })
  return null
}

export default function Scene3D({ paused = false }: { paused?: boolean }) {
  return (
    <Canvas
      className="fz-canvas"
      dpr={[1, 1.75]}
      frameloop={paused ? "demand" : "always"}
      camera={{ position: [0, 0, 7], fov: 55 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <ambientLight intensity={0.35} />
      <pointLight position={[4, 4, 5]} intensity={60} color={ROSE} />
      <pointLight position={[-5, -2, 4]} intensity={50} color={CYAN} />
      <Stars />
      <Core />
      <Rig />
    </Canvas>
  )
}

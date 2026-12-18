import { Canvas, useFrame } from "@react-three/fiber"
import { useMemo, useRef } from "react"
import * as THREE from "three"

/* Light-theme 3D orb behind the featured game on the home page:
   lavender gem in a wireframe shell, two orbit rings, an orbiting cricket ball and floating dust. */

function Dust({ count = 140 }: { count?: number }) {
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const a = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const r = 2.2 + Math.random() * 1.6
      const th = Math.random() * Math.PI * 2
      const ph = Math.acos(2 * Math.random() - 1)
      a[i * 3] = r * Math.sin(ph) * Math.cos(th)
      a[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th)
      a[i * 3 + 2] = r * Math.cos(ph)
    }
    return a
  }, [count])
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.08
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.05} color="#8b5cf6" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  )
}

function Orb() {
  const shell = useRef<THREE.Mesh>(null)
  const gem = useRef<THREE.Mesh>(null)
  const ringA = useRef<THREE.Mesh>(null)
  const ringB = useRef<THREE.Mesh>(null)
  const ball = useRef<THREE.Group>(null)
  const group = useRef<THREE.Group>(null)

  useFrame(({ clock, pointer }) => {
    const t = clock.getElapsedTime()
    if (group.current) {
      group.current.position.y = Math.sin(t * 0.9) * 0.08
      group.current.rotation.x += (pointer.y * 0.25 - group.current.rotation.x) * 0.05
      group.current.rotation.y += (pointer.x * 0.35 - group.current.rotation.y) * 0.05
    }
    if (shell.current) {
      shell.current.rotation.x = t * 0.18
      shell.current.rotation.y = t * 0.24
    }
    if (gem.current) gem.current.rotation.y = -t * 0.4
    if (ringA.current) ringA.current.rotation.z = t * 0.6
    if (ringB.current) ringB.current.rotation.z = -t * 0.4
    if (ball.current) {
      const a = t * 1.1
      ball.current.position.set(Math.cos(a) * 2.05, Math.sin(a) * 0.55, Math.sin(a) * 1.2)
      ball.current.rotation.x = t * 3
    }
  })

  return (
    <group ref={group}>
      <mesh ref={shell}>
        <icosahedronGeometry args={[1.45, 1]} />
        <meshBasicMaterial color="#7c3aed" wireframe transparent opacity={0.28} />
      </mesh>
      <mesh ref={gem}>
        <icosahedronGeometry args={[0.95, 0]} />
        <meshStandardMaterial color="#ede9fe" emissive="#a78bfa" emissiveIntensity={0.35} metalness={0.2} roughness={0.25} flatShading />
      </mesh>
      <mesh ref={ringA} rotation={[Math.PI / 2.3, 0.35, 0]}>
        <torusGeometry args={[1.85, 0.02, 8, 160]} />
        <meshBasicMaterial color="#e11d48" transparent opacity={0.7} />
      </mesh>
      <mesh ref={ringB} rotation={[Math.PI / 1.7, -0.5, 0.4]}>
        <torusGeometry args={[2.1, 0.014, 8, 160]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.65} />
      </mesh>
      <group ref={ball}>
        <mesh>
          <sphereGeometry args={[0.2, 28, 28]} />
          <meshStandardMaterial color="#dc2626" roughness={0.4} />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.202, 0.01, 6, 48]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  )
}

export default function HeroOrb({ paused = false }: { paused?: boolean }) {
  return (
    <Canvas
      className="nx-orb"
      dpr={[1, 1.75]}
      resize={{ offsetSize: true }}
      frameloop={paused ? "demand" : "always"}
      camera={{ position: [0, 0, 5.6], fov: 50 }}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} />
      <pointLight position={[-3, -2, 3]} intensity={12} color="#f472b6" />
      <Dust />
      <Orb />
    </Canvas>
  )
}

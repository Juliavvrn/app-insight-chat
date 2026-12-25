import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrthographicCamera } from "@react-three/drei";
import { Physics, RigidBody, CuboidCollider, type RapierRigidBody } from "@react-three/rapier";
import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ParcelMesh } from "./landing-parcel";

type BoxSpec = {
  id: number;
  position: [number, number, number];
  size: [number, number, number];
  rotation?: [number, number, number];
};

// Fixed initial coordinates make the pile deterministic on every page load.
const BOXES: BoxSpec[] = [
  { id: 0, position: [-1.68, 0.6, 0], size: [1.12, 1.12, 1.02] },
  { id: 1, position: [-0.56, 0.6, 0], size: [1.12, 1.12, 1.02] },
  { id: 2, position: [0.56, 0.6, 0], size: [1.12, 1.12, 1.02] },
  { id: 3, position: [1.68, 0.6, 0], size: [1.12, 1.12, 1.02] },
  { id: 4, position: [-1.12, 1.72, 0], size: [1.12, 1.12, 1.02] },
  { id: 5, position: [0, 1.72, 0], size: [1.12, 1.12, 1.02] },
  { id: 6, position: [1.12, 1.72, 0], size: [1.12, 1.12, 1.02] },
  { id: 7, position: [-0.56, 2.84, 0], size: [1.12, 1.12, 1.02] },
  { id: 8, position: [0.56, 2.84, 0], size: [1.12, 1.12, 1.02] },
  { id: 9, position: [0, 3.96, 0], size: [1.12, 1.12, 1.02] },
];

function Parcel({ spec, bodies, activate }: {
  spec: BoxSpec;
  bodies: React.MutableRefObject<(RapierRigidBody | null)[]>;
  activate: (event: ThreeEvent<PointerEvent>, id: number) => void;
}) {

  return (
    <RigidBody
      ref={(body) => { bodies.current[spec.id] = body; }}
      position={spec.position}
      rotation={spec.rotation ?? [0, 0, 0]}
      colliders={false}
      mass={2.2}
      friction={0.82}
      restitution={0.12}
      linearDamping={0.28}
      angularDamping={0.34}
      gravityScale={0}
      canSleep
    >
      <CuboidCollider args={[spec.size[0] / 2, spec.size[1] / 2, spec.size[2] / 2]} />
      <ParcelMesh id={spec.id} size={spec.size} onActivate={(event) => activate(event, spec.id)} />
    </RigidBody>
  );
}

function SceneContents({ onFallen, topple }: { onFallen: () => void; topple: boolean }) {
  const gl = useThree(state => state.gl);
  const renderedFrames = useRef(0);
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const started = useRef(false);
  const lastHit = useRef(0);
  const revealed = useRef(false);

  useFrame(() => {
    if (topple && !started.current && bodies.current.filter(Boolean).length === BOXES.length) {
      started.current = true;
      bodies.current.forEach((body, id) => {
        body?.setGravityScale(1, true);
        body?.applyImpulse({ x: (id % 2 ? 1 : -1) * 5, y: 1.1, z: 3 }, true);
        body?.applyTorqueImpulse({ x: 1.5, y: 0.3, z: id % 2 ? -1 : 1 }, true);
      });
    }
  });

  useFrame(() => {
    if (++renderedFrames.current === 12 && bodies.current.filter(Boolean).length === BOXES.length) gl.domElement.parentElement?.setAttribute("data-scene-ready", "true");
    if (!started.current || revealed.current) return;
    let toppled = 0;
    for (const body of bodies.current) {
      if (!body) continue;
      const q = body.rotation();
      const tilt = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
      if (tilt > 0.48 || body.translation().y < 0.72) toppled++;
    }
    if (toppled >= 5) {
      revealed.current = true;
      onFallen();
    }
  });

  function activate(event: ThreeEvent<PointerEvent>, id: number) {
    event.stopPropagation();
    const now = performance.now();
    if (now - lastHit.current < 48) return;
    lastHit.current = now;

    if (!started.current) {
      started.current = true;
      bodies.current.forEach((body) => body?.setGravityScale(1, true));
    }

    const body = bodies.current[id];
    if (!body) return;

    const center = body.translation();
    const dx = center.x - event.point.x;
    const dz = center.z - event.point.z;
    const length = Math.max(Math.hypot(dx, dz), 0.25);
    const strength = event.type === "pointerover" ? 4 : 2.4;

    body.wakeUp();
    body.applyImpulse({
      x: (dx / length) * strength,
      y: 0.55 + Math.random() * 0.28,
      z: (dz / length) * strength + 0.42,
    }, true);
    body.applyTorqueImpulse({
      x: (Math.random() - 0.5) * 0.55,
      y: (Math.random() - 0.5) * 0.7,
      z: (Math.random() - 0.5) * 0.65,
    }, true);
  }

  return (
    <>
      
      <directionalLight
        position={[-4, 8, 6]}
        intensity={2.5}
        shadow-normalBias={0.025}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-5}
      />
      <Environment resolution={64}><Lightformer form="rect" intensity={3} position={[0, 6, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 10, 1]} /><Lightformer form="rect" intensity={2} position={[-6, 2, 4]} rotation={[0, Math.PI / 2, 0]} scale={[5, 5, 1]} /></Environment>

      <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[7, 0.2, 5]} position={[0, -6, 0]} />
        </RigidBody>

        {BOXES.map((spec) => (
          <Parcel key={spec.id} spec={spec} bodies={bodies} activate={activate} />
        ))}
      </Physics>

      <ContactShadows position={[0, -0.045, 0]} opacity={0.25} scale={12} blur={2.8} far={7} />
    </>
  );
}

export default function BoxScene({ onFallen, topple }: { onFallen: () => void; topple: boolean }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      onCreated={({ gl }) => {
        gl.setClearColor("#ffffff", 0);
      }}
    >
      <ParcelCamera />
      <SceneContents onFallen={onFallen} topple={topple} />
    </Canvas>
  );
}

function ParcelCamera() {
  const width = useThree(state => state.size.width);
  return <OrthographicCamera makeDefault position={[2, 3.5, 14]} onUpdate={camera => camera.lookAt(0, 2.2, 0)} zoom={Math.min(105, width / 5.5)} near={0.5} far={50} />;
}

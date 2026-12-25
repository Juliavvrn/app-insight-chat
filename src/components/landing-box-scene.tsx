import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrthographicCamera } from "@react-three/drei";
import { Physics, RigidBody, CuboidCollider, interactionGroups, type RapierRigidBody } from "@react-three/rapier";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { ParcelMesh } from "./landing-parcel";

type BoxSpec = { id: number; position: [number, number, number]; size: [number, number, number] };

const SIZE: [number, number, number] = [1.12, 1.12, 1.02];
// Fixed initial coordinates make the pile deterministic on every page load.
const BOXES: BoxSpec[] = ([
  [-1.68, 0.6], [-0.56, 0.6], [0.56, 0.6], [1.68, 0.6],
  [-1.12, 1.72], [0, 1.72], [1.12, 1.72],
  [-0.56, 2.84], [0.56, 2.84],
  [0, 3.96],
] as const).map(([x, y], id) => ({ id, position: [x, y, 0], size: SIZE }));

const PILE_GROUP = interactionGroups(0, [0]);
// A knocked parcel stops touching the pile, so it leaves cleanly and the rest react only to the lost support.
const GONE_GROUP = interactionGroups(1, []);
const HOVER_COOLDOWN_MS = 350;
const REST_SPEED = 0.5;
const SEQUENCE_STEP = 0.45;

function SceneContents({ onFallen, topple }: { onFallen: () => void; topple: boolean }) {
  const gl = useThree(state => state.gl);
  const camera = useThree(state => state.camera);
  const frames = useRef(0);
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const gone = useRef(new Set<number>());
  const cleared = useRef(new Set<number>());
  const lastKnock = useRef(0);
  const sequenceClock = useRef(SEQUENCE_STEP);
  const finished = useRef(false);

  function eject(id: number, body: RapierRigidBody) {
    gone.current.add(id);
    const side = body.translation().x >= 0 ? 1 : -1;
    body.collider(0).setCollisionGroups(GONE_GROUP);
    body.setLinvel({ x: side * 0.9, y: 2.4, z: 4.5 }, true);
    body.setAngvel({ x: 2.4, y: 0.3, z: -side * 0.7 }, true);
  }

  function knock(id: number) {
    const body = bodies.current[id];
    if (!body || gone.current.has(id)) return;
    lastKnock.current = performance.now();
    const from = body.translation();
    // Parcels that stood on the removed one. Two of them would lock into an arch over the gap and
    // nothing would move, so the outer one is carried away with it and the inner one leans into the gap.
    const orphans: { id: number; body: RapierRigidBody; dx: number; x: number }[] = [];
    eject(id, body);
    bodies.current.forEach((other, otherId) => {
      if (!other || gone.current.has(otherId)) return;
      other.wakeUp();
      const at = other.translation();
      const dx = at.x - from.x, dy = at.y - from.y;
      if (Math.abs(dx) < 0.9 && dy > 0.5 && dy < 1.7 && Math.abs(at.z - from.z) < 0.9) orphans.push({ id: otherId, body: other, dx, x: at.x });
    });
    orphans.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
    orphans.forEach((orphan, index) => {
      const lean = orphan.dx >= 0 ? 1 : -1;
      if (index === 0 && orphans.length > 1) {
        eject(orphan.id, orphan.body);
      } else {
        orphan.body.applyImpulse({ x: -lean * 0.5, y: 0, z: 0 }, true);
        orphan.body.applyTorqueImpulse({ x: 0, y: 0, z: lean * 0.3 }, true);
      }
    });
  }

  useEffect(() => {
    const canvas = gl.domElement;
    const stage = canvas.closest<HTMLElement>(".box-stage") ?? canvas.parentElement;
    if (!stage) return;
    const raycaster = new THREE.Raycaster();
    const point = new THREE.Vector2();
    let suppressUntil = 0;

    function hit(event: MouseEvent): number | null {
      if (!(event.target instanceof Node) || !stage!.contains(event.target)) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      point.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(point, camera);
      const targets = meshes.current.filter((mesh, id): mesh is THREE.Mesh => !!mesh && !gone.current.has(id));
      const first = raycaster.intersectObjects(targets, false)[0];
      return first ? meshes.current.indexOf(first.object as THREE.Mesh) : null;
    }
    function onMove(event: PointerEvent) {
      const id = hit(event);
      stage!.style.cursor = id === null ? "" : "pointer";
      if (id === null || event.pointerType === "touch") return;
      if (performance.now() - lastKnock.current < HOVER_COOLDOWN_MS) return;
      const v = bodies.current[id]?.linvel();
      // Only a parcel at rest reacts to hover, so parcels sliding past the cursor are left alone.
      if (v && Math.hypot(v.x, v.y, v.z) < REST_SPEED) knock(id);
    }
    function onDown(event: PointerEvent) {
      const id = hit(event);
      if (id === null) return;
      suppressUntil = performance.now() + 600;
      knock(id);
    }
    // A press on a parcel must not reach the form lying under it.
    function guard(event: MouseEvent) {
      if (performance.now() < suppressUntil || hit(event) !== null) { event.preventDefault(); event.stopPropagation(); }
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("mousedown", guard, true);
    window.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("mousedown", guard, true);
      window.removeEventListener("click", guard, true);
      stage.style.cursor = "";
    };
  }, [gl, camera]);

  useFrame((_, delta) => {
    const wrapper = gl.domElement.parentElement;
    frames.current += 1;
    if (frames.current === 2) for (const body of bodies.current) body?.sleep();
    if (frames.current === 12 && wrapper) {
      const rect = gl.domElement.getBoundingClientRect();
      const points = BOXES.map(spec => {
        const p = new THREE.Vector3(...spec.position).project(camera);
        return [Math.round((p.x + 1) / 2 * rect.width), Math.round((1 - p.y) / 2 * rect.height)];
      });
      wrapper.setAttribute("data-box-points", JSON.stringify(points));
      wrapper.setAttribute("data-scene-ready", "true");
    }
    if (topple) {
      sequenceClock.current += Math.min(delta, 0.05);
      if (sequenceClock.current >= SEQUENCE_STEP) {
        let next = -1, top = -Infinity;
        bodies.current.forEach((body, id) => {
          if (!body || gone.current.has(id)) return;
          const y = body.translation().y;
          if (y > top) { top = y; next = id; }
        });
        if (next >= 0) { knock(next); sequenceClock.current = 0; }
      }
    }
    let moved = 0;
    bodies.current.forEach((body, id) => {
      if (!body || !body.isEnabled()) return;
      const p = body.translation();
      if (p.y < -1.5) gone.current.add(id);
      if (gone.current.has(id)) {
        if (p.y < -3) cleared.current.add(id);
        if (p.y < -8) body.setEnabled(false);
        return;
      }
      const start = BOXES[id]!.position;
      if (Math.hypot(p.x - start[0], p.y - start[1], p.z - start[2]) > 0.08) moved += 1;
    });
    wrapper?.setAttribute("data-released-boxes", String(gone.current.size));
    wrapper?.setAttribute("data-cleared-boxes", String(cleared.current.size));
    wrapper?.setAttribute("data-moved-boxes", String(moved));
    if (cleared.current.size === BOXES.length && !finished.current) {
      finished.current = true;
      onFallen();
    }
  });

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

      <Physics gravity={[0, -9.81, 0]} timeStep={1 / 120} numSolverIterations={12}>
        {/* Invisible shelf the pile stands on; parcels that roll off its edge drop out of the block. */}
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[2.8, 0.2, 0.9]} position={[0, -0.16, 0]} friction={0.9} />
        </RigidBody>

        {BOXES.map((spec) => (
          <RigidBody
            key={spec.id}
            ref={(body) => { bodies.current[spec.id] = body; }}
            position={spec.position}
            colliders={false}
            ccd
            friction={0.3}
            restitution={0.05}
            linearDamping={0.2}
            angularDamping={0.4}
            canSleep
          >
            {/* Slightly narrower than the drawn parcel: a parcel left on half a support tips over instead of balancing on its edge. */}
            <CuboidCollider args={[spec.size[0] / 2 - 0.03, spec.size[1] / 2, spec.size[2] / 2]} mass={2.2} collisionGroups={PILE_GROUP} />
            <ParcelMesh id={spec.id} size={spec.size} register={(mesh) => { meshes.current[spec.id] = mesh; }} />
          </RigidBody>
        ))}
      </Physics>

      <ContactShadows position={[0, -0.045, 0]} opacity={0.25} scale={12} blur={2.8} far={7} />
    </>
  );
}

export default function BoxScene({ onFallen, topple }: { onFallen: () => void; topple: boolean }) {
  return (
    <Canvas shadows dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }} onCreated={({ gl }) => { gl.setClearColor("#ffffff", 0); }}>
      <ParcelCamera />
      <SceneContents onFallen={onFallen} topple={topple} />
    </Canvas>
  );
}

function ParcelCamera() {
  const width = useThree(state => state.size.width);
  return <OrthographicCamera makeDefault position={[2, 3.5, 14]} onUpdate={camera => camera.lookAt(0, 2.2, 0)} zoom={Math.min(105, width / 5.5)} near={0.5} far={50} />;
}

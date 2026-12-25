import { Link } from "@tanstack/react-router";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrthographicCamera } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import { Physics, RigidBody, CuboidCollider, type RapierRigidBody } from "@react-three/rapier";
import { nextBeltPosition, BELT_SPACING } from "./landing-motion";
import { ParcelMesh } from "./landing-parcel";

function BeltParcel({ id, playing, visible, extent, bodies }: { id: number; playing: boolean; visible: boolean; extent: number; bodies: React.MutableRefObject<(RapierRigidBody | null)[]> }) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const fallen = useRef(false);
  const reduced = useRef(false);
  useEffect(() => { reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }, []);
  useFrame(() => {
    const body = bodyRef.current;
    if (!body || !visible || !playing) return;
    const p = body.translation();
    if (!fallen.current) body.setLinvel({ x: -0.65, y: 0, z: 0 }, true);
    if (p.x < -extent - 2 || p.y < -4) {
      const positions = bodies.current.filter(other => other && other !== body).map(other => other!.translation().x);
      body.setTranslation({ x: nextBeltPosition(positions, extent), y: 0.68, z: 0 }, true);
      body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      body.setGravityScale(0, true);
      body.lockRotations(true, true);
      fallen.current = false;
    }
  });
  return <RigidBody ref={body => { bodyRef.current = body; bodies.current[id] = body; }} position={[-extent + id * BELT_SPACING, 0.68, 0]} colliders={false} gravityScale={0} lockRotations ccd restitution={0.45} friction={0.2}>
    <CuboidCollider args={[0.66, 0.56, 0.61]} />
    <ParcelMesh id={id} castShadow={false} onActivate={event => {
      event.stopPropagation();
      const body = bodyRef.current;
      if (!body || !playing || reduced.current || fallen.current) return;
      fallen.current = true;
      body.lockRotations(false, true);
      body.setGravityScale(1, true);
      body.applyImpulse({ x: id % 2 ? 1.2 : -1.2, y: 2, z: 4 }, true);
      body.applyTorqueImpulse({ x: 0.4, y: 0.2, z: 0.4 }, true);
    }} />
  </RigidBody>;
}

function BeltScene({ playing, visible }: { playing: boolean; visible: boolean }) {
  const width = useThree(state => state.size.width);
  const gl = useThree(state => state.gl);
  const frames = useRef(0);
  const extent = Math.max(4, width / 160);
  const count = Math.ceil(extent * 2 / BELT_SPACING) + 2;
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  useFrame(() => {
    const wrapper = gl.domElement.parentElement;
    if (++frames.current === 12) wrapper?.setAttribute("data-belt-ready", "true");
    const line = bodies.current.filter(body => body && Math.abs(body.translation().z) < 0.2 && Math.abs(body.translation().y - 0.68) < 0.15).map(body => body!.translation().x).sort((a, b) => a - b);
    let gap = BELT_SPACING;
    for (let i = 1; i < line.length; i++) gap = Math.min(gap, line[i]! - line[i - 1]! - 1.12);
    wrapper?.setAttribute("data-belt-gap", String(gap));
  });
  return <>
    <OrthographicCamera makeDefault position={[0, 3.5, 14]} onUpdate={camera => camera.lookAt(0, 0.7, 0)} zoom={85} near={0.5} far={50} />
    <directionalLight position={[-4, 8, 6]} intensity={2.5} castShadow shadow-normalBias={0.025} shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={8} shadow-camera-bottom={-5} />
    <Environment resolution={64}><Lightformer form="rect" intensity={3} position={[0, 6, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 10, 1]} /><Lightformer form="rect" intensity={2} position={[-6, 2, 4]} rotation={[0, Math.PI / 2, 0]} scale={[5, 5, 1]} /></Environment>
    <mesh position={[0, -0.07, 0]} receiveShadow><boxGeometry args={[extent * 2 + 5, 0.22, 1.7]} /><meshStandardMaterial color="#d5d5d5" roughness={0.8} /></mesh>
    <Physics gravity={[0, -9.81, 0]} timeStep={1 / 120} numSolverIterations={12} paused={!visible || !playing}>
      <RigidBody type="fixed" colliders={false}><CuboidCollider args={[extent + 4, 0.1, 0.85]} position={[0, -0.05, 0]} /></RigidBody>
      {Array.from({ length: count }, (_, id) => <BeltParcel key={`${count}-${id}`} id={id} playing={playing} visible={visible} extent={extent} bodies={bodies} />)}
    </Physics>
    <ContactShadows position={[0, -0.2, 0]} opacity={0.25} scale={extent * 2 + 5} blur={2.8} far={7} />
  </>;
}

export default function ConveyorBelt({ signedIn }: { signedIn: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const wrapRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!motion.matches);
    const change = () => setPlaying(!motion.matches);
    motion.addEventListener("change", change);
    const observer = new IntersectionObserver(entries => setVisible(entries.some(entry => entry.isIntersecting)));
    if (wrapRef.current) observer.observe(wrapRef.current);
    return () => { observer.disconnect(); motion.removeEventListener("change", change); };
  }, []);
  return <section className="conveyor-section" id="conveyor" ref={wrapRef} aria-label="Интерактивная движущаяся лента с коробками">
    <div className="conveyor-heading">
      <h2>С кем работаем сегодня?</h2>
      <p>Найдите закупки своих клиентов и не упускайте новые возможности для бизнеса.</p>
      <Link className="cta-button" to={signedIn ? "/tenders" : "/auth"}>Войти</Link>
    </div>
    <div className="conveyor-canvas">
      <Canvas shadows dpr={[1, 1.5]} frameloop={visible ? "always" : "demand"} gl={{ antialias: true, alpha: true }} onCreated={({ gl }) => gl.setClearColor("#ffffff", 0)}>
        <BeltScene playing={playing} visible={visible} />
      </Canvas>
    </div>
    <button type="button" className="conveyor-motion-toggle" aria-label={playing ? "Остановить анимацию" : "Включить анимацию"} onClick={() => setPlaying(value => !value)}><span aria-hidden="true">{playing ? "Ⅱ" : "▷"}</span></button>
  </section>;
}

import { Link } from "@tanstack/react-router";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrthographicCamera } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import type { Group } from "three";
import { ParcelMesh } from "./landing-parcel";

type MovingParcel = { x: number; y: number; vx: number; vy: number; spin: number; fallen: boolean };

function BeltParcel({ id, playing, visible, extent }: { id: number; playing: boolean; visible: boolean; extent: number }) {
  const group = useRef<Group>(null);
  const state = useRef<MovingParcel>({ x: -extent + id * 1.8, y: 0.68, vx: 0, vy: 0, spin: 0, fallen: false });
  const reduced = useRef(false);
  useEffect(() => { reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }, []);
  useFrame((_, delta) => {
    const mesh = group.current;
    if (!mesh) return;
    const p = state.current;
    const dt = Math.min(delta, 0.05);
    if (visible && playing) {
      if (p.fallen) {
        p.vy -= 7 * dt; p.y += p.vy * dt; p.x += p.vx * dt;
        mesh.rotation.z += p.spin * dt; mesh.rotation.x += p.spin * dt * 0.5;
      } else p.x -= dt * 0.65;
      if (p.x < -extent - 1.4 || p.y < -4) {
        p.x = extent + 1.2; p.y = 0.68; p.fallen = false;
        mesh.rotation.set(0, 0, 0);
      }
    }
    mesh.position.set(p.x, p.y, 0);
  });
  return <group ref={group} position={[state.current.x, 0.68, 0]}>
    <ParcelMesh id={id} castShadow={false} onActivate={event => {
      event.stopPropagation();
      const p = state.current;
      if (!playing || reduced.current || p.fallen) return;
      p.fallen = true; p.vy = 2.5; p.vx = id % 2 ? 2 : -2; p.spin = id % 2 ? 2 : -2;
    }} />
  </group>;
}

function BeltScene({ playing, visible }: { playing: boolean; visible: boolean }) {
  const width = useThree(state => state.size.width);
  const gl = useThree(state => state.gl);
  const frames = useRef(0);
  const extent = Math.max(4, width / 160);
  const count = Math.ceil(extent * 2 / 1.8) + 2;
  useFrame(() => { if (++frames.current === 12) gl.domElement.parentElement?.setAttribute("data-belt-ready", "true"); });
  return <>
    <OrthographicCamera makeDefault position={[2, 3.5, 14]} onUpdate={camera => camera.lookAt(0, 0.7, 0)} zoom={85} near={0.5} far={50} />
    <directionalLight position={[-4, 8, 6]} intensity={2.5} castShadow shadow-normalBias={0.025} shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={8} shadow-camera-bottom={-5} />
    <Environment resolution={64}><Lightformer form="rect" intensity={3} position={[0, 6, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 10, 1]} /><Lightformer form="rect" intensity={2} position={[-6, 2, 4]} rotation={[0, Math.PI / 2, 0]} scale={[5, 5, 1]} /></Environment>
    <mesh position={[0, -0.07, 0]} receiveShadow><boxGeometry args={[extent * 2 + 5, 0.22, 1.7]} /><meshStandardMaterial color="#d5d5d5" roughness={0.8} /></mesh>
    {Array.from({ length: count }, (_, id) => <BeltParcel key={`${count}-${id}`} id={id} playing={playing} visible={visible} extent={extent} />)}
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
      <h2>С кем работаем<br />сегодня?</h2>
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

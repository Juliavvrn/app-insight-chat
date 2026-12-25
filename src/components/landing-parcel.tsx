import { useEffect, useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";

// Separate faces keep the shipping label on the side and the large mark on the front.
function makeParcelTexture(face: "front" | "side" | "top", id: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#c98a49";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = i % 2 ? "rgba(255,235,195,.09)" : "rgba(75,35,10,.055)";
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 1);
  }
  const rounded = (x: number, y: number, w: number, h: number, radius: number) => {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
  };
  if (face === "front") {
    ctx.fillStyle = "#432307";
    rounded(56, 180, 400, 272, 18);
    for (let i = 0; i < 3; i++) rounded(56 + i * 78, 100, 56, 56, 10);
    ctx.fillStyle = "#ce914e";
    rounded(152, 254, 58, 142, 4); rounded(308, 254, 58, 142, 4);
  } else if (face === "side") {
    ctx.fillStyle = "#f2ede3"; rounded(278, 60, 164, 235, 5);
    ctx.fillStyle = "#211b15";
    ctx.font = "12px Arial"; ctx.fillText("ITENDER / DELIVERY", 290, 83);
    for (let i = 0; i < 26; i++) ctx.fillRect(292 + i * 5, 96, i % 3 === 0 ? 3 : 2, 37);
    ctx.font = "bold 42px Arial"; ctx.fillText(id % 2 ? "LDN" : "MOW", 294, 190);
    ctx.font = "14px Arial"; ctx.fillText("27 / 2026", 294, 218);
    for (let i = 0; i < 26; i++) ctx.fillRect(292 + i * 5, 240, i % 3 === 0 ? 3 : 2, 26);
    ctx.fillStyle = "#e8dfcc";
    ctx.font = "bold 44px Arial"; ctx.fillText("♻ ↑↑", 279, 372);
    ctx.font = "bold 38px Arial"; ctx.fillText("ITender", 245, 450);
    ctx.strokeStyle = "rgba(65,35,10,.6)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(502, 8); ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(237,207,164,.55)";
    ctx.fillRect(214, 0, 84, 512); ctx.fillRect(0, 214, 512, 84);
    ctx.strokeStyle = "rgba(79,43,14,.35)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 256); ctx.lineTo(512, 256); ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function ParcelMesh({ id, size = [1.12, 1.12, 1.02], castShadow = true, onActivate, register }: { id: number; register?: (mesh: THREE.Mesh | null) => void; size?: [number, number, number]; castShadow?: boolean; onActivate?: (event: ThreeEvent<PointerEvent>) => void }) {
  const textures = useMemo(() => ({ front: makeParcelTexture("front", id), side: makeParcelTexture("side", id), top: makeParcelTexture("top", id) }), [id]);
  const materials = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ map: textures.side, roughness: 0.88 });
    const top = new THREE.MeshStandardMaterial({ map: textures.top, roughness: 0.9 });
    const bottom = new THREE.MeshStandardMaterial({ color: "#995f30", roughness: 0.95 });
    const front = new THREE.MeshStandardMaterial({ map: textures.front, roughness: 0.88 });
    return [side, side, top, bottom, front, side];
  }, [textures]);

  useEffect(() => () => { Object.values(textures).forEach(t => t.dispose()); materials.forEach(m => m.dispose()); }, [textures, materials]);

  return <mesh {...(register ? { ref: register } : {})} castShadow={castShadow} receiveShadow material={materials} {...(onActivate ? { onPointerDown: onActivate, onPointerOver: onActivate, onPointerMove: onActivate } : {})}>
    <boxGeometry args={size} />
  </mesh>;
}

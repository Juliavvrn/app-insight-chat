import { useEffect, useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";

function makeLabelTexture(id: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = id % 2 ? "#c97e3d" : "#d48c49";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle corrugated-cardboard grain.
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 2 ? "rgba(255,220,170,.055)" : "rgba(80,35,10,.035)";
    ctx.fillRect(x, y, 1 + Math.random() * 3, 1);
  }

  ctx.fillStyle = "#452407";
  ctx.fillRect(270, 190, 188, 188);
  ctx.fillStyle = "#df9f59";
  ctx.fillRect(302, 220, 42, 128);
  ctx.fillRect(382, 220, 42, 128);
  ctx.fillRect(302, 220, 122, 34);
  ctx.fillStyle = "#452407";
  for (let i = 0; i < 3; i++) ctx.fillRect(270 + i * 37, 151, 28, 28);

  // Shipping label and barcode.
  ctx.fillStyle = "#f3eee4";
  ctx.fillRect(30, 250, 116, 150);
  ctx.fillStyle = "#151515";
  ctx.font = "bold 28px Arial";
  ctx.fillText(id % 2 ? "МОСКВА" : "ЗАКУПКИ", 39, 286);
  ctx.font = "15px Arial";
  ctx.fillText("КЛИЕНТЕНДЕР", 39, 312);
  for (let i = 0; i < 17; i++) {
    ctx.fillRect(43 + i * 5, 335, i % 3 === 0 ? 3 : 2, 43);
  }
  ctx.font = "bold 20px Arial";
  ctx.fillText("↑ ↑", 43, 388);

  // Small brand stamp.
  ctx.fillStyle = "#181512";
  ctx.font = "bold 22px Arial";
  ctx.fillText("Клиент", 30, 70);
  ctx.font = "bold 13px Arial";
  ctx.fillText("тендер", 30, 96);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function ParcelMesh({ id, size = [1.12, 1.12, 1.02], castShadow = true, onActivate, register }: { id: number; register?: (mesh: THREE.Mesh | null) => void; size?: [number, number, number]; castShadow?: boolean; onActivate?: (event: ThreeEvent<PointerEvent>) => void }) {
  const texture = useMemo(() => makeLabelTexture(id), [id]);
  const materials = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: "#b86c32", roughness: 0.88 });
    const top = new THREE.MeshStandardMaterial({ color: "#d18a49", roughness: 0.9 });
    const bottom = new THREE.MeshStandardMaterial({ color: "#995427", roughness: 0.95 });
    const front = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.88 });
    return [side, front, top, bottom, front, side];
  }, [texture]);

  useEffect(() => () => { texture.dispose(); materials.forEach(m => m.dispose()); }, [texture, materials]);

  return <mesh {...(register ? { ref: register } : {})} castShadow={castShadow} receiveShadow material={materials} {...(onActivate ? { onPointerDown: onActivate, onPointerOver: onActivate, onPointerMove: onActivate } : {})}>
    <boxGeometry args={size} />
  </mesh>;
}

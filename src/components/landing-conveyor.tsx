import { useEffect, useRef, useState } from "react";

type Parcel = { x: number; y: number; w: number; h: number; angle: number; vx: number; vy: number; spin: number; fallen: boolean; tone: number; label: string };

const labels = ["НОВЫЙ ТЕНДЕР", "КЛИЕНТ · 024", "ЗАКУПКИ", "ПОСТАВКА", "ПРИОРИТЕТ", "КЛИЕНТЕНДЕР", "МОСКВА · 077"];

export default function ConveyorBelt() {
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  useEffect(() => { setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => { playingRef.current = playing; }, [playing]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !wrap || !context) return;
    const ctx: CanvasRenderingContext2D = context;

    let visible = true;
    let width = 0, height = 0, raf = 0, last = 0, beltOffset = 0, spawnClock = 0, labelIndex = 0;
    let pointer = { x: -1000, y: -1000, active: false };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const parcels: Parcel[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = window.innerWidth < 650 ? 265 : 330;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!parcels.length) {
        const count = Math.max(4, Math.ceil(width / 205) + 1);
        for (let i = 0; i < count; i++) parcels.push(makeParcel(30 + i * (width / count), i % 2));
      }
    };

    function makeParcel(x: number, row = 0): Parcel {
      const w = Math.min(174, Math.max(118, width * .135));
      const h = w * .67;
      const y = height - 79 - h - (row ? 7 : 0);
      return { x, y, w, h, angle: 0, vx: 0, vy: 0, spin: 0, fallen: false, tone: Math.floor(Math.random() * 3), label: labels[labelIndex++ % labels.length] ?? "ЗАКУПКИ" };
    }

    const pointerPosition = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top, active: true };
    };
    const clearPointer = () => { pointer.active = false; pointer.x = -1000; pointer.y = -1000; };
    canvas.addEventListener("pointermove", pointerPosition);
    canvas.addEventListener("pointerdown", pointerPosition);
    canvas.addEventListener("pointerleave", clearPointer);

    function drawParcel(p: Parcel) {
      ctx.save();
      ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
      ctx.rotate(p.angle);
      const x = -p.w / 2, y = -p.h / 2;
      const colors = [["#d99252", "#bd7139", "#e5a56c"], ["#d18a4d", "#ad642f", "#e6a16a"], ["#c98245", "#a95f2d", "#dfa06a"]][p.tone] ?? ["#d99252", "#bd7139", "#e5a56c"];
      ctx.shadowColor = "rgba(35,42,34,.22)"; ctx.shadowBlur = 17; ctx.shadowOffsetY = 9;
      ctx.fillStyle = colors[0]!; ctx.fillRect(x, y, p.w, p.h);
      ctx.fillStyle = colors[1]!; ctx.beginPath(); ctx.moveTo(x + p.w, y); ctx.lineTo(x + p.w + 23, y + 13); ctx.lineTo(x + p.w + 23, y + p.h - 1); ctx.lineTo(x + p.w, y + p.h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = colors[2]!; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 23, y + 13); ctx.lineTo(x + p.w + 23, y + 13); ctx.lineTo(x + p.w, y); ctx.closePath(); ctx.fill();
      ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = "#34251b"; ctx.fillRect(x + 13, y + 15, p.w * .48, p.h * .57);
      ctx.fillStyle = "#d99252"; ctx.fillRect(x + 27, y + 28, 12, p.h * .29);
      ctx.fillStyle = "#f7f1e7"; ctx.fillRect(x + p.w - 47, y + 12, 35, 29);
      ctx.fillStyle = "#46372c"; ctx.font = "bold 6px Arial"; ctx.fillText("КЛ", x + p.w - 39, y + 24); ctx.fillText("024", x + p.w - 40, y + 34);
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = "bold 7px Arial"; ctx.fillText(p.label, x + 12, y + p.h - 10);
      ctx.restore();
    }

    function drawBelt(dt: number) {
      const beltY = height - 91;
      const speed = playingRef.current ? 92 : 0;
      beltOffset = (beltOffset + speed * dt) % 46;
      ctx.fillStyle = "#e7e9e5"; ctx.fillRect(0, beltY + 10, width, 54);
      ctx.fillStyle = "#c6cbc5"; ctx.fillRect(0, beltY + 8, width, 5);
      ctx.fillStyle = "#f9faf8"; ctx.fillRect(0, beltY + 14, width, 5);
      ctx.strokeStyle = "#aeb5ae"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, beltY + 65); ctx.lineTo(width, beltY + 65); ctx.moveTo(0, beltY + 73); ctx.lineTo(width, beltY + 73); ctx.stroke();
      for (let x = -46 - beltOffset; x < width + 46; x += 46) {
        ctx.fillStyle = "#f8faf8"; ctx.beginPath(); ctx.ellipse(x, beltY + 24, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#c4cbc4"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#d9ded8"; ctx.beginPath(); ctx.arc(x, beltY + 24, 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#aeb5ae"; ctx.fillRect(0, beltY + 80, width, 5);
      ctx.fillStyle = "rgba(38,51,42,.06)"; ctx.fillRect(0, beltY + 86, width, 13);
    }

    function frame(time: number) {
      if (!visible) { last = time; raf = window.requestAnimationFrame(frame); return; }
      const dt = Math.min(.035, last ? (time - last) / 1000 : .016); last = time;
      ctx.clearRect(0, 0, width, height);
      const beltY = height - 91;
      drawBelt(dt);
      spawnClock += dt;
      const moving = playingRef.current ? 92 : 0;
      for (const p of parcels) {
        if (!reduced && !p.fallen && pointer.active) {
          const px = p.x + p.w / 2, py = p.y + p.h / 2;
          const dx = px - pointer.x, dy = py - pointer.y;
          if (dx * dx + dy * dy < 112 * 112) {
            p.fallen = true;
            p.vx = (dx >= 0 ? 1 : -1) * (105 + Math.random() * 100);
            p.vy = -145 - Math.random() * 100;
            p.spin = (Math.random() > .5 ? 1 : -1) * (1.7 + Math.random() * 2.4);
          }
        }
        if (p.fallen) {
          p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt; p.vx *= Math.pow(.985, dt * 60);
          if (p.y > height + 80 || p.x < -p.w - 80 || p.x > width + 100) p.x = -9999;
        } else {
          p.x -= moving * dt;
        }
        if (p.x > -p.w - 40 && p.x < width + 80) drawParcel(p);
      }
      for (let i = parcels.length - 1; i >= 0; i--) { const parcel = parcels[i]; if (parcel && (parcel.x === -9999 || parcel.x < -parcel.w - 100)) parcels.splice(i, 1); }
      const live = parcels.filter(p => !p.fallen);
      const rightmost = live.reduce((m, p) => Math.max(m, p.x + p.w), -1000);
      if (live.length < 2 || (rightmost < width + 20 && spawnClock > 1.15)) {
        parcels.push(makeParcel(width + 25, Math.random() > .5 ? 1 : 0)); spawnClock = 0;
      }
      raf = window.requestAnimationFrame(frame);
    }

    const visibilityObserver = new IntersectionObserver(entries => { visible = entries.some(e => e.isIntersecting); });
    visibilityObserver.observe(wrap);
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);
    resize();
    raf = window.requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); visibilityObserver.disconnect(); canvas.removeEventListener("pointermove", pointerPosition); canvas.removeEventListener("pointerdown", pointerPosition); canvas.removeEventListener("pointerleave", clearPointer); };
  }, []);

  return (
    <section className="conveyor-section" ref={wrapRef} aria-label="Интерактивная движущаяся лента с коробками">
      <div className="conveyor-heading"><span className="section-kicker">ДВИЖЕНИЕ НЕ ОСТАНАВЛИВАЕТСЯ</span><h2>Новые возможности<br /><span>появляются каждый день.</span></h2><p>Проведите курсором по коробкам — они разлетятся, а на их месте появятся новые.</p><button type="button" className="conveyor-control" onClick={() => setPlaying(value => !value)}>{playing ? "Приостановить ленту" : "Запустить ленту"}</button></div>
      <canvas ref={canvasRef} className="conveyor-canvas" aria-label="Проведите курсором или коснитесь коробки, чтобы сбить её" />
      <div className="conveyor-caption"><span><i /> ЛЕНТА РАБОТАЕТ БЕЗ ОСТАНОВКИ</span><span>НАВЕДИТЕ КУРСОР ИЛИ КОСНИТЕСЬ КОРОБКИ ↗</span></div>
    </section>
  );
}

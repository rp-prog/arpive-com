const GOLD = "201, 162, 39";
const GREEN = "34, 197, 94";
const RED = "239, 68, 68";

function mulberry32(seed) {
  let t = seed >>> 0;
  return function rand() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function makeSeries(count, seed, start) {
  const rand = mulberry32(seed);
  const candles = [];
  let price = start;
  for (let i = 0; i < count; i += 1) {
    const drift = (rand() - 0.48) * 1.8;
    const open = price;
    const close = clamp(open + drift, 18, 82);
    const high = Math.max(open, close) + rand() * 1.6;
    const low = Math.min(open, close) - rand() * 1.6;
    candles.push({ open, close, high, low, up: close >= open });
    price = close;
  }
  return candles;
}

export function createMarketField(canvas) {
  const ctx = canvas.getContext("2d", { alpha: true });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointer = { x: 0.5, y: 0.42, tx: 0.5, ty: 0.42, active: false };
  const series = makeSeries(72, 2026, 50);
  let width = 0;
  let height = 0;
  let dpr = 1;
  let raf = 0;
  let running = false;
  let last = 0;
  let offset = 0;
  let pulse = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function onPointer(event) {
    const point = event.touches ? event.touches[0] : event;
    if (!point) return;
    pointer.tx = point.clientX / Math.max(width, 1);
    pointer.ty = point.clientY / Math.max(height, 1);
    pointer.active = true;
  }

  function onLeave() {
    pointer.active = false;
    pointer.tx = 0.5;
    pointer.ty = 0.42;
  }

  function yFor(value) {
    const top = height * 0.16;
    const span = height * 0.68;
    return top + ((82 - value) / 64) * span;
  }

  function drawGrid() {
    ctx.save();
    ctx.strokeStyle = "rgba(201, 162, 39, 0.045)";
    ctx.lineWidth = 1;
    const gap = width < 720 ? 42 : 56;
    const shiftX = (pointer.x - 0.5) * 18;
    const shiftY = (pointer.y - 0.5) * 12;
    for (let x = -gap; x < width + gap; x += gap) {
      ctx.beginPath();
      ctx.moveTo(x + shiftX, 0);
      ctx.lineTo(x + shiftX, height);
      ctx.stroke();
    }
    for (let y = -gap; y < height + gap; y += gap) {
      ctx.beginPath();
      ctx.moveTo(0, y + shiftY);
      ctx.lineTo(width, y + shiftY);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCandles(time) {
    const count = series.length;
    const slot = width < 720 ? 20 : 26;
    const body = slot * 0.52;
    const travel = reduceMotion ? 0 : offset;
    const parallax = (pointer.x - 0.5) * 28;

    ctx.save();
    for (let i = 0; i < count + 8; i += 1) {
      const candle = series[i % count];
      const x = ((i * slot - travel) % (count * slot) + count * slot) % (count * slot) - slot + parallax;
      if (x < -slot || x > width + slot) continue;

      const dist = Math.abs(x / width - pointer.x);
      const glow = pointer.active ? clamp(1 - dist * 2.4, 0, 1) : 0.12;
      const alpha = 0.38 + glow * 0.4;
      const color = candle.up ? GREEN : RED;
      const yHigh = yFor(candle.high);
      const yLow = yFor(candle.low);
      const yOpen = yFor(candle.open);
      const yClose = yFor(candle.close);
      const top = Math.min(yOpen, yClose);
      const bodyH = Math.max(2.2, Math.abs(yClose - yOpen));

      ctx.strokeStyle = `rgba(${color}, ${0.34 + glow * 0.4})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, yHigh);
      ctx.lineTo(x, yLow);
      ctx.stroke();

      ctx.fillStyle = `rgba(${color}, ${alpha})`;
      ctx.fillRect(x - body / 2, top, body, bodyH);

      if (glow > 0.55) {
        ctx.strokeStyle = `rgba(${GOLD}, ${0.18 + glow * 0.25})`;
        ctx.strokeRect(x - body / 2 - 1.5, top - 1.5, body + 3, bodyH + 3);
      }
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = `rgba(${GOLD}, 0.42)`;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < count; i += 1) {
      const candle = series[i];
      const x = ((i * slot - travel) % (count * slot) + count * slot) % (count * slot) - slot + parallax * 0.6;
      const y = yFor(candle.close) + Math.sin(time * 0.0012 + i * 0.35) * 1.4;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawPulse(time) {
    const cx = pointer.x * width;
    const cy = pointer.y * height;
    const radius = 90 + Math.sin(time * 0.002) * 10;
    const gradient = ctx.createRadialGradient(cx, cy, 8, cx, cy, radius);
    gradient.addColorStop(0, `rgba(${GOLD}, ${pointer.active ? 0.16 : 0.07})`);
    gradient.addColorStop(1, "rgba(7, 9, 13, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    pulse = (pulse + 0.012) % 1;
    ctx.beginPath();
    ctx.strokeStyle = `rgba(${GOLD}, ${0.12 * (1 - pulse)})`;
    ctx.lineWidth = 1;
    ctx.arc(width * 0.5, height * 0.28, 40 + pulse * 120, 0, Math.PI * 2);
    ctx.stroke();
  }

  function frame(time) {
    if (!running) return;
    const dt = Math.min(32, time - last || 16);
    last = time;
    pointer.x = lerp(pointer.x, pointer.tx, 0.08);
    pointer.y = lerp(pointer.y, pointer.ty, 0.08);
    if (!reduceMotion) offset += dt * 0.018;

    ctx.clearRect(0, 0, width, height);
    drawGrid();
    drawCandles(time);
    drawPulse(time);
    raf = window.requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    last = 0;
    raf = window.requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    window.cancelAnimationFrame(raf);
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onPointer, { passive: true });
  window.addEventListener("pointerleave", onLeave);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });

  if (reduceMotion) {
    pointer.x = 0.5;
    pointer.y = 0.42;
    ctx.clearRect(0, 0, width, height);
    drawGrid();
    drawCandles(0);
    drawPulse(0);
  } else {
    start();
  }

  return { start, stop };
}

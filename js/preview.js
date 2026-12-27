const STEPS = [
  {
    title: "Observe",
    copy: "Read the last bars. Notice range, pace, and where the tape paused.",
  },
  {
    title: "Frame",
    copy: "Name the setup in one sentence before the next bar prints.",
  },
  {
    title: "Decide",
    copy: "Lock the plan: what you will do, and what would prove the idea wrong.",
  },
];

function mulberry32(seed) {
  let t = seed >>> 0;
  return function rand() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function buildTape() {
  const rand = mulberry32(91);
  const candles = [];
  let price = 54;
  for (let i = 0; i < 28; i += 1) {
    const open = price;
    const close = Math.min(80, Math.max(22, open + (rand() - 0.47) * 11));
    candles.push({
      open,
      close,
      high: Math.max(open, close) + rand() * 3.2,
      low: Math.min(open, close) - rand() * 3.2,
    });
    price = close;
  }
  return candles;
}

export function createPracticePreview({ canvas, tabs, panel, copy }) {
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const candles = buildTape();
  let step = 0;
  let raf = 0;
  let running = false;
  let progress = 0.18;
  let last = 0;

  function sizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setStep(next) {
    step = (next + STEPS.length) % STEPS.length;
    tabs.forEach((tab, index) => {
      const active = index === step;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.tabIndex = active ? 0 : -1;
    });
    panel.setAttribute("aria-labelledby", tabs[step].id);
    copy.textContent = STEPS[step].copy;
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = "rgba(7, 9, 13, 0.2)";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(201, 162, 39, 0.08)";
    ctx.lineWidth = 1;
    for (let y = 18; y < height; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const pad = 14;
    const slot = (width - pad * 2) / candles.length;
    const lows = candles.map((candle) => candle.low);
    const highs = candles.map((candle) => candle.high);
    const min = Math.min(...lows) - 3;
    const max = Math.max(...highs) + 3;
    const span = Math.max(12, max - min);

    function yFor(value) {
      return pad + ((max - value) / span) * (height - pad * 2);
    }

    const scan = Math.floor(progress * (candles.length - 1));
    candles.forEach((candle, index) => {
      const x = pad + index * slot + slot / 2;
      const up = candle.close >= candle.open;
      const color = up ? "34, 197, 94" : "239, 68, 68";
      const fade = index === scan ? 1 : 0.82;
      ctx.strokeStyle = `rgba(${color}, ${0.7 * fade})`;
      ctx.beginPath();
      ctx.moveTo(x, yFor(candle.high));
      ctx.lineTo(x, yFor(candle.low));
      ctx.stroke();
      const top = yFor(Math.max(candle.open, candle.close));
      const body = Math.max(2, Math.abs(yFor(candle.open) - yFor(candle.close)));
      ctx.fillStyle = `rgba(${color}, ${0.82 * fade})`;
      ctx.fillRect(x - slot * 0.28, top, slot * 0.56, Math.max(body, 3));
    });

    const focusIndex = scan;
    const focusX = pad + focusIndex * slot + slot / 2;
    ctx.strokeStyle = "rgba(201, 162, 39, 0.55)";
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(focusX, 8);
    ctx.lineTo(focusX, height - 8);
    ctx.stroke();
    ctx.setLineDash([]);

    if (step >= 1) {
      const lastCandle = candles[focusIndex];
      const y = yFor(lastCandle.close);
      ctx.strokeStyle = "rgba(232, 212, 139, 0.95)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    if (step >= 2) {
      const lastCandle = candles[focusIndex];
      const yHigh = yFor(Math.min(max, lastCandle.high + span * 0.08));
      const yLow = yFor(Math.max(min, lastCandle.low - span * 0.08));
      ctx.fillStyle = "rgba(201, 162, 39, 0.08)";
      ctx.fillRect(pad, yHigh, width - pad * 2, yLow - yHigh);
      ctx.strokeStyle = "rgba(201, 162, 39, 0.35)";
      ctx.strokeRect(pad, yHigh, width - pad * 2, yLow - yHigh);
    }
  }

  function frame(time) {
    if (!running) return;
    const dt = Math.min(32, time - last || 16);
    last = time;
    if (!reduceMotion) {
      progress += dt * 0.00018;
      if (progress > 1) progress = 0;
    } else {
      progress = 0.18;
    }
    draw();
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

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => setStep(index, true));
    tab.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        setStep(index + 1, true);
        tabs[(index + 1) % tabs.length].focus();
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        setStep(index - 1, true);
        tabs[(index - 1 + tabs.length) % tabs.length].focus();
      }
    });
  });

  sizeCanvas();
  window.addEventListener("resize", () => {
    sizeCanvas();
    draw();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });

  setStep(0, false);
  if (reduceMotion) {
    progress = 1;
    draw();
  } else {
    start();
  }
}

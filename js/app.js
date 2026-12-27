import { createMarketField } from "./market.js";
import { createPracticePreview } from "./preview.js";

const marketCanvas = document.getElementById("market-canvas");
const previewCanvas = document.getElementById("preview-canvas");
const tabs = Array.from(document.querySelectorAll(".step"));
const panel = document.getElementById("step-panel");
const copy = document.getElementById("step-copy");

if (marketCanvas) {
  createMarketField(marketCanvas);
}

if (previewCanvas && tabs.length && panel && copy) {
  createPracticePreview({
    canvas: previewCanvas,
    tabs,
    panel,
    copy,
  });
}

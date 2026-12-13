import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { run, theme, props } from "herdr";

// Prometheus on Talos serves all captured metrics at /api/v1/query. The same
// tailnet URL works from any machine on the network (including the Talos host
// itself), so the same revision is correct on Helios (app window) and Talos
// (Prometheus host). Override per host with a `promUrl` mod prop.
const DEFAULT_PROM_URL = "https://talos.taile4d581.ts.net:9090";

// Poll cadence matches the Prometheus scrape interval (1 s).
const REFRESH_MS = 1000;
const MONO_FONT = "Menlo";

function fmtNum(v, digits) {
  return typeof v === "number" && Number.isFinite(v) ? v.toFixed(digits) : "–";
}

// Pad a value to a column width that grows with the widest value seen so far,
// so each value keeps its position when digits change and the bar widens as
// needed but never leaves stray padding behind when values shrink. Padding is
// per-column state. The line renders in a monospace font, so space padding
// aligns pixel-exactly; – pads to the same width.
const fieldWidths = new Map();
function padField(key, text) {
  const s = String(text);
  const width = Math.max(fieldWidths.get(key) || 1, s.length);
  fieldWidths.set(key, width);
  return s.padStart(width);
}

// Pick the unit for a bytes/s value: KB/s below 1 MB/s, MB/s at or above it.
// Returns a rounded numeric value (n) plus the unit; n is null when the rate
// is missing, so num() pads it to – like any other absent field.
function fmtRate(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return { n: null, unit: "–" };
  if (v < 1024) return { n: Math.round(v), unit: "KB/s" };
  return { n: Math.round(v / 1024), unit: "MB/s" };
}

// Instant queries against Prometheus recording rules. The rules precompute
// 3-second averages so the bar pulls finished values and does no windowing
// of its own. Prometheus scrapes every 1 s, so each rule always spans three
// samples.
function queries() {
  return {
    cpu: "bar:cpu_percent",
    mem: "bar:memory_percent",
    gpu_util: "bar:gpu_utilization_percent",
    watts: "bar:gpu_power_watts",
    temp: "bar:gpu_temperature_celsius",
    net_up: "bar:internet_tx_bytes_per_second",
    net_down: "bar:internet_rx_bytes_per_second",
    tok_s: "bar:llm_decode_tokens_per_second",
    slots: "bar:llm_requests_running",
    xyops: "bar:xyops_active_jobs",
  };
}

async function queryValue(url, expr) {
  const u = `${url}/api/v1/query?query=${encodeURIComponent(expr)}`;
  const response = await fetch(u);
  if (!response.ok) return null;
  const body = await response.json();
  const result = body && body.data && Array.isArray(body.data.result) ? body.data.result[0] : null;
  if (!result || !Array.isArray(result.value) || result.value.length < 2) return null;
  const v = Number(result.value[1]);
  return Number.isFinite(v) ? v : null;
}

async function queryAll(url) {
  const entries = Object.entries(queries());
  const values = await Promise.all(entries.map(([, expr]) => queryValue(url, expr)));
  const out = {};
  entries.forEach(([key], i) => {
    out[key] = values[i];
  });
  return out;
}

// Load colors for percentage values: green under 60%, amber under 85%, red
// at or above 85%. null falls back to the theme foreground (missing values).
function loadColor(pct) {
  if (typeof pct !== "number" || !Number.isFinite(pct)) return null;
  if (pct < 60) return "#4ade80";
  if (pct < 85) return "#fbbf24";
  return "#f87171";
}

// Temperature colors in four bands, scaled to DGX Spark / GB10 GPU temps
// (NVIDIA: GPU peaks 80-82 °C under sustained load, throttles near 90 °C,
// shutdown limit ~95 °C):
//   green  below 60 °C  — cool, plenty of headroom
//   yellow 60-74 °C     — warm, normal under load
//   red    75-84 °C     — hot, watch it
//   purple 85 °C+       — critical, near the throttle/shutdown point
// null falls back to the theme foreground (missing values).
function tempColor(c) {
  if (typeof c !== "number" || !Number.isFinite(c)) return null;
  if (c < 60) return "#4ade80";
  if (c < 75) return "#fbbf24";
  if (c < 85) return "#f87171";
  return "#a78bfa";
}

// Power colors in four bands, scaled to the GB10 SoC (NVIDIA: 140 W TDP;
// measured GPU draw runs ~25-45 W light and ~70 W under sustained LLM load,
// StorageReview across five OEMs):
//   green  below 60 W   — light load, lots of headroom
//   yellow 60-99 W      — sustained load, normal
//   red    100-129 W    — heavy, approaching the TDP
//   purple 130 W+       — at or above the GB10 SoC TDP
// null falls back to the theme foreground (missing values).
function wattColor(w) {
  if (typeof w !== "number" || !Number.isFinite(w)) return null;
  if (w < 60) return "#4ade80";
  if (w < 100) return "#fbbf24";
  if (w < 130) return "#f87171";
  return "#a78bfa";
}

// Icon colors: concrete hex so the bar looks the same on every theme.
const COLOR = {
  host: "#60a5fa", // blue   — 🖥️ host icon
  mem: "#22d3ee",  // cyan   — 🧠 memory icon
  up: "#34d399",   // teal   — upload arrows and rate
  down: "#60a5fa", // blue   — download arrows and rate
  llm: "#c084fc",  // purple — 🤖 and ⚡ tok/s
  req: "#f472b6",  // pink   — 💬 requests
  jobs: "#fbbf24", // amber  — 📋 xyops jobs
  sep: "#6b7280",  // gray   — · separators
};

// Returns segments: { text, bold, color }. Bold marks the numbers only;
// icons, units, and separators stay regular weight. color is a concrete hex
// or null (theme foreground). Icons replace the text labels: 🖥️ host,
// 🤖 LLM, ⚡ tokens per second, 💬 running requests, 📋 xyops jobs.
function statsFromValues(v) {
  const num = (key, x, color = null) => ({ text: padField(key, fmtNum(x, 0)), bold: true, color });
  const txt = (text, color = null) => ({ text, bold: false, color });
  // The exporter reports bytes per second; fmtRate expects KB/s and picks
  // MB/s at or above 1024 KB/s, so convert before formatting.
  const up = fmtRate(v.net_up / 1024);
  const down = fmtRate(v.net_down / 1024);
  return {
    segments: [
      txt("🖥️ ", COLOR.host),
      num("cpu", v.cpu, loadColor(v.cpu)),
      txt("% "),
      num("gpu", v.gpu_util, loadColor(v.gpu_util)),
      txt("% "),
      txt("🧠 ", COLOR.mem),
      num("mem", v.mem, loadColor(v.mem)),
      txt("% "),
      num("watts", v.watts, wattColor(v.watts)),
      txt("w "),
      num("temp", v.temp, tempColor(v.temp)),
      txt("c "),
      txt("↑", COLOR.up),
      num("up", up.n, COLOR.up),
      txt(`${up.unit} `, COLOR.up),
      txt("↓", COLOR.down),
      num("down", down.n, COLOR.down),
      txt(`${down.unit} `, COLOR.down),
      txt("· ", COLOR.sep),
      txt("🤖 ", COLOR.llm),
      txt("⚡", COLOR.llm),
      num("tok", v.tok_s, COLOR.llm),
      txt(" "),
      txt("💬", COLOR.req),
      num("req", v.slots, COLOR.req),
      txt(" · ", COLOR.sep),
      txt("📋 ", COLOR.jobs),
      num("jobs", v.xyops, COLOR.jobs),
    ],
  };
}

export default class WorkbenchBar extends View {
  init(_props, cx) {
    this.stats = statsFromValues({});
    cx.timer.every(REFRESH_MS, (cx) => this.refresh(cx));
    this.refresh(cx);
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      const url = (props() && props().promUrl) || DEFAULT_PROM_URL;
      try {
        const values = await queryAll(url);
        this.stats = statsFromValues(values);
        cx.notify();
      } catch (_err) {
        // Source unreachable; keep the last known stats on the bar.
      }
    });
  }

  render() {
    const t = theme();
    const stop = (_event, cx) => cx.stop_propagation();
    const button = (id, label, onClick) =>
      div()
        .id(id)
        .flex_none()
        .h(26)
        .px(8)
        .flex()
        .items_center()
        .justify_center()
        .rounded(6)
        .text_size(13)
        .text_color(t.dim)
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_mouse_down("left", stop)
        .on_click(onClick)
        .child(label);

    return h_flex()
      .size_full()
      .min_w(0)
      .px(10)
      .gap(4)
      .items_center()
      .justify_between()
      .bg(t.chrome)
      .border_b(1)
      .border_color(t.border)
      .child(
        h_flex()
          .gap(4)
          .items_center()
          .child(
            div()
              .flex_none()
              .mr(8)
              .text_size(13)
              .font_weight(600)
              .text_color(t.foreground)
              .child("IntraBench"),
          )
          .child(button("open-vscode", "Open in VS Code", () => run("mod.open", { name: "open-vscode" })))
          .child(button("todo", "Todo", () => run("layout.toggle", { id: "todo" }))),
      )
      .child(
        div()
          .flex_none()
          .flex()
          .items_center()
          .text_size(13)
          .text_color(t.foreground)
          .font_family(MONO_FONT)
          .children(
            this.stats.segments.map((s) =>
              div()
                .font_weight(s.bold ? 600 : 400)
                .text_color(s.color || t.foreground)
                .child(s.text),
            ),
          ),
      );
  }
}
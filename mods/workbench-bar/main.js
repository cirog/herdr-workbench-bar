import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { run, theme, props } from "herdr";

// Prometheus on Talos serves all captured metrics at /api/v1/query. The same
// tailnet URL works from any machine on the network (including the Talos host
// itself), so the same revision is correct on Helios (app window) and Talos
// (Prometheus host). Override per host with a `promUrl` mod prop.
const DEFAULT_PROM_URL = "https://talos.taile4d581.ts.net:9090";

const REFRESH_MS = 2000;
// Prometheus scrapes every 15 s, so a 5 s window often holds no samples and
// avg_over_time returns nothing. 30 s spans two or three scrapes and averages
// them, which reads as a smooth short-term average.
const WINDOW_S = 30;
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

// Instant queries against Prometheus. Basalt stays vanilla: the engine only
// exposes its own metrics and every mapping lives here and in Prometheus.
// tok/s and watts average the samples in a sliding window via avg_over_time;
// net rates are gauges read as-is.
function queries() {
  return {
    // Host metrics from generic exporters: CPU from node_exporter, GPU from
    // gpu_metrics (nvidia-smi). Basalt only supplies engine-specific signals.
    cpu: '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[1m])) * 100)',
    gpu_util: "avg(node_gpu_utilization_percent)",
    watts: `avg_over_time(avg(node_gpu_power_watts)[${WINDOW_S}s:])`,
    net_up: "node_internet_tx_bytes_per_second",
    net_down: "node_internet_rx_bytes_per_second",
    tok_s: `avg_over_time(basalt_decode_tokens_per_second[${WINDOW_S}s:])`,
    slots: "sum(basalt_requests_running)",
    xyops: "xyops_active_jobs",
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

// Returns segments: { text, bold }. Bold marks the numbers only; labels,
// units, and the LLM: separator stay regular weight. Net up/down follow the
// wattage; up and down may use different units.
function statsFromValues(v) {
  const num = (key, x) => ({ text: padField(key, fmtNum(x, 0)), bold: true });
  const txt = (text) => ({ text, bold: false });
  // The exporter reports bytes per second; fmtRate expects KB/s and picks
  // MB/s at or above 1024 KB/s, so convert before formatting.
  const up = fmtRate(v.net_up / 1024);
  const down = fmtRate(v.net_down / 1024);
  return {
    segments: [
      txt("Talos: "),
      num("cpu", v.cpu),
      txt("% "),
      num("gpu", v.gpu_util),
      txt("% "),
      num("watts", v.watts),
      txt("w "),
      txt("↑"),
      num("up", up.n),
      txt(`${up.unit} `),
      txt("↓"),
      num("down", down.n),
      txt(`${down.unit} - LLM: `),
      num("tok", v.tok_s),
      txt("t/s "),
      num("req", v.slots),
      txt("req - Xyops: "),
      num("jobs", v.xyops),
      txt("j"),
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
              div().font_weight(s.bold ? 600 : 400).child(s.text),
            ),
          ),
      );
  }
}
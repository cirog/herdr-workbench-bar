import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { run, theme, props } from "herdr";

// Basalt serves its own metrics as JSON at /metrics. This tailnet URL works
// from any machine on the network (including the Basalt host itself), so the
// same revision is correct on Helios (app window) and Talos (Basalt host).
// Override per host with a `basaltUrl` mod prop when the name differs.
const DEFAULT_BASALT_URL = "https://talos.taile4d581.ts.net:30001/metrics";

const REFRESH_MS = 2000;
const WINDOW_MS = 5000;
const MONO_FONT = "Menlo";

function fmtNum(v, digits) {
  return typeof v === "number" && Number.isFinite(v) ? v.toFixed(digits) : "–";
}

// Pad a value to a fixed field width (right-aligned) so each value keeps the
// same position in the line even when digits change; – pads to the same width.
// The line renders in a monospace font, so space padding aligns pixel-exactly.
function padField(text, width) {
  return text.padStart(width);
}

// Sliding window: average the samples from the last WINDOW_MS. Idle servers
// report null tok_s; record those as 0 so tok/s reads 0, never –. Wattage
// averages only samples with a finite power value; no samples shows –.
function avgWindow(samples, now) {
  const kept = samples.filter((s) => now - s.t <= WINDOW_MS);
  if (!kept.length) return { tokS: 0, watts: "–", kept };
  const tokS = kept.reduce((sum, s) => sum + s.v, 0) / kept.length;
  const watts = kept.map((s) => s.w).filter((w) => typeof w === "number" && Number.isFinite(w));
  const avgWatts = watts.length ? watts.reduce((a, b) => a + b, 0) / watts.length : "–";
  return { tokS, watts: avgWatts, kept };
}

// Basalt /metrics shape: { live: { tok_s, slots: { active, total } },
// hardware: { cpu, gpus: [ { util, power, … } ] } }
// Pick the unit for a bytes/s value: KB/s below 1 MB/s, MB/s at or above it.
// Returns a rounded numeric value (n) plus the unit; n is null when the rate
// is missing, so num() pads it to – like any other absent field.
function fmtRate(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return { n: null, unit: "–" };
  if (v < 1024) return { n: Math.round(v), unit: "KB/s" };
  return { n: Math.round(v / 1024), unit: "MB/s" };
}

// Returns segments: { text, bold }. Bold marks the numbers only; labels,
// units, and the LLM: separator stay regular weight. Net up/down follow the
// wattage; up and down may use different units.
function statsFromBasalt(payload, tokSAvg, wattAvg) {
  const live = payload && payload.live;
  const hw = payload && payload.hardware;
  const gpu = hw && Array.isArray(hw.gpus) && hw.gpus[0] ? hw.gpus[0] : {};
  const num = (v, width) => ({ text: padField(fmtNum(v, 0), width), bold: true });
  const txt = (text) => ({ text, bold: false });
  const up = fmtRate(hw && hw.net_up_bytes_s);
  const down = fmtRate(hw && hw.net_down_bytes_s);
  return {
    segments: [
      txt("Talos: "),
      num(hw && hw.cpu, 3),
      txt("% "),
      num(gpu.util, 3),
      txt("% "),
      num(wattAvg, 4),
      txt("w "),
      num(up.n, 5),
      txt(` ${up.unit} `),
      num(down.n, 5),
      txt(` ${down.unit}  - LLM: `),
      num(tokSAvg, 5),
      txt("t/s "),
      num(live && live.slots && live.slots.active, 2),
      txt(" slots"),
    ],
  };
}

export default class WorkbenchBar extends View {
  init(_props, cx) {
    this.stats = statsFromBasalt({}, 0, "–");
    this.samples = [];
    cx.timer.every(REFRESH_MS, (cx) => this.refresh(cx));
    this.refresh(cx);
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      const url = (props() && props().basaltUrl) || DEFAULT_BASALT_URL;
      try {
        const response = await fetch(url);
        if (!response.ok) return;
        const payload = await response.json();
        if (!payload || typeof payload !== "object") return;
        const now = Date.now();
        const live = payload.live;
        const gpu =
          payload.hardware && Array.isArray(payload.hardware.gpus) && payload.hardware.gpus[0]
            ? payload.hardware.gpus[0]
            : {};
        const tokS =
          live && typeof live.tok_s === "number" && Number.isFinite(live.tok_s) ? live.tok_s : 0;
        const watts = typeof gpu.power === "number" && Number.isFinite(gpu.power) ? gpu.power : null;
        this.samples.push({ t: now, v: tokS, w: watts });
        const { tokS: tokSAvg, watts: wattAvg, kept } = avgWindow(this.samples, now);
        this.samples = kept;
        this.stats = statsFromBasalt(payload, tokSAvg, wattAvg);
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
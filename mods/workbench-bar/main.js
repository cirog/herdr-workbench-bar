import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { run, theme, props } from "herdr";

// Basalt serves its own metrics as JSON at /metrics. This tailnet URL works
// from any machine on the network (including the Basalt host itself), so the
// same revision is correct on Helios (app window) and Talos (Basalt host).
// Override per host with a `basaltUrl` mod prop when the name differs.
const DEFAULT_BASALT_URL = "https://talos.taile4d581.ts.net:30001/metrics";

const REFRESH_MS = 2000;

function fmtTps(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return "–";
  return v >= 10 ? `${Math.round(v)}/s` : `${v.toFixed(1)}/s`;
}

function fmtSlots(active, total) {
  if (typeof active !== "number" || !Number.isFinite(active)) return "–";
  if (typeof total !== "number" || !Number.isFinite(total)) return `${Math.round(active)}`;
  return `${Math.round(active)}/${Math.round(total)}`;
}

// Basalt /metrics shape: { live: { tok_s, slots: { total, active, queue_depth } } }
function statsFromBasalt(payload) {
  const live = payload && payload.live;
  if (!live || typeof live !== "object") return null;
  const slots = live.slots && typeof live.slots === "object" ? live.slots : {};
  return {
    tps: fmtTps(live.tok_s),
    slots: fmtSlots(slots.active, slots.total),
  };
}

export default class WorkbenchBar extends View {
  init(_props, cx) {
    this.stats = { tps: "–", slots: "–" };
    cx.timer.every(REFRESH_MS, (cx) => this.refresh(cx));
    this.refresh(cx);
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      const url = (props() && props().basaltUrl) || DEFAULT_BASALT_URL;
      try {
        const response = await fetch(url);
        if (!response.ok) return;
        const stats = statsFromBasalt(await response.json());
        if (stats) {
          this.stats = stats;
          cx.notify();
        }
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

    const stat = (label, value) =>
      div()
        .flex_none()
        .text_size(13)
        .text_color(t.dim)
        .child(`${label} ${value}`);

    return h_flex()
      .size_full()
      .min_w(0)
      .px(10)
      .gap(4)
      .items_center()
      .justify_end()
      .bg(t.chrome)
      .border_b(1)
      .border_color(t.border)
      .child(stat("tok/s", this.stats.tps))
      .child(stat("slots", this.stats.slots))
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
      .child(button("todo", "Todo", () => run("layout.toggle", { id: "todo" })));
  }
}
# IntraBench

IntraBench adds a slim strip above your Herdr workspace, above the tab bar. Its left side shows the **IntraBench** label, **Open in VS Code**, and **Todo**; its right side shows one live monitoring line fed by the Talos Prometheus stack. The buttons open the current folder in VS Code and toggle the installed Prompt Queue in a right sidebar. The bar follows your current theme and leaves workspace controls unchanged.

![IntraBench](preview.png)

## What you see

The top strip is 34 px tall at 100% zoom and sits above the tab bar, so the strip aligns with the first tab. It uses the current theme's chrome color and a 1 px bottom border. The left stays empty for the macOS window controls. On the left, the 13 px semibold **IntraBench** label comes before **Open in VS Code**, which comes before **Todo**. On the right, one white line in a monospace font (Menlo) shows live Talos monitoring in the literal format `Talos: {cpu}% {gpu}% {watts}w {up} {down}  - LLM: {tok_s}t/s {slots} slots  - Xyops: {jobs} jobs`, for example `Talos:   7%  96%  52w  24 KB/s   180 KB/s  - LLM:   175t/s  2 slots  - Xyops:   1 jobs`. The numbers are bold; labels, units, and the `- LLM:` and `- Xyops:` separators stay regular weight. Each value sits in a fixed-width, right-aligned, space-padded column (cpu 3, gpu 3, watts 4, net up 5, net down 5, tok/s 5, slots 2, jobs 2), and the monospace font makes the padding align pixel-exactly, so the text does not shift when digits change; missing values pad with **–** to the same width. The line uses the theme foreground (white) so the numbers and percents stand out; the buttons use the theme dim text.

## How it behaves

- The right line shows live Talos monitoring in the literal format `Talos: {cpu}% {gpu}% {watts}w {up} {down}  - LLM: {tok_s}t/s {slots} slots  - Xyops: {jobs} jobs` in a monospace font, with the numbers bold and everything else regular weight: CPU and GPU utilization percent, GPU power in watts, internet network up and down in KB/s or MB/s (rounded integers, KB/s below 1 MB/s), generation throughput in tokens per second, active slot count, and active xyOps job count. Each value is padded to a fixed column width so the text does not move when values change. tok/s and watts are 30-second sliding-window averages computed by Prometheus (`avg_over_time`); the window is wider than the 15-second scrape interval so it always spans at least two samples. An idle server shows **0** for tok/s, not **–**. CPU, GPU, tok/s, watts, slots, and jobs all round to integers. It refreshes every 2 seconds. A missing field shows **–** in its own segment, and the line keeps the last values when a poll fails.
- **Open in VS Code** hands the current window context to the installed VS Code mod. It opens the focused terminal's folder, including remote folders when Remote - SSH is set up.
- **Todo** toggles the installed Prompt Queue in a right-side layout block for the focused terminal. It opens and hides the sidebar without opening a popup or sending a prompt.
- Hover gives each button the theme's hover fill and foreground text. The buttons stay in the left group, above the first tab. The bar itself adds no shortcuts, agent-status indicators, or moving controls.

## Built from

1. Make `mods/workbench-bar/mod.json` with `{"title":"IntraBench","place":"top","size":34}`. Herdr docks one 34 px block above the existing layout. Keep the person's layout out of the package.
2. In `mods/workbench-bar/main.js`, default-export a `View` subclass from `gpui-kit`. Render a full-size `h_flex()` from `gpui-base` with `justify_between()`, `theme().chrome`, and a bottom border in `theme().border`. The left group is an `h_flex()` with 4 px gap holding a plain, noninteractive, non-shrinking `div()` label (**IntraBench**, 13 px semibold theme foreground text, 8 px right margin) before **Open in VS Code** and **Todo**. The right group is a non-shrinking `div()` with 13 px theme foreground text and `font_family("Menlo")`, holding one `div()` per stats segment; number segments get `font_weight(600)`, icons, labels and units get `font_weight(400)`, and each segment carries a `color` (concrete hex, or `null` for the theme foreground) applied as `text_color`. Keep the two buttons at the sizes above and use the theme colors `dim`, `hover`, and `foreground`. Import `run`, `theme`, and `props` from `herdr`.
3. Give the buttons IDs `open-vscode` and `todo`. Stop propagation on left mouse-down. On click, call `run("mod.open", { name: "open-vscode" })` for **Open in VS Code** and `run("layout.toggle", { id: "todo" })` for **Todo**. The bar takes one optional `promUrl` prop (the Prometheus base URL, default `https://talos.taile4d581.ts.net:9090`) and stores only its last polled stats; it uses no art, files, or programs of its own.
4. Every 1 second, `cx.spawn` an async `refresh` that fires all instant queries in parallel against `{promUrl}/api/v1/query` and renders the results as one line. The queries are Prometheus **recording rules** (`bar:*`) that precompute 3-second averages, so the bar pulls finished values and does no windowing of its own. Prometheus scrapes every 1 second, so each rule always spans three samples. Rules: `bar:cpu_percent` (from node_exporter idle rate), `bar:memory_percent` (node_exporter: available vs total), `bar:gpu_utilization_percent`, `bar:gpu_power_watts` and `bar:gpu_temperature_celsius` (from the gpu_metrics exporter, nvidia-smi), `bar:internet_tx/rx_bytes_per_second` (internet-only per-flow classification), `bar:llm_decode_tokens_per_second` and `bar:llm_requests_running` (from Basalt's vanilla exposition), `bar:xyops_active_jobs`. Render each net rate as a rounded integer KB/s below 1 MB/s and MB/s at or above it, with no space between the number and the unit. Pad each value right-aligned into a column that grows with the widest value seen so far and never leaves stray padding when values shrink; a missing value renders **–** at the current width. Icons replace the text labels: 🖥️ host, 🧠 memory, 🤖 LLM, ⚡ tokens per second, 💬 running requests, 📋 xyops jobs; `·` separates the groups. The line reads `🖥️ {cpu}% {gpu}% 🧠{mem}% {watts}w {temp}c ↑{up}{unit} ↓{down}{unit} · 🤖 ⚡{tok} 💬{req} · 📋 {jobs}`. The 🧠 icon distinguishes the memory percentage from the cpu and gpu percentages. Colors: cpu, gpu, and memory numbers are load-colored (green below 60%, amber below 85%, red at or above 85%, theme foreground when missing), the 🧠 icon itself is cyan; the temperature number is banded by DGX Spark / GB10 GPU heat — green below 60 °C (cool), yellow 60-74 °C (warm), red 75-84 °C (hot), purple 85 °C+ (critical, near the ~90 °C throttle / ~95 °C shutdown point) — no icon, just the colored number and the `c` unit; the watts number is banded by GB10 SoC power — green below 60 W (light load), yellow 60-99 W (sustained load), red 100-129 W (heavy, approaching TDP), purple 130 W+ (at or above the 140 W GB10 SoC TDP) — likewise colored number plus `w` unit only; ↑ upload is teal, ↓ download blue; 🤖/⚡ purple, 💬 pink, 📋 amber; separators gray. The ↑ marks upload (tx) and ↓ download (rx). A query returning no result shows **–**; a failed poll keeps the last known line.
5. In the personal layout, dock the block above the `tabs` block inside the workspace column, so the strip aligns with the first tab. The column's first child becomes `{"id":"workbench-bar","type":"block","size":{"px":34},"content":{"mod":"workbench-bar"}}`, before the tabs block. Keep the personal layout out of the package.

## The Prometheus stack

The bar queries a Prometheus server on Talos that centralises all capture:

- **Prometheus** (`~/opt/monitoring/bin/prometheus`, user service `prometheus`, `http://127.0.0.1:9090`, 15-day retention) scrapes every 15 s.
- **node_exporter** (user service `node-exporter`, `:9100`) for host metrics; netdev collectors exclude `lo`, `docker*`, `br-*`, `veth*`, `tailscale*`.
- **Basalt** `:30001/metrics` for engine and hardware metrics (`basalt_*`): CPU, GPU utilization and power, decode throughput, slots.
- **xyops-metrics** (user service `xyops-metrics`, `:9101`) exports `xyops_active_jobs` from the xyOps hub API.
- **net-internet-metrics** (user service `net-internet-metrics`, `:9102`) exports `node_internet_rx/tx_bytes_per_second`, counting only physical/WAN interfaces (`en*`, `wl*`), not LAN bridges, Docker, or Tailscale.

Install the units with `systemctl --user enable --now prometheus node-exporter xyops-metrics net-internet-metrics` after copying the config from `~/opt/monitoring/config/prometheus.yml`.

## Watch out

- Install both `open-vscode` and `todo` separately. The bar delegates to them instead of reimplementing them. `open-vscode` launches the local VS Code app or its URL handler. Remote folders also need the VS Code Remote - SSH extension and an SSH host that the mod can resolve.
- Show a personal layout before installing `mods/workbench-bar/`. Shipped layouts are read-only. If it does not dock on shipped Main, use `herdr-app do layout.clone --name main --as main-workbench`. The clone keeps your style and saved choices. If a personal layout still has no dock, add `{"id":"workbench-bar","type":"block","size":{"px":34},"content":{"mod":"workbench-bar"}}` above its workspace in a column.

  Reuse an existing Todo block or add this block to the personal layout:

  ```json
  {
    "id": "todo",
    "type": "block",
    "content": { "mod": "todo" },
    "size": { "px": 330, "min": 260, "max": 560 },
    "hidden": true
  }
  ```

  Add it as the last child of the resizable row containing the active terminal, before any outer padding or margins. Keep this personal-layout block out of the package.
- If docking wraps your old root in a new column, keep the old root's look on the new outer root. In Main, that means `theme`, `terminal_padding`, `titlebar`, `traffic_lights`, and `preview`. Leaving them on the inner row can change the theme or bring back the system title bar.
- Rebuild and install only a single bar. Very narrow windows can clip the buttons. No `keys.json` entry is needed.
- The bar depends on the Prometheus stack on Talos. If Prometheus is down the line freezes on the last known values; restart with `systemctl --user restart prometheus` and check targets at `http://127.0.0.1:9090/targets`.

## Done when

- The Herdr mod check passes. The strip sits above the tab bar with **IntraBench**, **Open in VS Code**, and **Todo** left-aligned above the first tab and the live monitoring line right-aligned; the original sidebar, tabs, panes, and theme remain in use.
- With a terminal focused, **Open in VS Code** opens its folder. **Todo** opens and hides the right sidebar without a popup or prompt send.
- With the Prometheus stack running on Talos, the right line shows `Talos: {cpu}% {gpu}% {watts}w {up} {down}  - LLM: {tok_s}t/s {slots} slots  - Xyops: {jobs} jobs` with live values and updates within 2 seconds.
- The package contains the mod folder, this recipe, and a screenshot of the rendered bar named **preview.png**.
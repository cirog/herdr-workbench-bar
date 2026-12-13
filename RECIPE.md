# IntraBench

IntraBench adds a slim strip above your Herdr workspace, above the tab bar. Its left side shows the **IntraBench** label, **Open in VS Code**, and **Todo**; its right side shows one live Talos performance line. The buttons open the current folder in VS Code and toggle the installed Prompt Queue in a right sidebar. The bar follows your current theme and leaves workspace controls unchanged.

![IntraBench](preview.png)

## What you see

The top strip is 34 px tall at 100% zoom and sits above the tab bar, so the strip aligns with the first tab. It uses the current theme's chrome color and a 1 px bottom border. The left stays empty for the macOS window controls. On the left, the 13 px semibold **IntraBench** label comes before **Open in VS Code**, which comes before **Todo**. On the right, one white line in a monospace font (Menlo) shows live Talos performance in the literal format `Talos: {cpu}% {gpu}% {watts}w {up} {down}  - LLM: {tok_s}t/s {slots} slots`, for example `Talos:   7%  96%  52w  24 KB/s   180 KB/s  - LLM:   175t/s  2 slots`. The numbers are bold; labels, units, and the `- LLM:` separator stay regular weight. Each value sits in a fixed-width, right-aligned, space-padded column (cpu 3, gpu 3, watts 4, net up 5, net down 5, tok/s 5, slots 2), and the monospace font makes the padding align pixel-exactly, so the text does not shift when digits change; missing values pad with **–** to the same width. The line uses the theme foreground (white) so the numbers and percents stand out; the buttons use the theme dim text. The label uses the theme foreground and an 8 px right margin. The strip has 10 px side padding and a 4 px gap between children. Each button is 26 px tall with 8 px side padding, 6 px corner radii, and 13 px dim text in the current UI font.

## How it behaves

- The right line shows live Talos stats in the literal format `Talos: {cpu}% {gpu}% {watts}w {up} {down}  - LLM: {tok_s}t/s {slots} slots` in a monospace font, with the numbers bold and everything else regular weight: CPU and GPU utilization percent, GPU power in watts, network up and down in KB/s or MB/s (rounded integers, KB/s below 1 MB/s), generation throughput in tokens per second, and active slot count. Each value is padded to a fixed column width so the text does not move when values change. tok/s and watts are averages of the samples in a sliding 5-second window; an idle server shows **0** for tok/s, not **–**. CPU, GPU, tok/s, watts, and slots all round to integers. It refreshes every 2 seconds. A missing field shows **–** in its own segment (for example before the first successful poll), and the line keeps the last values when a poll fails.
- **Open in VS Code** hands the current window context to the installed VS Code mod. It opens the focused terminal's folder, including remote folders when Remote - SSH is set up.
- **Todo** toggles the installed Prompt Queue in a right-side layout block for the focused terminal. It opens and hides the sidebar without opening a popup or sending a prompt.
- Hover gives each button the theme's hover fill and foreground text. The buttons stay in the left group, above the first tab. The bar itself adds no shortcuts, agent-status indicators, or moving controls.

## Built from

1. Make `mods/workbench-bar/mod.json` with `{"title":"IntraBench","place":"top","size":34}`. Herdr docks one 34 px block above the existing layout. Keep the person's layout out of the package.
2. In `mods/workbench-bar/main.js`, default-export a `View` subclass from `gpui-kit`. Render a full-size `h_flex()` from `gpui-base` with `justify_between()`, `theme().chrome`, and a bottom border in `theme().border`. The left group is an `h_flex()` with 4 px gap holding a plain, noninteractive, non-shrinking `div()` label (**IntraBench**, 13 px semibold theme foreground text, 8 px right margin) before **Open in VS Code** and **Todo**. The right group is a non-shrinking `div()` with 13 px theme foreground text and `font_family("Menlo")`, holding one `div()` per stats segment; number segments get `font_weight(600)`, labels and units get `font_weight(400)`. Keep the two buttons at the sizes above and use the theme colors `dim`, `hover`, and `foreground`. Import `run`, `theme`, and `props` from `herdr`.
3. Give the buttons IDs `open-vscode` and `todo`. Stop propagation on left mouse-down. On click, call `run("mod.open", { name: "open-vscode" })` for **Open in VS Code** and `run("layout.toggle", { id: "todo" })` for **Todo**. The bar takes one optional `basaltUrl` prop (the Basalt metrics endpoint) and stores only its last polled stats; it uses no art, files, or programs of its own.
4. Poll Basalt every 2 seconds with `cx.timer` and `fetch`. GET the Basalt metrics endpoint and build one line from `hardware.cpu`, `hardware.gpus[0].util`, `hardware.gpus[0].power`, `hardware.net_up_bytes_s`, `hardware.net_down_bytes_s`, `live.tok_s`, and `live.slots.active`. Render each net rate as a rounded integer KB/s below 1 MB/s and MB/s at or above it. Pad each value into a fixed-width right-aligned column (cpu 3, gpu 3, watts 4, net up 5, net down 5, tok/s 5, slots 2; a missing value pads **–** to the same width) so the text stays in place as values change. Keep a small buffer of `{ t, v, w }` samples (tok/s and GPU watts) and average the ones from the last 5 seconds (sliding window); record a null or missing `tok_s` as 0 so idle reads **0**, and average only finite `power` values, showing **–** when none exist. Default the endpoint to `https://talos.taile4d581.ts.net:30001/metrics`, which works from any machine on the tailnet, including the Basalt host; accept a `basaltUrl` mod prop to override it per host. Show **–** per missing segment before the first successful poll, and keep the last values when a poll fails.
5. In the personal layout, dock the block above the `tabs` block inside the workspace column, so the strip aligns with the first tab. The column's first child becomes `{"id":"workbench-bar","type":"block","size":{"px":34},"content":{"mod":"workbench-bar"}}`, before the tabs block. Keep the personal layout out of the package.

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

## Done when

- The Herdr mod check passes. The strip sits above the tab bar with **IntraBench**, **Open in VS Code**, and **Todo** left-aligned above the first tab and the live Talos line right-aligned; the original sidebar, tabs, panes, and theme remain in use.
- With a terminal focused, **Open in VS Code** opens its folder. **Todo** opens and hides the right sidebar without a popup or prompt send.
- With the Basalt server running on Talos, the right line shows `Talos: {cpu}% {gpu}% {watts}w | {tok_s}t/s {slots} slots` with live values and updates within 2 seconds.
- The package contains the mod folder, this recipe, and a screenshot of the rendered bar named **preview.png**.

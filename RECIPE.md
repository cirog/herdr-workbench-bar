# IntraBench

IntraBench adds a slim strip above your Herdr workspace. Its right side shows live Basalt stats, the **IntraBench** label, **Open in VS Code**, and **Todo**. The buttons open the current folder in VS Code and toggle the installed Prompt Queue in a right sidebar. The bar follows your current theme and leaves workspace controls unchanged.

![IntraBench](preview.png)

## What you see

The top strip is 34 px tall at 100% zoom. It uses the current theme's chrome color and a 1 px bottom border. The left stays empty for the macOS window controls. On the right, **tok/s** and **slots** come before the 13 px semibold **IntraBench** label, which comes before **Open in VS Code**, which comes before **Todo**. The stats and buttons use the theme dim text. The label uses the theme foreground and an 8 px right margin. The strip has 10 px side padding and a 4 px gap between children. Each button is 26 px tall with 8 px side padding, 6 px corner radii, and 13 px dim text in the current UI font.

## How it behaves

- **tok/s** and **slots** show live Basalt server stats: current generation throughput in tokens per second, and active slots over total slots (running requests over running plus queued). They refresh every 2 seconds. They show **–** when no data source answers, and keep the last values when a poll fails.
- **Open in VS Code** hands the current window context to the installed VS Code mod. It opens the focused terminal's folder, including remote folders when Remote - SSH is set up.
- **Todo** toggles the installed Prompt Queue in a right-side layout block for the focused terminal. It opens and hides the sidebar without opening a popup or sending a prompt.
- Hover gives each button the theme's hover fill and foreground text. The buttons stay at the right edge. The bar itself adds no shortcuts, agent-status indicators, or moving controls.

## Built from

1. Make `mods/workbench-bar/mod.json` with `{"title":"IntraBench","place":"top","size":34}`. Herdr docks one 34 px block above the existing layout. Keep the person's layout out of the package.
2. In `mods/workbench-bar/main.js`, default-export a `View` subclass from `gpui-kit`. Render a full-size, right-aligned `h_flex()` from `gpui-base` with `theme().chrome` and a bottom border in `theme().border`. Add a plain, noninteractive, non-shrinking `div()` label before **Open in VS Code**, with 13 px semibold theme foreground text and an 8 px right margin. Keep the two buttons at the sizes above and use the theme colors `dim`, `hover`, and `foreground`.
3. Give the buttons IDs `open-vscode` and `todo`. Stop propagation on left mouse-down. On click, call `run("mod.open", { name: "open-vscode" })` for **Open in VS Code** and `run("layout.toggle", { id: "todo" })` for **Todo**. Import `run`, `theme`, and `props` from `herdr`. The bar takes one optional `basaltUrl` prop (the Basalt metrics endpoint) and stores only its last polled stats; it uses no art, files, or programs of its own.
4. Poll Basalt every 2 seconds with `cx.timer` and `fetch`. GET the Basalt metrics endpoint and read `live.tok_s` for **tok/s** (render as `N/s`, one decimal below 10) and `live.slots.active`/`live.slots.total` for **slots** (render as `active/total`). Default the endpoint to `https://talos.taile4d581.ts.net:30001/metrics`, which works from any machine on the tailnet, including the Basalt host; accept a `basaltUrl` mod prop to override it per host. Show **–** before the first successful poll, and keep the last values when a poll fails.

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

- The Herdr mod check passes. The strip appears above the workspace with **tok/s** and **slots** before the **IntraBench** label and the buttons; the original sidebar, tabs, panes, and theme remain in use.
- With a terminal focused, **Open in VS Code** opens its folder. **Todo** opens and hides the right sidebar without a popup or prompt send.
- With the Basalt server running on Talos, **tok/s** shows current throughput and **slots** shows `active/total` and updates within 2 seconds.
- The package contains the mod folder, this recipe, and a screenshot of the rendered bar named **preview.png**.

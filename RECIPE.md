# IntraBench

IntraBench adds a slim strip above your Herdr workspace. Its right side shows the **IntraBench** label, **Open in VS Code**, and **Todo**. The buttons open the current folder in VS Code and your Prompt Queue. The bar follows your current theme and leaves workspace controls unchanged.

![IntraBench](preview.png)

## What you see

The top strip is 34 px tall at 100% zoom. It uses the current theme's chrome color and a 1 px bottom border. The left stays empty for the macOS window controls. On the right, the 13 px semibold **IntraBench** label comes before **Open in VS Code**, which comes before **Todo**. The label uses the theme foreground and an 8 px right margin. The strip has 10 px side padding and a 4 px gap between children. Each button is 26 px tall with 8 px side padding, 6 px corner radii, and 13 px dim text in the current UI font.

## How it behaves

- **Open in VS Code** hands the current window context to the installed VS Code mod. It opens the focused terminal's folder, including remote folders when Remote - SSH is set up.
- **Todo** opens the installed Prompt Queue for the focused terminal. Opening it does not send anything.
- Hover gives each button the theme's hover fill and foreground text. The buttons stay at the right edge. The bar itself adds no shortcuts, agent-status indicators, or moving controls.

## Built from

1. Make `mods/workbench-bar/mod.json` with `{"title":"IntraBench","place":"top","size":34}`. Herdr docks one 34 px block above the existing layout. Keep the person's layout out of the package.
2. In `mods/workbench-bar/main.js`, default-export a `View` subclass from `gpui-kit`. Render a full-size, right-aligned `h_flex()` from `gpui-base` with `theme().chrome` and a bottom border in `theme().border`. Add a plain, noninteractive, non-shrinking `div()` label before **Open in VS Code**, with 13 px semibold theme foreground text and an 8 px right margin. Keep the two buttons at the sizes above and use the theme colors `dim`, `hover`, and `foreground`.
3. Give the buttons IDs `open-vscode` and `todo`. Stop propagation on left mouse-down, then on click call `run("mod.open", { name })` with the matching ID. Import `run` and `theme` from `herdr`. The bar takes no props, stores no state, and uses no art, files, network calls, or programs of its own.

## Watch out

- Install both `open-vscode` and `todo` separately. The bar delegates to them instead of reimplementing them. `open-vscode` launches the local VS Code app or its URL handler. Remote folders also need the VS Code Remote - SSH extension and an SSH host that the mod can resolve.
- Show a personal layout before installing `mods/workbench-bar/`. Shipped layouts are read-only. If it does not dock on shipped Main, use `herdr-app do layout.clone --name main --as main-workbench`. The clone keeps your style and saved choices. If a personal layout still has no dock, add `{"id":"workbench-bar","type":"block","size":{"px":34},"content":{"mod":"workbench-bar"}}` above its workspace in a column.
- If docking wraps your old root in a new column, keep the old root's look on the new outer root. In Main, that means `theme`, `terminal_padding`, `titlebar`, `traffic_lights`, and `preview`. Leaving them on the inner row can change the theme or bring back the system title bar.
- Build and install only a single bar. Very narrow windows can clip the buttons. No `keys.json` entry is needed.

## Done when

- The Herdr mod check passes. The strip appears above the workspace with the **IntraBench** label before **Open in VS Code**; the original sidebar, tabs, panes, and theme remain in use.
- With a terminal focused, **Open in VS Code** opens its folder and **Todo** shows its Prompt Queue without sending a prompt.
- The package contains the mod folder, this recipe, and a screenshot of the rendered bar named **preview.png**.

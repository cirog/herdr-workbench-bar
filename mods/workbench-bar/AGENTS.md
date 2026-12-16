# IntraBench installation

For Ciro's setup, install and update IntraBench on **both Helios and Talos**. Use the same published revision on both hosts. Installing it on one host or updating GitHub does not update the other host.

1. On each host, install `mods/workbench-bar/` under `${HERDR_APP_HOME:-$HOME/.config/herdr-app}`. Keep the folder name `workbench-bar` and check that the local `open-vscode` and `todo` mods are present. Wire that host's personal layout with a Todo block as described in the [recipe](https://github.com/cirog/herdr-workbench-bar/blob/main/RECIPE.md#watch-out).
2. Run `herdr-app check "${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/workbench-bar"` on each host. Report a pass or a blocker for each host.
3. If a Herdr window is open, verify that **IntraBench**, **Open in VS Code**, and **Todo** appear in the top bar. Click **Todo** to open and hide the right sidebar; confirm that no popup appears and no prompt is sent. If the bar is missing, follow the [docking instructions](https://github.com/cirog/herdr-workbench-bar/blob/main/RECIPE.md#watch-out) for that host's personal layout. Keep each host's layout, theme, and keys local. If no window is open, report that the visual and toggle checks did not run.
4. On a laptop host, confirm the power-aware refresh: on battery the right line shows only 🔋 and the charge percent with no Prometheus polling; plugging in restores the full stats line within about 5 seconds.

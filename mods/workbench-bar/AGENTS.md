# IntraBench installation

For Ciro's setup, install and update IntraBench on **both Helios and Talos**. Use the same published revision on both hosts. Installing it on one host or updating GitHub does not update the other host.

1. On each host, install `mods/workbench-bar/` under `${HERDR_APP_HOME:-$HOME/.config/herdr-app}`. Keep the folder name `workbench-bar`. Check that the local `open-vscode` and `todo` mods are present.
2. Run `herdr-app check "${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/workbench-bar"` on each host. Report a pass or a blocker for each host.
3. If a Herdr window is open, verify that **IntraBench**, **Open in VS Code**, and **Todo** appear in the top bar. If the bar is missing, follow the [docking instructions](https://github.com/cirog/herdr-workbench-bar/blob/main/RECIPE.md#watch-out) for that host's personal layout. Keep each host's layout, theme, and keys local. If no window is open, report that the visual check did not run.

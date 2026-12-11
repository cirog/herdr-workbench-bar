import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { run, theme } from "herdr";

export default class WorkbenchBar extends View {
  render() {
    const t = theme();
    const stop = (_event, cx) => cx.stop_propagation();
    const button = (id, label, name) =>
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
        .on_click(() => run("mod.open", { name }))
        .child(label);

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
      .child(
        div()
          .flex_none()
          .mr(8)
          .text_size(13)
          .font_weight(600)
          .text_color(t.foreground)
          .child("IntraBench"),
      )
      .child(button("open-vscode", "Open in VS Code", "open-vscode"))
      .child(button("todo", "Todo", "todo"));
  }
}

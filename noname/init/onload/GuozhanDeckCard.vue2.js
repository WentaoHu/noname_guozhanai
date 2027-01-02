import { defineComponent, ref, watchEffect, openBlock, createElementBlock, normalizeClass, unref } from "vue";
import "../../../noname.js";
import { lib } from "../../library/index.js";
import { game } from "../../game/index.js";
import { ui } from "../../ui/index.js";
const _sfc_main = /* @__PURE__ */ defineComponent({
  __name: "GuozhanDeckCard",
  props: {
    tuple: {},
    catalog: {}
  },
  setup(__props) {
    const props = __props;
    const host = ref();
    const oblong = lib.config.cardshape === "oblong" && ["mobile", "long2", "nova", "long"].includes(game.layout);
    watchEffect(() => {
      if (!host.value || !props.catalog?.cards[props.tuple[2]]) return;
      const tuple = props.tuple;
      host.value.replaceChildren();
      const node = ui.create.card(void 0, "noclick", true);
      host.value.appendChild(node);
      node.name = tuple[2];
      node.suit = tuple[0];
      node.number = tuple[1];
      node.$init(tuple, props.catalog);
    });
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("span", {
        ref_key: "host",
        ref: host,
        class: normalizeClass(["deck-art", { oblong: unref(oblong) }]),
        "aria-hidden": "true"
      }, null, 2);
    };
  }
});
export {
  _sfc_main as default
};

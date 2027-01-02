const volume = ["volumn_audio", "volumn_background"];
const sound = ["background_audio", "background_speak"];
const display = ["game_speed", "ai_play_delay", "show_ai_action_bar", "animation", "auto_confirm", "show_card_prompt", "show_phase_prompt"];
const table = ["image_background", "image_background_blur", "image_background_random", "theme"];
const cards = ["card_style", "cardback_style", "cardshape", "cardtext_font", "hide_card_image"];
const generals = ["player_style", "border_style", "hp_style", "layout", "name_font"];
const sharedSettings = /* @__PURE__ */ new Set([...table, ...cards, ...generals, ...volume, ...display, ...sound, "ui_zoom", "low_performance"]);
export {
  cards,
  display,
  generals,
  sharedSettings,
  sound,
  table,
  volume
};

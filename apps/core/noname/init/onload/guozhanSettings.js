export const volume = ["volumn_audio", "volumn_background"];
export const sound = ["background_audio", "background_speak"];
export const display = ["game_speed", "ai_play_delay", "show_ai_action_bar", "animation", "auto_confirm", "show_card_prompt", "show_phase_prompt"];
export const table = ["image_background", "image_background_blur", "image_background_random", "theme"];
export const cards = ["card_style", "cardback_style", "cardshape", "cardtext_font", "hide_card_image"];
export const generals = ["player_style", "border_style", "hp_style", "layout", "name_font"];
export const sharedSettings = new Set([...table, ...cards, ...generals, ...volume, ...display, ...sound, "ui_zoom", "low_performance"]);

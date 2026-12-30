export const volume = ["volumn_audio", "volumn_background"];
export const sound = ["background_audio", "background_speak"];
export const display = ["game_speed", "auto_confirm", "show_card_prompt", "show_phase_prompt"];
export const sharedSettings = new Set([...volume, ...display, ...sound, "ui_zoom"]);

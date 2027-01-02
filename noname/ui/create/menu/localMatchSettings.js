import "../../../../noname.js";
import { rosterFactionLabels, rosterExpansionSwitches, readGuozhanPoolSettings, guozhanFactionEnabled, guozhanPackEnabled, guozhanCommandersEnabled, guozhanPoolConfigKey } from "../../../../mode/guozhan/src/pool.js";
import { hanjinLordEquipment } from "../../../../mode/guozhan/src/info/hanjinPile.js";
import { lib } from "../../../library/index.js";
import { game } from "../../../game/index.js";
function localMatchFields() {
  const fields = {};
  for (const key of ["player_number", "choice_num", "change_card", "guozhan_mode"]) {
    const config = lib.mode.guozhan.config[key];
    fields[key] = { writable: true, items: config.item, values: Object.keys(config.item ?? {}) };
  }
  for (const [id, label] of Object.entries(rosterFactionLabels)) fields["guozhanPool.factions." + id] = { writable: true, label };
  for (const [label, id] of rosterExpansionSwitches) fields["guozhanPool.packs." + id] = { writable: true, label };
  for (const [id, label] of [
    ["jun", "君主"],
    ["wild", "野心家"],
    ["jilinqianyi", "戢鳞潜翼"],
    ["commanders", "启用统领"],
    ["hanjinAdaptation", "启用应变"]
  ]) {
    fields["guozhanPool." + id] = { writable: true, label };
  }
  for (const [id, { label }] of Object.entries(hanjinLordEquipment)) fields["guozhanPool.hanjinLordDisabled." + id] = { writable: true, label };
  return fields;
}
function readLocalMatchSetting(path) {
  const [root, field, id] = path.split(".");
  const config = lib.config.mode_config.guozhan;
  if (root !== "guozhanPool") return config?.[root] ?? lib.mode.guozhan.config[root].init;
  const pool = readGuozhanPoolSettings(false);
  if (!field) return pool;
  if (field === "factions") return guozhanFactionEnabled(pool, id, readLocalMatchSetting("guozhan_mode"));
  if (field === "packs") return guozhanPackEnabled(pool, id);
  if (field === "commanders") return guozhanCommandersEnabled(pool);
  if (field === "hanjinAdaptation") return pool.hanjinAdaptation !== false;
  return id ? pool[field]?.[id] === true : pool[field] === true;
}
function saveLocalMatchSetting(path, value) {
  const [root, field, id] = path.split(".");
  if (root !== "guozhanPool") {
    game.saveConfig(root, value, "guozhan");
    if (root === "guozhan_mode") game.saveConfig("connect_guozhan_mode", value, "guozhan");
    return;
  }
  const mirrorDeckPreference = field === "hanjinAdaptation" || field === "hanjinLordDisabled";
  for (const online of mirrorDeckPreference ? [false, true] : [false]) {
    const pool = readGuozhanPoolSettings(online);
    const next = id ? { ...pool, [field]: { ...pool[field], [id]: value } } : { ...pool, [field]: value };
    game.saveConfig(guozhanPoolConfigKey(online), next);
  }
}
export {
  localMatchFields,
  readLocalMatchSetting,
  saveLocalMatchSetting
};

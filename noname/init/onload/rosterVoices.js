import "../../../noname.js";
import { get } from "../../get/index.js";
function rosterVoices(skill, player, skills, seen = /* @__PURE__ */ new Set()) {
  if (seen.has(skill)) return [];
  const split = skill.lastIndexOf("_");
  const info = skills[skill] ?? skills[skill.slice(0, split)]?.subSkill?.[skill.slice(split + 1)];
  if (!info) return [];
  const audio = info.audioname2?.[player] ?? info.audio ?? info.inherit;
  if (!audio) return [];
  const resolve = (key) => rosterVoices(key, player, skills, new Set(seen).add(skill));
  if (typeof audio === "string" && !audio.includes(".")) return resolve(audio);
  if (Array.isArray(audio)) {
    const [key, count] = audio;
    if (typeof count === "number") {
      if (skills[key]) return resolve(key).slice(0, count);
      return get.Audio.skill({ skill: key, player, info: count }).fileList;
    }
    return audio.flatMap((item) => {
      if (typeof item === "string" && !item.includes(".")) return resolve(item);
      return get.Audio.skill({ skill, player, info: item }).fileList;
    });
  }
  return get.Audio.skill({ skill, player, info: { audio, audioname: info.audioname } }).fileList;
}
export {
  rosterVoices
};

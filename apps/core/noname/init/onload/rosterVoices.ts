import { get } from "noname";

// 主页尚未把武将包注册到 lib.skill。只在将池里解析别名，保留引擎的音频命名规则。
export function rosterVoices(skill: string, player: string, skills: Record<string, Skill>, seen = new Set<string>()): string[] {
	if (seen.has(skill)) return [];
	const split = skill.lastIndexOf("_");
	const info = skills[skill] ?? skills[skill.slice(0, split)]?.subSkill?.[skill.slice(split + 1)];
	if (!info) return [];

	const audio = info.audioname2?.[player] ?? info.audio ?? info.inherit;
	if (!audio) return [];
	const resolve = (key: string) => rosterVoices(key, player, skills, new Set(seen).add(skill));
	if (typeof audio === "string" && !audio.includes(".")) return resolve(audio);
	if (Array.isArray(audio)) {
		const [key, count] = audio;
		if (typeof count === "number") {
			// 如节钺仅取原技能的前两句。
			if (skills[key]) return resolve(key).slice(0, count);
			return get.Audio.skill({ skill: key, player, info: count }).fileList;
		}
		return audio.flatMap(item => {
			if (typeof item === "string" && !item.includes(".")) return resolve(item);
			return get.Audio.skill({ skill, player, info: item }).fileList;
		});
	}
	return get.Audio.skill({ skill, player, info: { audio, audioname: info.audioname } }).fileList;
}

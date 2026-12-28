import { lib } from "noname";

// Each entry stores Yin-Yang fish, worth half a point of combined Guozhan HP.
const roster = {
	gz_han_liuxie: ["male", 3, ["tianming", "mizhao"]],
	gz_han_liubian: ["male", 3, ["shiyuan", "dushi"]],
	gz_han_zhangrang: ["male", 3, ["taoluan"]],
	gz_han_hejin: ["male", 4, ["mouzhu", "gounan"]],
	gz_han_wangyun: ["male", 4, ["lianji", "dingzhu"]],
	gz_han_wangrong: ["female", 3, ["minsi", "zhuide"]],
	gz_han_fuhuanghou: ["female", 3, ["zhukong", "qiuyuan"]],
	gz_han_fuwan: ["male", 4, ["moukui"]],
	gz_han_dongcheng: ["male", 4, ["chengzhao"]],
	gz_han_tangji: ["female", 3, ["aiwu", "juebie"]],
	gz_han_caiyong: ["male", 3, ["zhudian", "botong"]],
	gz_han_huangfusong: ["male", 5, ["fenyue"]],
	gz_han_liuchong: ["male", 4, ["jinnu", "weitun"]],
	gz_han_luojun: ["male", 3, ["minze", "jiebing"]],
	gz_han_liuyao: ["male", 4, ["kannan", "niju"]],
	gz_han_jianshuo: ["male", 4, ["jibing"]],
};

export default Object.fromEntries(
	Object.entries(roster).map(([id, [sex, hp, skills]]) => {
		const name = id.slice("gz_han_".length);
		return [
			id,
			new lib.element.Character({
				sex,
				group: "han",
				// 直接引用独立音频库。刘宠与骆俊仅有合将录音，暂不共用。
				dieAudios: [["liuchong", "luojun"].includes(name) ? "false" : (name === "jianshuo" ? "tw_jianshuo" : name) + ".mp3"],
				hp,
				maxHp: hp,
				skills: skills.map(skill => "gz_han_" + skill),
				junName: name === "liuxie" ? "gz_jun_han_liuxie" : undefined,
				img: `image/guozhan/character/${id}.jpg`,
			}),
		];
	})
);

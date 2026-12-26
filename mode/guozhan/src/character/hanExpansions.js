import { lib } from "noname";

const packs = {
	guozhan_zhen: {
		gz_han_zhujun: ["male", 4, "gz_han_zhujun", ["cuipo", "huyi"]],
		gz_han_luzhi: ["male", 4, "yl_luzhi", ["yongliang", "beikou", "xiuti"]],
	},
	guozhan_shi: {
		gz_han_jiping: ["male", 3, "gz_han_jiping", ["lieyi", "gudu"]],
		gz_han_liuyu: ["male", 3, "gz_han_liuyu", ["suifu", "anjing"]],
	},
	guozhan_bian: {
		gz_han_lingju: ["female", 3, "gz_han_lingju", ["jieyuan", "fenxin"]],
		gz_han_wuqiongzhongji: ["male", 4, "gz_han_wuqiongzhongji", ["chujian", "xinji"], ["wufu"]],
	},
	guozhan_quan: {
		gz_han_liuhong: ["male", 4, "liuhong", ["yujue"]],
		gz_han_caojie: ["female", 3, "gz_han_caojie", ["xuanhu", "shouxi"]],
	},
	guozhan_jun: {
		gz_jun_han_liuxie: ["male", 3, "pe_jun_liuxie", ["chuping", "zhuanpeng", "tianshou"]],
	},
};

export const hanExpansionSort = Object.fromEntries(Object.entries(packs).map(([pack, roster]) => [pack, Object.keys(roster)]));

export default Object.fromEntries(
	Object.entries(Object.assign({}, ...Object.values(packs))).map(([id, [sex, hp, image, skills, dieAudios = []]]) => [
		id,
		new lib.element.Character({
			sex,
			group: "han",
			hp,
			maxHp: hp,
			dieAudios,
			img: `image/character/${image}.jpg`,
			skills: skills.map(skill => `gz_han_${skill}`),
		}),
	])
);

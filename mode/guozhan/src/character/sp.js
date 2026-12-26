import { lib } from "noname";
const Character = lib.element.Character;

export default {
	gz_dengai: new Character({
		sex: "male",
		group: "jin",
		hp: 4,
		maxHp: 4,
		skills: ["tuntian", "ziliang", "gz_jixi"],
		hasSkinInGuozhan: true,
	}),
	gz_hetaihou: new Character({
		sex: "female",
		group: "qun",
		hp: 3,
		maxHp: 3,
		skills: ["zhendu", "qiluan"],
		hasSkinInGuozhan: true,
	}),
	gz_kongrong: new Character({
		sex: "male",
		group: "qun",
		hp: 3,
		maxHp: 3,
		skills: ["gz_mingshi", "lirang"],
	}),
};

export const sort = "guozhan_sp";

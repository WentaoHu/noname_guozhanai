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
};

export const sort = "guozhan_sp";

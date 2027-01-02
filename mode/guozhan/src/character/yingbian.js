import { lib } from "noname";
const Character = lib.element.Character;

export default {
	gz_sp_duyu: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_wuku", "gz_miewu"],
	}),
	gz_pk_sp_duyu: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["fakezhufu"],
		dieAudios: ["sp_duyu"],
	}),
	gz_wangji: new Character({
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["fakeqizhi", "fakejinqu"],
	}),
	gz_caoying: new Character({
		sex: "female",
		group: "wei",
		hp: 4,
		tempname: ["caoying"],
		skills: ["xinfu_lingren", "xinfu_fujian"],
	}),
	gz_guansuo: new Character({
		sex: "male",
		group: "shu",
		hp: 4,
		tempname: ["guansuo"],
		skills: ["zhengnan", "xiefang"],
	}),
};

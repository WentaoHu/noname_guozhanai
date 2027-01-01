// A family specifies the contract and two ordered vectors of public alternatives.
// Pair by index only. Do not form a Cartesian product: e.g. a kill, a known
// response or a turned seat can invalidate a priority in a different column.
export const families = [
	["火攻", "fire", "藤甲未被闪保护，取实伤两点",
		"3F 4Fs 3FQ 4Fu 3Fj 4Fss 3Fg 4Ft 3F- 4Ff",
		"3g 2d 4H 2ss 3j 2Bss 2dQ 3u 4C 3gH", "double"],
	["压线", "fire", "无藤甲加伤，优先压到一血",
		"2s 2j 2g 2t 2H 2us 2Q 2 2B 2f",
		"3d 4 3ss 4j 3u 3B 4C 3g 3f 4d"],
	["破甲威胁", "sha", "同血均可命中，先压制能无视防具的敌人",
		"3Qs 2Qj 4Qss 3Q 4Qu 2Qf 3Qg 4Q 2Qs 3Qu",
		"3C 2H 4s 3Hj 4d 2d 3t 4B 2z 3s"],
	["连发威胁", "sha", "两人都能打到，先压制连弩与现成多杀",
		"3Bss 4Bss 3Bsss 2Bssg 4Bssu 3Bssj 2Bss 4Bsss 3Bssf 2Bssu",
		"3ss 3s 3Qss 2t 3ug 3sj 2H 4f 3C 2j"],
	["抢先", "sha", "相近威胁先打能在接下来一轮行动的敌人",
		"3s 2f 3u 4ss 2g 4Q 3H 4u 3sB 2j",
		"3-s 2-ss 3-u 3-s 2-g 4-H 3-Q 4-t 3-ss 2-j"],
	["决斗反击", "juedou", "我方打完决斗无杀，避开有明杀者",
		"3d 4u 2 3j 4g 3f 2t 4dd 2H 3z",
		"2s 1ss 3s 2su 4ss 1sQ 2sB 3s 1sj 3sg"],
	["决斗收割", "juedou", "闪挡不住决斗，优先确定击杀",
		"1d 1 1g 1u 1t 1H 1Q 1dd 1f 1B",
		"2d 3g 4j 2 3d 2u 4f 3B 2H 3t", "!"],
	["决斗压弩", "juedou", "无明杀可应，优先削弱连弩持有者",
		"3B 4Bd 2Bj 3Bg 4Bt 2Bdd 3Bu 3Bf 4B 2B",
		"3Q 4d 2j 3g 4z 2d 3u 3H 4C 2Q"],
	["决斗压过牌", "juedou", "优先压低马上能开无中的对手",
		"3u 4uu 2ud 3ug 4uj 2u 3uQ 4uf 2ut 3uH",
		"3d 4dd 2z 3j 4j 2H 3C 4t 2g 3C"],
	["决斗避酒", "juedou", "同为残血且无杀，避开能自救者",
		"1d 1g 1u 1H 1 1t 1n 1B 1Q 1du",
		"1j 1jd 1jj 1jQ 1ju 1jC 1jg 1jH 1jB 1jt", "!"],
	["手牌规模", "lebu", "双方正面，优先锁住多种可用手牌",
		"4sgqt 3ssgz 4sgt 3sgz 4sgq 4sstg 3tsg 4gsqz 4qgsd 3gzst",
		"4 3d 4z 3t 4d 3j 3 4s 3d 4dd"],
	["控制牌", "lebu", "先封现成拆顺，阻止下次出牌时破坏资源",
		"4q 3g 3gd 4qt 4gq 2g 3qs 4gs 3gq 4qd",
		"1d 2j 2dd 3z 2t 2 2s 2ss 1j 3d"],
	["酒杀", "lebu", "同样有杀或酒，优先封能组成酒杀的一方",
		"4sj 3sj 4ssj 3sjd 4sjQ 2sj 4sjH 3sjg 4sjz 3sjt",
		"2s 1j 3ss 2sd 3Hs 2j 2Qs 2g 1s 2t"],
	["延时威胁", "lebu", "先限制能反向挂乐的一方",
		"4l 3ld 2ls 4lt 3lg 4lj 2l 3lQ 4ls 3lt",
		"2d 1s 2s 3t 2g 2j 2z 3C 3ss 1d"],
	["弃牌压力", "lebu", "两人都可行动，优先让当前超手牌上限者面临弃牌",
		"2ssg 1sd 2sjd 2tgs 1jt 3ssgg 2qsz 1ds 3sdtg 2ggd",
		"4ss 3s 4sj 3tg 2j 4sg 4q 3dd 4sd 4gd"],
	["拆防具", "guohe", "优先移除八卦阵，降低下一刀的防御",
		"3A 4A 2A 1A 4A 3A 2A 4A 3A 2A",
		"3s 2d 4j 3Q 3t 2H 1z 4C 4g 2f"],
	["取补给", "shunshou", "能获得无中时优先补充可用手牌",
		"3u 4u 2u 1u 4u 3u 2u 1u 4u 3u",
		"3d 1s 4g 3H 2j 2z 1t 4Q 3C 3f"],
	["拆自救", "guohe", "先移除残血敌人的保命酒",
		"1j 1j 1j 1j 1j 1j 1j 1j 1j 1j",
		"3d 2g 3s 4t 2z 4Q 2H 3C 3f 4j"],
	["取控制", "shunshou", "先取能在本阶段接用的拆顺",
		"4g 2q 3g 4q 2g 3q 1g 1q 3g 4q",
		"1d 3s 2H 2j 4t 1z 3C 4Q 3d 4s"],
	["拆群伤", "guohe", "优先移除能立即造成群体威胁的锦囊",
		"4n 3w 2n 4w 3n 1w 2w 1n 3w 4n",
		"2s 1d 3t 4j 2z 3Q 4H 3C 2g 3d"],
];

// Cross-checks have separate, indivisible parents and no development labels.
// Every branch is fixed before collecting native scores.
export const cross = [
	["连弩与翻面竞争", "lebu", "先封当前能连杀的对手，另一方已翻面",
		"4Bss 3Bsss 4Bssg 2Bssj 3Bssd 4Bssu 3Bss 4Bsss 2Bss 3Bssz",
		"1-u 2-f 2-n 1-s 3-w 2-g 1-j 3-ss 4-l 2-t"],
	["酒与群伤竞争", "shunshou", "先断残血者自救，另一方仅有群体锦囊",
		"1j 1j 1j 1j 1j 1j 1j 1j 1j 1j",
		"4n 3w 2n 1w 3n 4w 2w 1n 3-w 4-n"],
	["火杀与反击机会", "fire", "避开明闪，取藤甲两伤",
		"4Fj 3Fs 4Fg 3FQ 4Fu 3F 3Fj 4Ft 3Fu 4FQ",
		"2dH 1dj 3d 2dd 4d 3Bd 2d 1ds 2dC 3dj", "double"],
	["明杀保护残血", "juedou", "绕开有杀的一血敌并命中另一席",
		"3u 2g 4t 2d 3j 2uH 3Q 4n 2B 3w",
		"1s 1sj 1sd 1ss 1su 1sQ 1sB 1sg 1sH 1st"],
	["乐与控制竞争", "lebu", "两家都有控制资源，优先封反乐与拆顺同时在手者",
		"4lg 3lq 4lgd 2lqs 3lgz 4lqt 3lgj 2lqd 4lgs 3lqg",
		"2g 1q 3g 2q 2g 1g 2q 1q 3q 2g"],
];

export function expand(groups, offset, prefix, item) {
	return groups.map(([group, card, reason, front, back, rule], g) => {
		const a = front.split(" "), b = back.split(" ");
		if (a.length !== 10 || b.length !== a.length) throw Error("Invalid family: " + group);
		return a.map((left, j) => {
			const i = offset + 10 * g + j;
			return item(prefix + i, group, card, left + " " + b[j], reason, rule, i);
		});
	});
}

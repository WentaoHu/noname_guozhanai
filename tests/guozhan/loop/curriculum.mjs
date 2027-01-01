// Five defending positions against ten alternatives. Each cross-product
// preserves the stated objective, including the harder competing threat.
const matchups = [
	["破闪与补给", "sha", "避开明闪，打断无闪者的补给节奏",
		"2ug 3ug 4ug 2us 3us 4us 2ut 3ut 4ut 3uf", "1dd 2dQ 3dBss 2dH 1dj"],
	["酒与斩杀", "sha", "不被自救酒诱导，直接完成击杀",
		"1gt 1ss 1sg 1sq 1uH 1lg 1fQ 1uw 1wB 1nH", "1jss 1jd 1jg 1jt 1ju", "!"],
	["火杀与控牌", "fire", "对无闪藤甲造成两点伤害",
		"3Fgq 4Fgq 3Fss 4Fss 3Ftu 4Ftu 3Fl 4Fl 3FQj 4FQj", "2gC 3uH 3Bssg 4sj 2ld", "double"],
	["压血与过牌", "fire", "能安全命中时把两血压到一血",
		"2gH 2tg 2sq 2ug 2ft 2sC 2gQ 2uC 2jg 2jt", "3uB 4uf 3gt 4gf 3ssB"],
	["决斗与控场", "juedou", "我方无杀，避开可反击的控场者",
		"2gt 3gt 4gt 2qH 3qH 4qH 2lQ 3lQ 4lQ 2fq", "1sg 2sq 3sgt 4sgg 2ssl"],
	["决斗与酒杀", "juedou", "一血无酒无杀，完成击杀",
		"1dg 1dq 1dt 1dl 1df 1dn 1dw 1dH 1dQ 1dB", "1js 2sj 3ssj 1ju 2jt", "!"],
	["决斗与补牌", "juedou", "均无法响应，先压制持无中者",
		"2uq 3uq 4uq 2ut 3ut 4ut 2uf 3uf 4uf 2ugH", "3ddC 4gz 3dt 4qQ 3dn"],
	["连弩与群伤", "lebu", "多次出杀优先于单张群伤",
		"2Bsss 3Bsss 4Bsss 2Bsst 3Bsst 4Bsst 2Bssq 3Bssq 4Bssq 3Bssg", "2nd 3wd 4nt 3wH 2ng"],
	["翻面与控制", "lebu", "优先限制正面持控制牌者",
		"2gq 3gq 4gq 2gQ 3gQ 4gQ 2qj 3qj 4qj 3gqH", "1-us 2-Bss 3-wd 4-fg 2-jd"],
	["酒杀与单杀", "lebu", "压制已成形的酒杀组合",
		"2sjg 3sjg 4sjg 2sjq 3sjq 4sjq 2sjH 3sjH 4sjH 4ssj", "3st 4sd 2sQd 3ssC 4sg"],
	["救援与普通资源", "guohe", "切断唯一明桃的救援",
		"1p 2p 3p 4p 1-p", "2-z 3-t 4-s 3-H 2-C 4-z 1-t 2-s 3-C 1-H"],
	["取补给与低值牌", "shunshou", "获得可立即接用的无中",
		"1u 2u 3u 4u 1-u", "1-z 2-t 3-s 4-H 3-C 1-s 4-t 3-z 4-C 2-H"],
];
export function extra(item) {
	return matchups.flatMap(([group, card, reason, first, second, rule], g) =>
		first.split(" ").flatMap((a, i) => second.split(" ").map((b, j) => {
			const n = 401 + 50 * g + second.split(" ").length * i + j;
			return item("Q" + n, group, card, a + " " + b, reason, rule, n);
		})));
}

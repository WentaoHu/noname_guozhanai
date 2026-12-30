const sha = "sha:heart", shan = "shan:diamond";
const common = {
	seed: 505, bots: "all", commanders: true, decisions: [],
	deck: ["sha:club", "tao:heart", shan, sha, "jiu:club", "shan:club", "tao:diamond", "sha:spade"],
};
const unit = (identity, main, vice, extra) => ({
	identity, main: "gz_" + main, vice: "gz_" + vice, shown: 1, hp: 4, maxHp: 4, ...extra,
});
const wei = unit("wei", "zhanghe", "xiahouyuan", { hand: [sha, sha] });
const shu = unit("shu", "weiyan", "huangzhong");
const wu = unit("wu", "zhouyu", "lvmeng");
const recruit = (name, actor, source, enemy, follower) => ({
	...common, name: "AI-05-" + name, players: [actor, source, enemy],
	action: { type: "removeCharacter", player: 1, slots: [1] },
	expect: { vice: "gz_shibing_" + follower },
});
const strike = { type: "useCard", player: 1, target: 2, card: "sha" };
const rescue = (name, victim, ally, expect) => ({
	...common, name: "AI-05-" + name, players: [wei, { ...victim, hp: 1 }, ally],
	expectPlayer: 2, action: strike, expect,
});
const offer = vice => ({
	...common, name: "AI-05-7 穿心观察暗副 " + vice,
	players: [wu, unit("qun", "zhangren", "jiling", { hand: [sha] }), unit("wei", "xuzhu", vice, { hidden: ["vice"], hand: [vice === "guojia" ? sha : "jiu:diamond"] }),
		unit("wei", "caocao", "zhenji"), shu],
	chuanxinFollowers: ["gz_shibing_qingzhou", "gz_shibing_feixiong", "gz_shibing_huwei"],
	action: { ...strike, type: "observeChuanxin", player: 2, target: 3 }, expectPlayer: 2, expect: { hasSkills: { gz_qingzhou: true } },
});

export const scenarios = [
	recruit("1 两杀可达残血敌人", { ...shu, hand: [sha, sha] }, unit("shu", "jiangwei", "wangping"), { ...wei, hp: 1 }, "wudang"),
	recruit("1 无杀留八阵", shu, unit("shu", "jiangwei", "wangping"), { ...wei, hp: 1 }, "bazhen"),
	recruit("2 持闪且敌人有牌", { ...shu, hand: [shan], hp: 2 }, unit("shu", "machao", "zhaoyun"), wei, "baima"),
	recruit("2 缺闪选西凉", shu, unit("shu", "machao", "zhaoyun"), wei, "xiliang"),
	recruit("3 三装备一手牌补牌", { ...wu, equip: ["bagua:club", "qinglong:spade", "dilu:club"], hand: [shan] },
		unit("wu", "ganning", "chendong"), wei, "lujiang"),
	recruit("3 一装备三手牌多杀", { ...wu, equip: ["bagua:club"], hand: [sha, sha, shan] },
		unit("wu", "ganning", "chendong"), wei, "lujiang"),
	recruit("3 一装备三闪留锦帆", { ...wu, equip: ["bagua:club"], hand: [shan, shan, shan] },
		unit("wu", "ganning", "chendong"), wei, "jinfan"),
	{
		...common, name: "AI-05-4 依次招募周仓与白马", players: [
			unit("shu", "guanyu", "zhaoyun", { hidden: ["vice"] }),
			unit("shu", "liubei", "shibing1shu", { hand: [sha, sha] }),
			unit("shu", "zhangfei", "shibing1shu", { hand: [sha, sha] }), wei,
		],
		action: { type: "showCharacter", player: 1 }, expectPlayer: 2,
		expect: { vice: "gz_shibing_zhoucang" }, expectSeats: { 3: { vice: "gz_shibing_baima" } },
	},
	rescue("5 印闪指定八阵", unit("shu", "jiangwei", "huangzhong"), unit("shu", "liubei", "wangping"), { hp: 1, vice: "gz_shibing_bazhen" }),
	{
		...common, name: "AI-05-5 无合法槽禁止印牌", players: [{ ...shu, vice: "gz_shibing1shu" }, unit("shu", "jiangwei", "wangping"), wei],
		action: { type: "commanderCheck", player: 1 }, expect: { main: shu.main, vice: "gz_shibing1shu" },
	},
	{
		...rescue("6 保留涅槃移除已耗将略", unit("shu", "pangtong", "wangping"), unit("shu", "jiangwei", "liubei"),
			{ hp: 1, main: "gz_pangtong", vice: "gz_shibing_bazhen" }),
		action: { type: "sequence", player: 2, plays: [{ type: "awakenSkill", slots: ["gz_hj_jianglue"] }, strike] },
	},
	{
		...common, name: "AI-05-1 敌人在射程外", players: [
			unit("shu", "weiyan", "huangzhong", { hand: [sha, sha] }), unit("shu", "wangping", "jiangwei"),
			{ ...wei, hp: 1, equip: ["dilu:club"] }, unit("shu", "mifuren", "zhangfei"),
		],
		action: { type: "sequence", player: 1, plays: [
			{ type: "inRange", target: 3, amount: 0 }, { type: "removeCharacter", slots: [1] },
		] }, expect: { vice: "gz_shibing_bazhen" },
	},
	recruit("2 持闪但敌人空手无装备", { ...shu, hand: [shan] }, unit("shu", "zhaoyun", "machao"), { ...wei, hand: [] }, "xiliang"),
	{
		...common, name: "AI-05-5 唯一周仓已招募仍能印酒", players: [
			{ ...wei, hand: [sha] }, { ...shu, hp: 1 }, unit("shu", "guanyu", "liubei"), unit("shu", "zhangfei", "menghuo"),
		],
		action: { type: "sequence", player: 1, plays: [{ type: "removeCharacter", player: 4, slots: [1] }, strike] },
		expectPlayer: 2, expect: { hp: 1, inGame: true, main: "gz_shibing1shu", vice: shu.vice }, expectSeats: { 4: { vice: "gz_shibing_zhoucang" } },
	},
	{
		...common, name: "AI-05-6 普通伤害保留两将", players: [wei, shu, unit("shu", "jiangwei", "wangping")],
		expectPlayer: 2, action: strike, expect: { hp: 3, main: shu.main, vice: shu.vice },
	},
	{
		...common, name: "AI-05-6 低收益不移将印杀", players: [
			{ ...shu, hand: [] }, unit("shu", "wangping", "jiangwei"), { ...wei, hp: 2 },
		],
		action: { type: "phaseUse", player: 1 }, expect: { main: shu.main, vice: shu.vice },
	},
	recruit("5 保留已有锦帆避免重复", { ...wu, hand: [shan, shan, shan], skills: ["gz_jinfan"] },
		unit("wu", "ganning", "chendong"), wei, "lujiang"),
	{
		...common, name: "AI-05-6 高收益替补允许胆戾移副", players: [
			{ ...shu, hand: [sha, sha, sha] }, unit("wei", "bq_chengyu", "zhangliao", { hp: 3, maxHp: 3 }),
			unit("wei", "zangba", "caocao"), wu,
		],
		action: { type: "damage", player: 1, target: 2 }, expectPlayer: 2,
		expect: { hp: 3, vice: "gz_shibing_qingzhou" },
	},
	offer("guojia"), offer("simayi"),
];

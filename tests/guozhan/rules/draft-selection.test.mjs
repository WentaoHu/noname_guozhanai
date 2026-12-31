export const scenarios = [{
	name: "AI-01 智能选将：协同、真实体力、合法顺序、玩家直选及随机分布",
	seed: 12345,
	players: [{ main: "gz_guanyu", vice: "gz_zhangfei" }, { main: "gz_caocao", vice: "gz_zhangliao" }],
	deck: ["sha:spade"],
	action: { type: "draftSelection", player: 1 },
	decisions: [],
	expect: { main: "gz_guanyu", vice: "gz_zhangfei", hp: 4, maxHp: 4 },
}];

export async function assertDraftSelection() {
	const { get, lib, game, _status } = await import("noname");
	const { sampleDraftPair, scoreDraftPairs, selectDraftPair } = await import("/mode/guozhan/src/ai/draft/selection.js");
	const assert = (value, message) => { if (!value) throw Error("AI-01: " + message); };
	const eq = (a, b, message) => assert(JSON.stringify(a) === JSON.stringify(b), message + ": " + JSON.stringify(a));
	const guan = "gz_guanyu", zhang = "gz_zhangfei", huang = "gz_huangzhong", liu = "gz_liubei", cao = "gz_caocao";
	const list = [guan, zhang, huang];
	const key = pair => [...pair].sort().join("|");
	const previous = { active: _status.guozhanActiveFactions, connect: _status.connectMode, zhulian: lib.config.mode_config.guozhan.zhulian, online: lib.configOL, mengda: lib.character.gz_mengda };
	try {
		_status.guozhanActiveFactions = ["wei", "shu", "wu", "qun", "han"];
		lib.config.mode_config.guozhan.zhulian = true;
		lib.configOL = { ...previous.online, zhulian: true };
		const options = get.guozhanDraftOptions(list);
		eq(options.length, 3, "one option per unordered pair");
		const strong = options.find(option => key(option.pair) === key([guan, zhang]));
		const synthetic = [{ pair: [guan, zhang], total: 16 }, { pair: [zhang, "gz_zhaoyun"], total: 15 }];
		let first = 0;
		for (let i = 0; i < 1000; i++) if (sampleDraftPair(synthetic, () => (i + 0.5) / 1000, 1) === synthetic[0].pair) first++;
		assert(Math.abs(first - 731) <= 1, "T=1 analytical distribution");
		eq(strong.synergy, 7, "Guan/Zhang synergy counted once");
		eq(strong.mainRank + strong.deputyRank, get.guozhanBaseRank(guan) + get.guozhanBaseRank(zhang), "rank components");
		eq(strong.total, strong.mainRank + strong.deputyRank + strong.synergy + strong.healthScore + strong.perfectPair, "sum of components");
		assert(strong.perfectPair > 0, "perfect pair bonus enabled");
		eq(strong.health, { hp: game.players[0].hp, maxHp: game.players[0].maxHp, singleHp: !!game.players[0].singleHp }, "matches actual initialized HP");
		lib.config.mode_config.guozhan.zhulian = false;
		const pairScore = () => get.guozhanDraftOptions(list).find(option => key(option.pair) === key([guan, zhang])).perfectPair;
		eq(pairScore(), strong.perfectPair, "offline perfect pair ignores legacy setting");
		_status.connectMode = true;
		lib.configOL.zhulian = false;
		eq(pairScore(), 0, "online perfect pair can be disabled");
		lib.configOL.zhulian = true;
		_status.connectMode = false;
		eq(get.guozhanSelectDraftPair([]), undefined, "empty list");
		eq(get.guozhanSelectDraftPair([guan, guan]), undefined, "duplicate cannot pair with itself");
		eq(get.guozhanSelectDraftPair([guan, cao]), undefined, "no legal pair");
		eq(get.guozhanSelectDraftPair([guan, liu]), [liu, guan], "existing preferred main on tie");
		eq(get.guozhanSelectDraftPair([guan, liu], { selected: [guan, liu] }), [guan, liu], "human direct order preserved");
		eq(get.guozhanSelectDraftPair(list, { selected: [huang, cao], mode: "fallback", random: () => 0 }), get.guozhanRandomChoice(list, () => 0), "invalid result uses original random fallback");
		const invalidRules = { ...get.guozhanDraftRules(), rank: () => NaN };
		eq(selectDraftPair(list, invalidRules, { random: () => 0 }), get.guozhanRandomChoice(list, () => 0), "non-finite score uses original random fallback");
		const asymmetric = { ...get.guozhanDraftRules(), health: (main) => ({ hp: main === guan ? 5 : 3, maxHp: 5, singleHp: false }) };
		eq(scoreDraftPairs([liu, guan], asymmetric)[0].pair, [guan, liu], "compare both legal orders, not only legacy preference");
		let state = 42;
		const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
		const counts = new Map(options.map(option => [key(option.pair), 0]));
		for (let i = 0; i < 1000; i++) {
			const pair = get.guozhanSelectDraftPair(list, { random });
			const id = key(pair);
			assert(counts.has(id), "sampling returns only legal pairs");
			counts.set(id, counts.get(id) + 1);
		}
		assert([...counts.values()].every(count => count > 0), "all legal choices retain a chance");
		assert([...counts].every(([id, count]) => id === key(strong.pair) || count < counts.get(key(strong.pair))), "high score is most frequent in 1000 samples");
		const single = get.guozhanSelectDraftPair(list, { random: () => 0.51 });
		_status.connectMode = true;
		eq(get.guozhanSelectDraftPair(list, { random: () => 0.51 }), single, "online and offline use same scoring and RNG");
		_status.connectMode = false;
		const original = lib.character.gz_mengda;
		assert(original.doubleGroup.includes("wei") && original.doubleGroup.includes("shu"), "dual-group test fixture");
		_status.guozhanActiveFactions = ["wei", "wu"];
		// Match the round preparation's group adjustment without changing doubleGroup.
		lib.character.gz_mengda = new lib.element.Character({ ...original, group: "wei" });
		eq(get.guozhanSelectDraftPair(["gz_mengda", guan]), undefined, "disabled Shu cannot pair with Meng Da");
		assert(get.guozhanSelectDraftPair(["gz_mengda", cao])?.includes(cao), "enabled Wei side remains usable");
		eq(lib.character.gz_mengda.doubleGroup, original.doubleGroup, "original dual groups retained");
		// Synthetic fixture: ensure the Jin side cannot bypass the permanent filter.
		lib.character.gz_mengda = new lib.element.Character({ ...original, group: "wei", doubleGroup: ["wei", "jin"] });
		eq(get.guozhanSelectDraftPair(["gz_mengda", cao]), undefined, "Jin dual excluded even with an enabled side");
		eq(get.guozhanSelectDraftPair(["gz_mengda", cao], { mode: "fallback", selected: ["gz_mengda", cao] }), undefined, "fallback cannot open Jin");
	} finally {
		_status.guozhanActiveFactions = previous.active;
		_status.connectMode = previous.connect;
		lib.config.mode_config.guozhan.zhulian = previous.zhulian;
		lib.configOL = previous.online;
		lib.character.gz_mengda = previous.mengda;
	}
}

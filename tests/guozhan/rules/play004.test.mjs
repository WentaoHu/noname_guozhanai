const dark = (main, vice, extra = {}) => ({
	main: "gz_" + main, vice: "gz_" + vice, identity: "unknown",
	hidden: ["main", "vice"], shown: 0, ...extra,
});
const spare = ["shan:heart:6", "sha:club:10", "sha:spade:7", "shan:diamond:9"];

function scenario(kind, name) {
	const unviewed = kind.startsWith("unviewed");
	const enemy = kind.endsWith("shu");
	const danger = ["danger", "danger-pass", "countered", "equipment"].includes(kind);
	const laterSeats = [dark("lvbu", "pangde"), dark("han_zhangrang", "han_hejin"), dark("weiyan", "huangyueying")];
	return {
		name: "hanjin-deck PLAY-004 敕令 " + name,
		seed: 521, plannerClock: "frozen", hanjin: true, inpile: true, commanders: false, bots: "all", decisions: [],
		deck: ["sha:spade:10", "shan:diamond:9", "tao:heart:8", "sha:club:6",
			"sha:spade:9", "shan:diamond:6", "shan:diamond:8", "sha:club:7"],
		players: [
			{ main: "gz_caoren", vice: "gz_yujin", hidden: ["main"], identity: "wei",
				hand: [unviewed ? "shan:club:3" : "zhibi:club:3", "chiling:club:3",
					"wuxie:spade:11", "shan:heart:2", "sha:club:8", "shan:diamond:2"] },
			{ main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu" },
			{ main: "gz_jiaxu", vice: "gz_zhangjiao", identity: "qun" },
			dark("han_liubian", "han_liuxie", { hand: ["wuxie:club:13::guo"] }),
			dark(...(enemy ? ["zhaoyun", "huangzhong"] : ["xuzhu", "zhangliao"]),
				{ hp: danger ? 1 : 3, hand: kind === "countered" ? ["wuxie:spade:13"] : danger ? [] : spare,
					equip: kind === "equipment" ? ["chitu:heart:5"] : [],
					skills: danger ? ["fakexibing_nomingzhi"] : [] }),
			// The lethal control stops at seat five. Earlier A/B cases keep all five targets.
			...(kind === "danger-pass" ? laterSeats.map(({ main, vice }) => ({ main, vice })) : laterSeats),
		],
		action: { type: "edictResponse", player: 1, card: kind },
		expect: { identity: "wei" },
	};
}

export const scenarios = [
	scenario("healthy", "已知健康魏将保留无懈"),
	scenario("pass", "强制放行对照"),
	scenario("danger", "禁亮且无装备的一血魏将得到保护"),
	scenario("danger-pass", "禁亮且无装备的一血魏将放行则阵亡"),
	scenario("countered", "五号自保后于禁放弃反无懈"),
	scenario("equipment", "禁亮的一血魏将有装备可弃，保留无懈"),
	scenario("country", "四号国无懈选择势力，五号仍独立结算"),
	scenario("unviewed-wei", "未看主将，暗魏保留无懈"),
	scenario("unviewed-shu", "未看主将，暗蜀保留无懈"),
	scenario("known-shu", "已知暗蜀保留无懈"),
];

export async function verify(kind) {
	const { game, get, lib, _status } = await import("noname");
	const [viewer, observer, , fourth, fifth] = game.players;
	const seats = game.players.slice();
	const seat = p => seats.indexOf(p) + 1;
	const windows = [];
	const played = [];
	const choices = [];
	let countryUse;
	const seen = new WeakSet();
	const checked = (ok, message) => {
		if (!ok) throw Error(message + " " + JSON.stringify({ windows, played, choices, fourth: [fourth.hp, fourth.identity, fourth.countCards("h")] }));
	};
	_status.guozhanActiveFactions = ["wei", "shu", "qun", "han"];
	_status.initshown = true;
	checked(seats.every(p => get.guozhanCanChoosePair(p.name1, p.name2)), "场景配将不合法");
	// Fix the lookup and seat four's self-protection. Seat five's original
	// response and settlement use normal AI except in the explicit controls.
	const choose = (event, result) => event.setContent(async current => { current.result = result; });
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		if (!event || seen.has(event)) return;
		seen.add(event);
		if (event.name === "chooseControl" && event.player === viewer && event.controls?.includes("主将")
			&& event.getParent().name === "zhibi") {
			choose(event, { control: "主将", index: event.controls.indexOf("主将") });
		}
		if (event.name === "chooseControl" && event.prompt === "敕令") choices.push(seat(event.player));
		if (event.name === "chooseControl" && event.player === fourth && event.controls?.includes("对单体使用")) {
			const index = kind === "country" ? 1 : 0;
			choose(event, { control: event.controls[index], index });
		}
		if (event.name === "chooseToUse" && event.type === "wuxie" && event.player === viewer) {
			const map = event.info_map;
			const original = map._source ?? map;
			if (original.card.name !== "chiling") return;
			let depth = 0;
			for (let chain = event.getParent(); chain?.name === "_wuxie"; chain = chain.getParent(5)) {
				if (chain._info_map.card.name === "wuxie") depth++;
			}
			windows.push({
				seat: seat(original.target), depth, state: event.state,
				attitude: get.attitude(viewer, original.target),
				effect: get.effect(original.target, original.card, viewer, viewer),
				known: get.guozhanKnownGroup(viewer, original.target),
				public: get.guozhanKnownGroup(observer, original.target),
				stock: viewer.countCards("h", "wuxie"),
			});
			if (original.target === fourth || (original.target === fifth &&
				(["pass", "danger-pass"].includes(kind) || (kind === "countered" && depth === 0)))) {
				choose(event, { bool: false });
			}
		}
		if (event.name === "chooseToUse" && event.type === "wuxie" && event.source === event.player
			&& event.info_map.card.name === "chiling"
			&& (event.player === fourth || (event.player === fifth && kind === "countered"))) {
			const card = event.player.getCards("h", "wuxie")[0];
			checked(event.filterCard(card, event.player), "场景指定的无懈不可用");
			choose(event, { bool: true, card, cards: [card], targets: [] });
		}
		if (event.name === "useCard" && event.card?.name === "wuxie") {
			const response = event.getParent();
			const trigger = response.getTrigger();
			const original = response._info_map?._source ?? response._info_map;
			if (event.player === fourth) countryUse = event;
			played.push([seat(event.player), seat(original?.target), trigger?.card?.name, Boolean(get.cardtag(event.card, "guo"))]);
		}
	});
	// Match the hand count entering the edict window in viewed and unviewed cases.
	const look = viewer.getCards("h", "zhibi")[0];
	if (look) await viewer.useCard(look, fifth);
	else await viewer.discard(viewer.getCards("h").find(card => card.suit === "club" && card.name === "shan"));

	const edict = viewer.getCards("h", "chiling")[0];
	await viewer.useCard(edict, seats.filter(p => p.identity === "unknown"));
	const fifthWindow = windows.find(window => window.seat === 5);
	checked(windows.some(window => window.seat === 4 && window.depth === 1 && window.state === -1), "缺少四号反无懈窗口");
	checked(fifthWindow?.depth === 0 && fifthWindow.state === 1 && fifthWindow.stock === 1, "缺少五号独立窗口");
	checked(fifthWindow.public === "unknown" && fifthWindow.known === (look ? kind === "known-shu" ? "shu" : "wei" : "unknown"), "查看结果越界");
	checked(JSON.stringify(played[0]) === JSON.stringify([4, 4, "chiling", true]), "四号国无懈作用错席");
	checked(Boolean(countryUse?.guowuxie) === (kind === "country"), "国无懈作用范围不符");
	checked(fourth.isUnseen() && !choices.includes(4) && fourth.countCards("h", "wuxie") === 0, "四号未实际取消敕令");
	const result = {
		stock: viewer.countCards("h", "wuxie"), viewerHand: viewer.countCards("h"),
		hp: fifth.hp, hand: fifth.countCards("h"), identity: fifth.identity, inGame: fifth.isIn(),
	};
	const protect = kind === "danger";
	const lethal = kind === "danger-pass";
	const countered = kind === "countered";
	const paysEquip = kind === "equipment";
	const staysDark = protect || countered || paysEquip;
	checked(result.inGame === !lethal && result.hp === (lethal ? 0 : staysDark ? 1 : 3)
		&& result.hand === (lethal || staysDark ? 0 : 5)
		&& result.stock === (protect ? 0 : 1) && result.viewerHand === (protect ? 3 : 4)
		&& (lethal || result.identity === (staysDark ? "unknown" : kind.endsWith("shu") ? "shu" : "wei")),
	"五号结算 " + JSON.stringify(result));
	if (staysDark) checked(get.guozhanKnownGroup(observer, fifth) === "unknown", "旁观者获得了未公开势力");
	if (protect || countered) {
		const actor = protect ? 1 : 5;
		checked(played.length === 2 && JSON.stringify(played[1]) === JSON.stringify([actor, 5, "chiling", false]), "五号的无懈链不符");
	} else checked(played.length === 1, "于禁应保留无懈");
	if (paysEquip) checked(fifth.countCards("e") === 0 && choices.includes(5), "五号未弃装备");
	if (countered) checked(windows.some(window => window.seat === 5 && window.depth === 1 && window.state === -1), "缺少五号反无懈窗口");
}

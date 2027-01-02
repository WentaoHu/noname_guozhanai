// The chapter number is also the stable key for locally saved progress.
export const chapters = [
	{ title: "认识牌桌", seats: 2, time: 2, steps: ["找到自己和对手", "选牌、取消与结束回合"] },
	{ title: "杀与闪", seats: 2, time: 3, steps: ["用杀攻击", "用闪防守", "独立出杀"] },
	{ title: "我的回合", seats: 2, time: 3, steps: ["摸牌与出牌", "按体力上限弃牌"] },
	{ title: "桃与酒", seats: 4, time: 4, steps: ["受伤后吃桃", "喝酒再出杀", "濒死自救", "用桃救队友"] },
	{ title: "装备与距离", seats: 4, time: 4, steps: ["跨座攻击", "防具挡杀", "坐骑与换装"] },
	{ title: "锦囊妙计", seats: 4, time: 6, steps: ["无中生有", "过河拆桥", "顺手牵羊", "决斗", "南蛮与万箭", "无懈可击", "延时锦囊与判定"] },
	{ title: "国战与势力", seats: 6, time: 5, steps: ["选将与明置", "辨认队友", "击败最后的敌人"] },
	{ title: "武将与技能", seats: 4, time: 4, steps: ["关羽的武圣", "赵云的龙胆", "孙权的制衡", "郭嘉的遗计"] },
	{ title: "并肩作战", seats: 6, time: 5, steps: ["留桃救人", "帮队友解除限制", "决定攻击目标"] },
	{ title: "初战国战", seats: 8, time: 12, steps: ["独立选将，与电脑完成一局，胜负都算毕业"] },
];

export const handbook = [
	["轮到我了", "准备、判定、摸牌、出牌、弃牌、结束。通常摸两张。点手牌，再点目标，按确定。再点已选中的牌可取消。不想再出牌就点结束回合。弃牌时通常留到当前体力数。"],
	["基本牌", "杀攻击范围内的一人，通常每个出牌阶段一次。闪抵挡杀。桃回复一点体力，也能救濒死的人。酒加强本回合下一张杀，濒死时还能救自己。"],
	["锦囊牌", "无中生有摸两张。过河拆桥弃掉一张，顺手牵羊从距离一的角色那里拿一张。决斗轮流出杀。南蛮入侵要出杀，万箭齐发要出闪。无懈可击抵消锦囊对一个目标的效果。"],
	["为什么点不了他？", "先看提示要你出什么牌。杀通常只能打相邻座位。武器增加攻击范围，进攻坐骑让你看别人更近，防御坐骑让别人看你更远。同一栏换装会替换旧装备。"],
	["国战怎么赢？", "通常选两名同势力武将，两人的体力上限相加再平分，余下半点是半个阴阳鱼。暗置时别人还不知道你的势力。明置后看势力标记，同势力共同争胜。野心家通常要独自获胜。消灭其他势力后，阵亡的同势力队友也能获胜。"],
	["看不懂技能？", "打开武将详情看技能文字。主动技能要在合适时机点按钮，触发技能等系统询问。锁定技满足条件时通常自动生效。遇到不熟的牌，电脑可用右键，手机可长按查看详情。"],
	["和家人联机", "连到同一个局域网。在首页点联机，填家人提供的大厅地址和端口，加入约好的房间并入座。主机 AI 房间人数到齐会自动开局。快捷菜单里能看记录、切换托管。结算后退出房间，回大厅等下一局。"],
];

const key = "guozhan-academy-v1";
export function progress() {
	try {
		const { done, chapter, step } = JSON.parse(localStorage.getItem(key) || "{}");
		return {
			done: chapters.map((_, i) => i + 1).filter(n => Array.isArray(done) && done.includes(n)),
			chapter: chapters[chapter - 1] ? Number(chapter) : 1,
			step: Number.isInteger(step) && chapters[chapter - 1]?.steps[step] ? step : 0,
		};
	} catch {
		return { done: [], chapter: 1, step: 0 };
	}
}
export function saveLesson(chapter, step, finished = false) {
	const { done } = progress();
	if (finished && !done.includes(chapter)) done.push(chapter);
	try {
		localStorage.setItem(key, JSON.stringify({ done, chapter: finished ? Math.min(chapter + 1, chapters.length) : chapter, step: finished ? 0 : step }));
	} catch {
		// A private window may disallow persistent storage.
	}
}

const pairs = [
	["gz_guanyu", "gz_zhangfei"],
	["gz_xiahoudun", "gz_caoren"],
	["gz_caocao", "gz_xuzhu"],
	["gz_liubei", "gz_ganfuren"],
	["gz_zhouyu", "gz_huanggai"],
	["gz_sunquan", "gz_lvmeng"],
	["gz_lvbu", "gz_diaochan"],
	["gz_huatuo", "gz_jiaxu"],
];

export function lessonSeats(chapter, step) {
	let seats = pairs.slice(0, chapters[chapter - 1].seats);
	if (chapter === 7 && step === 2) seats = pairs.slice(0, 2);
	if (chapter === 8) {
		seats = [
			[["gz_guanyu", "gz_zhaoyun"], pairs[1], pairs[2], pairs[3]],
			[["gz_zhaoyun", "gz_guanyu"], pairs[1], pairs[2], pairs[3]],
			[pairs[5], pairs[1], pairs[2], pairs[4]],
			[["gz_guojia", "gz_caoren"], pairs[0], pairs[3], pairs[2]],
		][step];
	}
	return seats;
}

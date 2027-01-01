const jin = id => "gz_hanjin_jin_" + id;
const seat = (main, vice, identity, hand, hp = 3) => ({ main, vice, identity, hand, hp, maxHp: 4, shown: 1 });

export const scenarios = [{
	name: "晋标准 AI：选敌、保护友军、保留救命牌与放弃无收益弃牌",
	seed: 174, hanjin: true, bots: "all", deck: ["sha:spade", "tao:heart", "shan:diamond"],
	players: [
		seat("gz_hanjin_jin_xiahouhui", "gz_hanjin_jin_yanghuiyu", "jin", ["sha:spade:13", "tao:heart:8", "shan:diamond:2"]),
		seat("gz_hanjin_jin_wangyuanji", "gz_hanjin_jin_zhanghua", "jin", ["shan:club:3", "tao:diamond:4"]),
		seat("gz_guanyu", "gz_zhangfei", "shu", ["sha:club:5", "tao:heart:6", "shan:spade:8", "jiu:club:9", "sha:diamond:10"]),
		seat("gz_caocao", "gz_xiahoudun", "wei", ["sha:diamond:3"]),
	],
	action: { type: "jinStandardAI", player: 1 }, expectPlayer: 1, expect: { hp: 3 }, decisions: [],
}];

export async function checkJinAI() {
	const { game, lib, ui, _status } = await import("noname");
	const [self, ally, enemy, poor] = game.players;
	function sign(score, positive, label) {
		if (!Number.isFinite(score) || (positive ? score <= 0 : score >= 0)) throw Error(label + " 评分 " + score);
	}
	const skill = id => lib.skill[jin(id)];
	const targets = id => {
		const result = skill(id).ai.result;
		return result.player ?? result.target;
	};
	for (const id of ["shiduo", "guoyi"]) {
		sign(targets(id)(self, ally), false, id + " 友方");
		sign(targets(id)(self, enemy), true, id + " 敌方");
	}
	sign(targets("shiduo")(self, poor), false, "拼点净收益不足");
	const use = targets("fengwu");
	sign(use(self, self), true, "自己额外用牌");
	sign(use(self, ally), true, "队友额外用牌");
	sign(use(self, enemy), false, "对手额外用牌");
	const { player, use: last, recipient } = _status.event;
	const selected = ui.selected.targets.slice();
	try {
		_status.event.player = self;
		const [sha, peach, dodge] = ["sha", "tao", "shan"].map(name => self.getCards("h", name)[0]);
		const pay = skill("guoyi").check;
		sign(pay(peach), false, "保留桃");
		sign(pay(dodge), false, "保留唯一闪");
		sign(skill("lvli").check({}, self) ? 1 : -1, false, "等量手牌不弃光");
		_status.event.use = { player: enemy, card: { name: "sha" }, targets: [self] };

		const { counterCost, aidCost, deflectCost } = await import("/mode/guozhan/src/skill/character/jinStandardAI.js");
		sign(counterCost(sha), true, "保护己方");
		_status.event.use.excluded = [self];
		sign(counterCost(sha), false, "不为已排除的目标支付");
		_status.event.use = { player: enemy, card: { name: "sha" }, targets: [self] };
		sign(deflectCost(sha), false, "有闪时保留最后的反击杀");
		_status.event.use = { player: ally, card: { name: "sha" }, targets: [enemy] };
		sign(counterCost(sha), false, "不干预队友打敌人");
		_status.event.use = { player: ally, card: { name: "tao" }, targets: [self] };
		sign(deflectCost(sha), false, "不取消救援");
		_status.event.recipient = enemy;
		sign(aidCost(sha), false, "不给敌人换牌");
		_status.event.recipient = ally;
		sign(aidCost(sha), true, "能协助队友");
		ui.selected.targets.push(enemy);
		sign(targets("xiezheng")(self, ally), false, "不让队友受杀");
	} finally {
		ui.selected.targets.splice(0, ui.selected.targets.length, ...selected);
		Object.assign(_status.event, { player, use: last, recipient });
	}
	await ally.link(true);
	await enemy.link(true);
	const keqing = skill("keqing").ai.result.player;
	sign(keqing(self, ally), false, "克清不压制同伴");
	sign(keqing(self, enemy), true, "克清压制横置敌方");
}

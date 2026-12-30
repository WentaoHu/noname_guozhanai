// Inputs are snapshots. A follower replaces an ordinary soldier (zero) or
// grants a skill directly. Only recruitment and printing consume a seat limit.
export function skillValue(skill, view) {
	const { attacks, dodges, hand, equipment, reachable, threat, hp } = view;
	switch (skill) {
		case "gz_wudang":
			if (!attacks || !reachable) return 1;
			return 3 + Math.min(2, attacks) + Number(view.healing);
		case "gz_xiliang":
		case "gz_xiangbing":
			return attacks && reachable ? 5 : 2;
		case "gz_piganlidan":
			if (!view.allies) return 1;
			return attacks && reachable ? 5 : 2;
		case "gz_baima":
			return dodges && threat ? 4 + Number(hp <= 2) : 1;
		case "gz_huche":
			return view.loot ? 4 : 1;
		case "gz_lujiang":
			if (equipment > hand) return 2 + Math.min(3, equipment - hand);
			// A discard only buys usage. Keep enough attacks to use it.
			if (hand > equipment && reachable && attacks >= 2 && hand > attacks) return 4;
			return 1;
		case "gz_jinfan":
			return hand ? 3 : 1;
		case "gz_feixiong":
			return view.sameHp ? 4 : 1;
		case "gz_qingzhou":
		case "gz_bazhen":
			return 4;
		case "gz_bq_hubao":
			return attacks >= 2 && reachable ? 4 : 1;
		case "gz_bq_jiefan":
			return hand + equipment >= 2 && view.wounded ? 4 : 1;
		case "gz_bq_xianzhen":
			return attacks && reachable && view.fuel ? 4 : 1;
		case "gz_bingzhou":
			return attacks ? 3 : 1;
		case "gz_qua":
			return hand >= 3 ? 4 : 1;
		case "gz_mushun_discard":
			return hp > 1 ? 3 : 1;
		case "gz_huwei":
			return view.equipmentOnTable && attacks >= 2 ? 3 : 2;
		case "gz_niujin":
			return view.allies && hand >= 2 ? 4 : 1;
		case "gz_xiyuanjun":
			return view.allies && view.enemyHand ? 3 : 1;
		case "gz_bq_danyang":
			return hand && view.allies ? 3 : 1;
		case "gz_huangjin_leishi":
			return hand ? 3 : 1;
		default:
			return 2;
	}
}

export function followerGain(skills, view) {
	return skills.reduce((sum, skill) => sum + skillValue(skill, view), 0);
}

// A duel can turn back on the user. Without a known attack to answer,
// count less of the nominal finishing value. This only gates proactive uses.
export function printAttackValue(name, canAnswerDuel) {
	if (name === "jiu") return 2;
	if (name === "juedou" && !canAnswerDuel) return 2.5;
	return 3.5;
}

// The immediate card value is shared by all payment plans for the same use.
export function printValue(immediate, gain, loss, unique) {
	return immediate + gain - loss - (unique ? 1 : 0);
}

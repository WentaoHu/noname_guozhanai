import { physical } from "./decks.mjs";

export function windowCase(condition, scarce = false) {
	const { take, rest } = physical("hanjin");
	const borrow = condition === "fujia";
	const fire = condition === "canqu";
	const hand = [take(borrow ? "jiedao" : "sha", fire ? "fire" : "", "yingbian_" + condition)];
	if (borrow) hand.push(take("shan"),take("sha"));
	const players = [
		["gz_liubei","gz_weiyan","shu",hand],
		["gz_zhangliao","gz_xuzhu","wei",[]],
		["gz_huangzhong","gz_zhangfei","shu",condition === "zhuzhan" ? Array.from({length:scarce ? 1 : 3}, () => take("sha")) : []],
		["gz_dianwei","gz_caoren","wei",[]],
	].map(([main,vice,identity,hand]) => ({ main,vice,identity,hand,shown:1,hp:4 }));
	if (fire) players[0].hp = 1;
	if (borrow) players[1].equip = [take("guanshi")];
	return { id:scarce ? "scarce" : condition, scenario:{ adaptationWindow:condition, players, seed:701, hanjin:true, inpile:true,
		commanders:false, poolSettings:{ packs:{ guozhan_default:true }, hanjinAdaptation:true }, deck:rest() } };
}

// gz_bq_ 是独立武将编号，不能把去掉 gz_ 后的 bq_ 名称当作引擎武将引用。
const silent = new Set(["yuanwei", "hufen", "simazhong", "yangfenghanxian", "mengguan", "lixiu"]);

export function bingqingDieAudios(id) {
	const name = id.slice("gz_bq_".length);
	return silent.has(name) ? ["false"] : [name + ".mp3"];
}

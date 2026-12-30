import { get, lib } from "noname";
import { guozhanRosterCharacterVisible, guozhanCategoryPacks } from "./pool.js";
import { jinExhibits } from "./museumJin.js";

function museumSections(characters, membership) {
	const sections = new Map();
	const packs = new Set(guozhanCategoryPacks({ museum: true }, membership, Object.keys(characters)));
	for (const [id, info] of Object.entries(characters)) {
		const pack = membership[id] || "guozhan_other";
		if (!packs.has(pack) || info.isUnseen || id.startsWith("gz_shibing") || !guozhanRosterCharacterVisible(info, id)) continue;
		if (!sections.has(pack)) sections.set(pack, []);
		sections.get(pack).push({ id, info });
	}
	return sections;
}

// 展品没有游戏按钮的 link、禁将开关或技能事件。只读文本，避免在详情里注入可交互的游戏标签。
function showExhibit(parent, entry) {
	const dialog = document.createElement("dialog");
	dialog.className = "guozhan-exhibit";
	dialog.setAttribute("aria-label", entry.name);
	const back = document.createElement("button");
	back.type = "button";
	back.textContent = "返回展厅";
	back.onclick = () => dialog.close();
	const image = document.createElement("img");
	image.alt = entry.name;
	image.src = lib.assetURL + entry.image;
	const text = document.createElement("article");
	const name = document.createElement("h3");
	name.textContent = entry.name;
	text.append(name);
	const parser = new DOMParser();
	for (const [skill, description] of entry.skills) {
		const heading = document.createElement("h4");
		heading.textContent = skill;
		const paragraph = document.createElement("p");
		paragraph.textContent = parser.parseFromString(description.replace(/<br\s*\/?>/gi, "\n"), "text/html").body.textContent;
		text.append(heading, paragraph);
	}
	dialog.append(back, image, text);
	dialog.onclose = () => dialog.remove();
	parent.append(dialog);
	dialog.showModal();
	back.focus({ preventScroll: true });
}

export function renderGuozhanMuseum(host, characters, membership, translate, skills) {
	const notice = document.createElement("p");
	notice.className = "museum-notice";
	notice.setAttribute("role", "note");
	notice.textContent = "本包所有武将无法开启，因为没有对应的AI升级，仅仅是展示和读取武将技能之用，代表他们曾经来过";
	host.append(notice);

	function exhibit(label, entries) {
		const heading = document.createElement("h3");
		heading.textContent = label;
		const grid = document.createElement("section");
		grid.className = "museum-grid";
		grid.setAttribute("aria-label", label);
		for (const entry of entries) {
			const button = document.createElement("button");
			button.type = "button";
			button.setAttribute("aria-haspopup", "dialog");
			const img = document.createElement("img");
			img.alt = "";
			img.loading = "lazy";
			img.draggable = false;
			img.src = lib.assetURL + entry.image;
			const caption = document.createElement("span");
			caption.textContent = entry.name;
			button.append(img, caption);
			button.onclick = () => showExhibit(host, entry);
			grid.append(button);
		}
		host.append(heading, grid);
	}

	// 右侧展厅消费滑动手势，防止游戏的全局触屏处理器接管拖动。
	for (const event of ["touchstart", "touchmove", "touchend", "touchcancel", "wheel", "pointerdown", "pointermove", "pointerup"]) {
		host.addEventListener(event, e => e.stopPropagation(), { passive: true });
	}

	for (const [pack, list] of museumSections(characters, membership)) {
		const label = pack === "guozhan_other" ? "其他" : pack === "guozhan_sp" ? "SP" : translate(pack);
		exhibit(label, list.map(({ id, info }) => {
			const name = translate(id);
			const original = info.hasSkinInGuozhan && get.config("guozhanSkin", "guozhan") !== false ? id : id.slice(3);
			return {
				name: name === id ? translate(id.slice(3)) : name,
				image: info.img || `image/character/${original}.jpg`,
				skills: info.skills.map(key => {
					const inherited = skills[key]?.inherit;
					const description = translate(key + "_info");
					return [translate(key), description === key + "_info" && inherited ? translate(inherited + "_info") : description];
				}),
			};
		}));
	}
	for (const { label, entries } of jinExhibits) exhibit(label, entries);
}

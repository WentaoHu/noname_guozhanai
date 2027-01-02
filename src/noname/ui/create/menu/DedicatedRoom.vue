<template>
	<dialog ref="dialog" class="ds-room" aria-label="国战房间" :style="{ '--bamboo': background }" @touchstart.stop @touchmove.stop @touchend.stop @wheel.stop @click.stop @keydown.stop @cancel.prevent="back">
		<section class="frame">
			<RoomEditor v-if="editor" :editor="editor" :room="room" :act="act" />
			<template v-else-if="waiting">
				<header :inert="!!popup">
					<h1>国战房间</h1>
					<nav>
						<button v-for="(path, label) in icons" :key="label" :aria-label="label" @click="show(label)">
							<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="path" /></svg>{{ label }}
							<i v-if="label === '聊天' && unread" aria-label="有新消息"></i>
						</button>
					</nav>
				</header>
				<main class="stage" :inert="!!popup">
					<section>
						<strong class="status">{{ status }}</strong>
						<section class="summary">真人 {{ room.seatIds.length }} / {{ room.target }} · {{ deck }} · 候选 {{ config.choice_num }} 将</section>
					</section>
					<section class="seats">
						<component v-for="seat in seats" :key="seat.slot" :is="seat.transfer ? 'button' : 'section'" class="seat" :class="{ me: seat.me, filled: seat.name, empty: !seat.name }" :data-n="'0' + (seat.slot + 1)" :style="{ '--pic': seat.image }" @click="seat.transfer && transfer(seat)">
							<span v-if="seat.name" class="tag" :class="{ admin: seat.admin }">{{ seat.role }}</span>
							<span class="nickname">{{ seat.name || seat.role }}{{ seat.me ? " · 我" : "" }}</span>
						</component>
					</section>
					<small v-if="seats.some(s => s.transfer)">点击其他真人座位可移交管理</small>
				</main>
				<footer :inert="!!popup">
					<small>第 {{ room.generation }} 局 · 八人国战 · {{ room.confirmed ? "满员自动开局" : "等待确认" }}</small>
					<button :disabled="busy" @click="run(open)">
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6h4V4ZM13 14v6h4v-6Z" /></svg>{{ room.canManage ? "房间设置" : "查看设置" }}
					</button>
					<button v-if="room.canEdit && !room.confirmed" class="primary" :disabled="busy || room.editing || unapplied" @click="run(() => act('confirm'))">确认开局</button>
				</footer>
				<section v-if="popup" class="veil" :style="viewport" @click.self="back">
					<section class="sheet" role="dialog" :aria-label="popup">
						<header>
							<h2>{{ popup }}</h2>
							<button @click="back">返回</button>
						</header>
						<template v-if="popup === '聊天'">
							<section class="messages" ref="messages" role="log">
								<small v-if="!history.length">暂无消息</small>
								<p v-for="([sender, text], i) in history" :key="i">
									<b>{{ sender }}</b
									> {{ text }}
								</p>
							</section>
							<form @submit.prevent="sendChat"><input ref="input" v-model.trim="text" aria-label="聊天消息" placeholder="输入消息" maxlength="200" /><button class="primary" :disabled="!text">发送</button></form>
						</template>
						<template v-else-if="popup === '更多'">
							<p>大厅 {{ lobby }}</p>
							<button @click="show('退出联机')">退出联机</button>
						</template>
						<template v-else-if="popup === '分享'">
							<textarea readonly aria-label="邀请内容" @click="$event.target.select()" :value="invite"></textarea>
							<button @click="copy">{{ copyLabel }}</button>
						</template>
						<template v-else-if="popup === '退出联机'">
							<p>确定离开当前房间？</p>
							<button @click="game.exitOnlineRoom()">确认退出</button>
						</template>
						<template v-else>
							<p>将管理员权限移交给 {{ target.name }}（{{ target.id }}）？</p>
							<button class="primary" :disabled="busy" @click="handoff">确认移交</button>
						</template>
					</section>
				</section>
			</template>
		</section>
	</dialog>
</template>
<script setup>
import { computed, nextTick, onMounted, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { game, lib, _status, get } from "noname";
import RoomEditor from "./RoomEditor.vue";

const props = defineProps(["room", "editor", "open", "act"]);
const room = props.room,
	editor = props.editor;
const icons = {
	分享: "M12 16V3m-5 5 5-5 5 5M4 12v8h16v-8",
	聊天: "M3 4h18v13H10l-6 4v-4H3Z M8 10h.5m3.5 0h.5m3.5 0h.5",
	更多: "M5 12h.5m6 0h.5m6 0h.5",
};
const background = 'url("' + new URL(lib.assetURL + "image/background/zhulin_bg.jpg", document.baseURI).href + '")';
const dialog = ref(),
	popup = ref(""),
	target = ref(),
	busy = ref(false);
const waiting = computed(() => room.value.phase === "waiting");
const config = computed(() => room.value.effective ?? room.value.settings);
const deck = computed(() => lib.mode.guozhan.connect.connect_guozhan_mode.item[config.value.guozhan_mode]);
const unapplied = computed(() => room.value.appliedRevision !== room.value.revision);
const status = computed(() => {
	const r = room.value;
	if (r.saving || unapplied.value) return "等待设置生效";
	if (r.editing) return "管理员正在设置";
	if (!r.confirmed) return r.canManage ? "等待你确认开局" : "等待管理员确认";
	return r.seatIds.length < r.target ? "等待真人加入" : "即将开局";
});
const seats = computed(() => {
	const r = room.value;
	let vacant = r.target - r.seatIds.length;
	return Array.from({ length: 8 }, (_, slot) => {
		const player = game.connectPlayers?.[slot];
		const id = r.slots?.[slot];
		if (slot && !id) return { slot, role: vacant-- > 0 ? "待入座" : "AI 补位" };
		const me = id === r.seatId,
			admin = id === r.adminSeatId;
		return { slot, id, me, admin, transfer: !!id && !me && r.canManage, name: slot ? player?.nickname || id : "主机 AI", role: slot ? (admin ? "管理员" : "玩家") : "主机", image: player ? getComputedStyle(player.node.avatar).backgroundImage : "none" };
	});
});

async function run(action) {
	if (busy.value) return;
	busy.value = true;
	try {
		await action();
	} finally {
		busy.value = false;
	}
}
function transfer(seat) {
	target.value = seat;
	show("移交管理");
}
function handoff() {
	const targetSeatId = target.value.id;
	popup.value = "";
	run(() => props.act("transfer", { targetSeatId }));
}
function back() {
	if (popup.value) popup.value = "";
	else if (editor.value && !editor.value.draft.state().saving) void editor.value.close();
}
const lobby = new URL(game.ws.url).host;
const invite = computed(() => `无名杀-联机-国战\n${get.connectNickname()}邀请你加入${room.value.roomId}房间\n联机地址:${lobby}\n${location.origin}/`);
const copyLabel = ref("复制邀请");
async function copy() {
	try {
		await navigator.clipboard.writeText(invite.value);
		copyLabel.value = "已复制";
	} catch {
		dialog.value.querySelector("textarea").select();
		copyLabel.value = "请长按复制";
	}
}

const messages = ref(),
	input = ref(),
	text = ref(""),
	unread = ref(false),
	history = shallowRef([]);
function scrollChat() {
	nextTick(() => {
		if (messages.value) messages.value.scrollTop = messages.value.scrollHeight;
	});
}
function show(name) {
	popup.value = name;
	if (name === "聊天") {
		history.value = lib.chatHistory.slice();
		unread.value = false;
		nextTick(() => input.value?.focus());
		scrollChat();
	}
}
function sendChat() {
	if (!text.value) return;
	if (!get.is.banWords(text.value)) game.send("chat", game.onlineID, text.value);
	text.value = "";
	input.value.focus();
}
function receiveChat(entry) {
	if (popup.value !== "聊天") {
		unread.value = true;
		return;
	}
	history.value = [...history.value, entry];
	scrollChat();
}
function detachChat() {
	if (_status.addChatEntry === receiveChat) delete _status.addChatEntry;
}
function sync() {
	if (waiting.value) {
		receiveChat._origin = dialog.value;
		_status.addChatEntry = receiveChat;
		if (popup.value === "移交管理" && !seats.value.some(s => s.transfer && s.id === target.value.id)) popup.value = "";
	} else {
		popup.value = "";
		detachChat();
	}
	if (waiting.value || editor.value) {
		if (!dialog.value.open) dialog.value.showModal();
	} else dialog.value.close();
}
// A mobile keyboard can cover part of the layout viewport without resizing it.
const viewport = shallowRef({});
function resizeSheet() {
	const vv = window.visualViewport;
	if (vv) viewport.value = { top: vv.offsetTop + "px", height: vv.height + "px" };
}
onMounted(() => {
	sync();
	resizeSheet();
	window.visualViewport?.addEventListener("resize", resizeSheet);
	window.visualViewport?.addEventListener("scroll", resizeSheet);
});
onBeforeUnmount(() => {
	window.visualViewport?.removeEventListener("resize", resizeSheet);
	window.visualViewport?.removeEventListener("scroll", resizeSheet);
});
watch([room, editor], sync, { flush: "post" });
onBeforeUnmount(detachChat);
</script>
<style>
.ds-room {
	box-sizing: border-box;
	inset: 0;
	border: 0;
	max-width: none;
	max-height: none;
	width: 100%;
	height: 100vh;
	height: 100dvh;
	padding: 0;
	overflow: hidden;
	white-space: normal;
	color-scheme: dark;
	text-align: left;
	margin: 0;
	color: #f6edd8;
	background: #101918;
	font:
		16px system-ui,
		"Noto Sans CJK SC",
		sans-serif;
	--gold: #efcc8f;
	--line: #d6b57540;
	--serif: "Songti SC", "Noto Serif CJK SC", serif;
}
.ds-room::before {
	content: "";
	position: fixed;
	inset: 0;
	background:
		linear-gradient(#081514c9, #0c1a17a8 45%, #091311ed),
		var(--bamboo) center/cover;
	z-index: -1;
}
.ds-room * {
	box-sizing: border-box;
}
.ds-room button,
.ds-room select {
	font: inherit;
	color: inherit;
	background: #172422c9;
	border: 1px solid var(--line);
	border-radius: 8px;
	min-height: 44px;
	cursor: pointer;
	padding: 0 14px;
	touch-action: manipulation;
}
.ds-room button:hover {
	border-color: var(--gold);
	filter: brightness(1.14);
}
.ds-room button:active {
	transform: translateY(1px);
}
.ds-room button:disabled {
	opacity: 0.45;
	cursor: default;
}
.ds-room .frame {
	height: 100vh;
	height: 100dvh;
	padding: max(12px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left));
	display: grid;
	grid-template-rows: auto 1fr auto;
	max-width: 1000px;
	margin: auto;
	gap: 10px;
}
.ds-room header,
.ds-room footer,
.ds-room nav,
.ds-room .line {
	display: flex;
	align-items: center;
	gap: 10px;
}
.ds-room header,
.ds-room .line {
	justify-content: space-between;
}
.ds-room header {
	border-bottom: 1px solid var(--line);
	padding-bottom: 12px;
}
.ds-room h1,
.ds-room h2,
.ds-room h3 {
	margin: 0;
	font-family: var(--serif);
	letter-spacing: 0.05em;
}
.ds-room h1,
.ds-room h2 {
	font-size: 23px;
}
.ds-room h1:before {
	display: inline-block;
	content: "战";
	font-size: 19px;
	color: #ffefd1;
	background: #9f3c2c;
	box-shadow:
		inset 0 0 0 2px #a84430,
		inset 0 0 0 3px #e7b186;
	padding: 2px 6px;
	margin-right: 10px;
	transform: rotate(-4deg);
	border-radius: 3px;
}
.ds-room svg {
	width: 20px;
	height: 20px;
	vertical-align: middle;
	fill: none;
	stroke: currentColor;
	stroke-width: 1.7;
	stroke-linecap: round;
	stroke-linejoin: round;
}
.ds-room nav button {
	display: flex;
	align-items: center;
	gap: 6px;
	color: #e9d9b9;
}
.ds-room main {
	overflow: auto;
	min-height: 0;
	scrollbar-width: thin;
	scrollbar-color: #98815d transparent;
}
.ds-room .stage {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: safe center;
	gap: clamp(16px, 4vh, 36px);
	min-height: 100%;
	text-align: center;
	padding: 10px 0;
}
.ds-room .status {
	color: var(--gold);
	font: bold clamp(20px, 3vw, 28px) var(--serif);
	letter-spacing: 0.08em;
}
.ds-room .status:before,
.ds-room .status:after {
	content: "── ◇";
	font: 13px serif;
	vertical-align: middle;
	margin: 0 12px;
	color: #b79e6f;
}
.ds-room .status:after {
	content: "◇ ──";
}
.ds-room small {
	font: 14px/1.6 system-ui;
	color: #c2c9bd;
}
.ds-room .summary {
	margin-top: 8px;
	color: #ded9c7;
	font-size: 15px;
}
.ds-room .seats {
	display: grid;
	width: min(100%, 820px);
	grid-template-columns: repeat(4, 1fr);
	justify-items: center;
	gap: clamp(12px, 3vh, 28px) 8px;
}
.ds-room .seat {
	width: min(100%, clamp(84px, 17vh, 150px));
	aspect-ratio: 0.8;
	position: relative;
	background: #0b141377;
	border: 1px solid #d2be934d;
	box-shadow: inset 0 0 25px #07131345;
	border-radius: 8px;
	display: grid;
	place-content: center;
	color: #c8c9b9;
	overflow: hidden;
	padding: 0;
}
.ds-room .empty:before {
	content: attr(data-n);
	font: 24px var(--serif);
	color: #dfc791b0;
	margin-bottom: 4px;
}
.ds-room .empty {
	font-size: 13px;
}
.ds-room .filled {
	background: linear-gradient(transparent 36%, #091111ef 96%), var(--pic);
	background-size: cover;
	background-position: center 22%;
	border-color: #c5a769;
	box-shadow:
		0 6px 16px #0005,
		inset 0 0 0 3px #0a0c0b7a;
	align-content: end;
	color: white;
	padding-bottom: 9px;
	text-shadow: 0 1px 4px black;
	font-weight: 600;
}
.ds-room .me {
	outline: 2px solid var(--gold);
	outline-offset: 2px;
}
.ds-room .tag {
	position: absolute;
	top: 5px;
	left: 5px;
	font-size: 12px;
	padding: 3px 6px;
	background: #263835ed;
	color: #e4e6d8;
	border-radius: 4px;
}
.ds-room .admin {
	background: #96382b;
	color: #ffe6ad;
}
.ds-room footer {
	border-top: 1px solid var(--line);
	padding-top: 14px;
	justify-content: end;
}
.ds-room footer button {
	min-width: 148px;
	font-weight: bold;
	min-height: 50px;
	color: var(--gold);
	border-color: #c29c5d;
}
.ds-room footer small {
	margin-right: auto;
}
.ds-room .primary {
	background: linear-gradient(#f3d59d, #c89d5d);
	color: #30200f;
	border-color: #f3d698;
}
.ds-room footer svg {
	margin-right: 7px;
}
.ds-room .panel {
	background: #13201ff7;
	border: 1px solid var(--line);
	border-radius: 14px;
	align-self: center;
	width: min(100%, 760px);
	height: min(100%, 730px);
	margin: auto;
	grid-row: 1/-1;
	display: grid;
	grid-template-rows: auto auto 1fr auto;
	min-height: 0;
	padding: 20px 26px;
	box-shadow: 0 16px 80px #0006;
}
.ds-room .panel header {
	border: none;
	padding: 0;
}
.ds-room .tabs {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	border-bottom: 1px solid var(--line);
	margin: 10px 0 0;
}
.ds-room .tabs button {
	background: none;
	border: 0;
	border-radius: 0;
	font-weight: bold;
	color: #b0bdb4;
}
.ds-room .tabs .active {
	box-shadow: inset 0 -3px var(--gold);
	color: var(--gold);
}
.ds-room .panel main {
	padding: 0 4px 16px;
	overscroll-behavior: contain;
}
.ds-room h3 {
	font-size: 17px;
	color: var(--gold);
	margin: 20px 0 10px;
}
.ds-room .choices {
	display: grid;
	gap: 8px;
	grid-template-columns: repeat(6, 1fr);
}
.ds-room .local-special-choices {
	grid-template-columns: repeat(auto-fit, minmax(min(120px, 100%), 1fr));
}
.ds-room .choices button {
	padding: 0 2px;
	font-size: 15px;
}
.ds-room .choices button[aria-checked="true"],
.ds-room .deck[aria-pressed="true"] {
	color: #ffe2a9;
	border-color: #c4a267;
	background: #403a29;
}
.ds-room .choices button[aria-checked="true"]:before {
	content: "✓ ";
	content: "✓ " / "";
	font-size: 12px;
}
.ds-room .line {
	min-height: 58px;
	border-bottom: 1px solid #ffffff12;
}
.ds-room .line input[type="checkbox"] {
	appearance: none;
	width: 46px;
	height: 26px;
	border-radius: 20px;
	background: #485451;
	cursor: pointer;
}
.ds-room .line input[type="checkbox"]:before {
	display: block;
	content: "";
	margin: 3px;
	background: white;
	width: 20px;
	height: 20px;
	border-radius: 50%;
}
.ds-room .line input:checked {
	background: #b48e50;
}
.ds-room .line input:checked:before {
	margin-left: 23px;
}
.ds-room .decks {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 12px;
	margin: 24px 0;
}
.ds-room .deck {
	padding: 16px 8px;
	display: grid;
	justify-items: center;
	gap: 9px;
}
.ds-room .deck img {
	width: 84px;
	aspect-ratio: 1;
	object-fit: contain;
	background: #dbcaa8;
	border-radius: 50%;
	box-shadow: inset 0 0 15px #67472780;
}
.ds-room .deck b {
	font: bold 19px var(--serif);
}
.ds-room .deck span {
	border: 1px solid #bda477;
	color: var(--gold);
	width: 22px;
	height: 22px;
	border-radius: 50%;
	line-height: 20px;
}
.ds-room .deck[aria-pressed="true"] span:before {
	content: "✓";
}
@media (max-width: 700px) {
	.ds-room .panel {
		padding: 12px;
		height: 100%;
	}
	.ds-room .choices {
		grid-template-columns: repeat(3, 1fr);
	}
	.ds-room footer {
		flex-wrap: wrap;
		gap: 8px;
		padding-top: 9px;
	}
	.ds-room footer small {
		width: 100%;
		text-align: center;
	}
	.ds-room footer button {
		flex: 1;
		min-width: 0;
		padding: 0 4px;
	}
	.ds-room nav button {
		padding: 0 10px;
	}
	.ds-room nav {
		gap: 5px;
	}
	.ds-room .seats {
		gap: 20px 9px;
		padding: 0 4px;
	}
	.ds-room .seat {
		aspect-ratio: 0.71;
		font-size: 13px;
	}
	.ds-room .empty {
		font-size: 12px;
	}
	.ds-room .tag {
		font-size: 11px;
		top: 3px;
		left: 3px;
		padding: 2px 4px;
	}
	.ds-room h1,
	.ds-room h2 {
		font-size: 19px;
	}
	.ds-room .decks {
		grid-template-columns: 1fr;
	}
	.ds-room .deck {
		grid-template-columns: auto 1fr auto;
		text-align: left;
		justify-items: start;
		padding: 12px;
		gap: 4px 12px;
	}
	.ds-room .deck img {
		width: 50px;
		grid-row: 1/3;
	}
	.ds-room .deck span {
		grid-area: 1/3/3/4;
		align-self: center;
	}
	.ds-room .deck b {
		font-size: 17px;
	}
	.ds-room .deck small {
		font-size: 13px;
	}
	.ds-room .panel {
		border: 0;
		background: transparent;
		padding: 0;
		box-shadow: none;
	}
	.ds-room .frame:has(.panel) {
		background: #13201ffa;
	}
	.ds-room .summary {
		font-size: 14px;
	}
}
@media (max-width: 500px) {
	.ds-room nav button {
		font-size: 0;
		gap: 0;
		min-width: 44px;
		justify-content: center;
	}
	.ds-room .panel main {
		padding-inline: 1px;
	}
	.ds-room .stage {
		gap: 34px;
	}
	.ds-room .status:before,
	.ds-room .status:after {
		margin: 0 6px;
	}
	.ds-room .choices button {
		font-size: 14px;
	}
	.ds-room h3 {
		margin: 14px 0 8px;
	}
}
@media (max-height: 540px) {
	.ds-room .frame {
		padding-block: max(4px, env(safe-area-inset-top)) max(4px, env(safe-area-inset-bottom));
		gap: 4px;
	}
	.ds-room header,
	.ds-room footer {
		padding: 0;
		border: none;
	}
	.ds-room footer button {
		min-height: 44px;
		min-width: 112px;
	}
	.ds-room footer small {
		width: auto;
		text-align: left;
	}
	.ds-room .stage {
		gap: 8px;
		padding: 2px 0;
	}
	.ds-room .seat {
		width: min(100%, max(66px, calc((100dvh - 168px) * 0.42)));
		aspect-ratio: 0.9;
		font-size: 12px;
		padding-bottom: 4px;
	}
	.ds-room .seats {
		gap: 8px;
		width: min(100%, 600px);
	}
	.ds-room .tag {
		font-size: 10px;
		padding: 1px 3px;
	}
	.ds-room .status,
	.ds-room .summary {
		font: 15px system-ui;
		display: inline;
		margin: 0 6px;
	}
	.ds-room .status:before,
	.ds-room .status:after,
	.ds-room .stage > small {
		display: none;
	}
	.ds-room .panel {
		padding: 0;
		border: none;
		background: transparent;
		box-shadow: none;
	}
	.ds-room .frame:has(.panel) {
		background: #13201ffa;
	}
	.ds-room .tabs {
		margin: 0;
	}
	.ds-room .deck img {
		width: 44px;
	}
	.ds-room .deck {
		padding: 6px;
		gap: 3px;
	}
	.ds-room .decks {
		margin: 10px 0;
	}
	.ds-room .panel footer {
		border-top: 1px solid var(--line);
		padding-top: 3px;
	}
}
@media (max-width: 580px) and (max-height: 540px) {
	.ds-room footer small:empty {
		display: none;
	}
	.ds-room .summary {
		font-size: 13px;
	}
}
.ds-room .nickname {
	max-width: 100%;
	text-overflow: ellipsis;
	white-space: nowrap;
	overflow: hidden;
}
.ds-room .filled {
	grid-template-columns: minmax(0, 1fr);
	text-align: center;
	cursor: default;
}
.ds-room button.filled {
	cursor: pointer;
}
.ds-room .veil {
	position: absolute;
	inset: 0;
	background: #050d0dc9;
	display: grid;
	place-items: center;
	padding: 10px;
}
.ds-room .sheet {
	background: #1b2927;
	border: 1px solid #a48d65;
	border-radius: 12px;
	width: min(100%, 420px);
	max-height: 100%;
	overflow: auto;
	padding: 16px;
	display: flex;
	flex-direction: column;
	gap: 12px;
	overflow-wrap: anywhere;
}
.ds-room .sheet header,
.ds-room form {
	flex: none;
}
.ds-room .sheet textarea,
.ds-room .sheet input {
	padding: 10px;
	user-select: text;
	-webkit-user-select: text;
	min-width: 0;
	background: #091714;
	border: 1px solid var(--line);
	border-radius: 6px;
	font: inherit;
	color: inherit;
}
.ds-room textarea {
	height: 145px;
}
.ds-room form {
	display: flex;
	gap: 8px;
}
.ds-room form input {
	flex: 1;
}
.ds-room .messages {
	overflow: auto;
	height: min(40dvh, 370px);
	touch-action: pan-y;
}
.ds-room .messages b {
	color: var(--gold);
}
.ds-room i {
	background: #eb755b;
	border-radius: 50%;
	width: 8px;
	height: 8px;
}
.ds-room summary {
	padding: 14px 0;
	cursor: pointer;
}
.ds-room .panel footer small:empty {
	display: none;
}
.ds-room .panel main {
	touch-action: pan-y;
}
.ds-room .panel p {
	font-size: 14px;
	color: var(--gold);
}
</style>

<template>
	<dialog ref="panel" class="academy" aria-label="国战学堂" @touchstart.stop @touchend.stop @touchmove.stop @click.stop @keydown.stop @wheel.stop>
		<header>
			<button @click="panel?.close()">‹ 返回首页</button><strong>国战学堂</strong><span>已学 {{ saved.done.length }} / 10</span>
		</header>
		<main>
			<nav>
				<template v-for="(item, i) in chapters" :key="item.title">
					<small v-if="i === 0 || i === 4 || i === 8">{{ i === 0 ? "入门篇" : i === 4 ? "实战篇" : "出师篇" }}</small>
					<button :aria-pressed="current === i + 1" @click="current = i + 1">{{ String(i + 1).padStart(2, "0") }}　{{ item.title }} {{ saved.done.includes(i + 1) ? "✓" : "" }}</button>
				</template>
				<button :aria-pressed="!current" @click="current = 0">新手手册 · 联机</button>
			</nav>
			<section v-if="lesson" :key="current">
				<small>第 {{ current }} 章　·　{{ lessonSeats(current, resume).length }} 人局　·　约 {{ lesson.time }} 分钟</small>
				<h2>{{ lesson.title }}</h2>
				<div class="preview" aria-label="预设阵容">
					<img v-for="[main] in lessonSeats(current, resume)" :key="main" :src="lib.assetURL + 'image/guozhan/character/' + main + '.jpg'" alt="" />
				</div>
				<ol>
					<li v-for="s in lesson.steps" :key="s">{{ s }}</li>
				</ol>
				<footer>
					<button v-if="resume" @click="start(0)">从头练习</button>
					<button class="primary" @click="start(resume)">{{ resume ? "继续第 " + (resume + 1) + " 节" : saved.done.includes(current) ? "再练一次" : "开始学习" }} ›</button>
				</footer>
			</section>
			<section v-else>
				<h2>新手手册</h2>
				<article v-for="[title, body] in handbook" :key="title">
					<b>{{ title }}</b>
					<p>{{ body }}</p>
				</article>
			</section>
		</main>
	</dialog>
</template>
<script setup lang="ts">
import { computed, ref, nextTick } from "vue";
import { lib } from "noname";
import { chapters, handbook, progress, lessonSeats } from "./academy.js";
const emit = defineEmits<{ start: [chapter: number, step: number] }>();
const panel = ref<HTMLDialogElement>();
const saved = progress();
const current = ref(saved.chapter);
const lesson = computed(() => chapters[current.value - 1]);
const resume = computed(() => (current.value === saved.chapter ? saved.step : 0));
function start(step: number) {
	panel.value?.close();
	emit("start", current.value, step);
}
function open(chapter = saved.chapter) {
	current.value = chapter;
	panel.value?.showModal();
	nextTick(() => panel.value?.querySelector("nav [aria-pressed=true]")?.scrollIntoView({ block: "nearest" }));
}
defineExpose({ open });
</script>
<style scoped>
.academy {
	width: min(840px, 94vw);
	height: min(590px, 92dvh);
	padding: 0;
	margin: auto;
	background: #152529;
	color: #f6efdb;
	border: 1px solid #b39a65;
	border-radius: 14px;
	font: 18px/1.55 system-ui;
	text-align: left;
}
.academy::backdrop {
	background: #050f12c9;
}
header,
footer {
	display: flex;
	align-items: center;
	gap: 10px;
	justify-content: space-between;
	padding: 8px 14px;
}
header {
	border-bottom: 1px solid #ba985755;
}
strong,
h2 {
	color: #f7d598;
	font: bold 1.45em serif;
	letter-spacing: 0.1em;
	margin: 0.4em 0;
}
main {
	display: grid;
	grid-template-columns: minmax(185px, 34%) 1fr;
	height: calc(100% - 64px);
}
nav,
section {
	overflow: auto;
	touch-action: pan-y;
	padding: 12px;
}
small,
header span,
b {
	color: #dbc397;
}
small {
	display: block;
	padding: 6px 10px;
}
button {
	background: #ffffff09;
	border: 1px solid #ffffff26;
	border-radius: 6px;
	color: inherit;
	min-height: 44px;
	font: inherit;
	padding: 4px 10px;
	cursor: pointer;
}
nav button {
	display: block;
	text-align: left;
	width: 100%;
	margin-bottom: 4px;
	border-color: transparent;
}
button:hover,
button[aria-pressed="true"] {
	background: #345651;
	border-color: #b99c61;
}
section {
	padding: clamp(12px, 3vw, 38px);
	background: linear-gradient(135deg, #263b3d, #17282d);
}
section small {
	padding: 0;
}
li {
	padding: 4px;
}
.preview {
	display: flex;
	gap: 5px;
}
.preview img {
	min-width: 0;
	width: 60px;
	height: 74px;
	object-fit: cover;
	object-position: 50% 12%;
	border: 1px solid #8e7953;
	border-radius: 5px;
}
.preview img:first-child {
	outline: 2px solid #f5d595;
}
@media (max-height: 480px) {
	.preview img {
		height: 48px;
		width: 40px;
	}
	section {
		padding: 10px;
	}
}
footer {
	position: sticky;
	bottom: 0;
	background: #192c30;
	justify-content: flex-end;
	padding: 6px;
}
.primary {
	background: #eac98c;
	color: #32230f;
	font-weight: bold;
}
@media (max-width: 560px) {
	.academy {
		font-size: 16px;
	}
	main {
		grid-template-columns: 1fr;
		grid-template-rows: 32% 68%;
	}
	header {
		padding: 8px 4px;
	}
	strong {
		font-size: 18px;
	}
	nav {
		padding: 4px;
	}
}
</style>

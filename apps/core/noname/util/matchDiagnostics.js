/* global __NONAME_BUILD_VERSION__ */
import { game, lib, _status } from "noname";

const exportPrefix = "/__noname/match-diagnostics/";
const build = typeof __NONAME_BUILD_VERSION__ === "undefined" ? null : __NONAME_BUILD_VERSION__?.commit ?? null;
let enabledRoom, serial = 0, lastCheckpoint = 0, pending;

export function canExportMatchDiagnostics() {
	return !!enabledRoom && enabledRoom === game.roomId && game.online && !game.observe;
}

function handView(player) {
	if (!player?.node?.handcards1 || !player.node.handcards2) return [null, null];
	const text = player.node.count?.textContent.trim();
	const badge = /^\d+$/.test(text) ? Number(text) : null;
	return [player.countCards("h"), badge];
}

export function requestMatchDiagnostics() {
	if (!canExportMatchDiagnostics() || game.ws?.readyState !== WebSocket.OPEN || pending) {
		return Promise.reject(new Error("当前无法导出"));
	}
	const id = ++serial;
	const counts = [...game.players, ...game.dead].map(player => [String(player.playerid), ...handView(player)]);
	const marker = { time: new Date().toISOString(), lastCheckpoint, event: _status.event?.name };
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => {
			pending = undefined;
			reject(new Error("主机响应超时"));
		}, 10000);
		pending = { id, timer, resolve, reject };
		try {
			game.send("dsMatchMark", id, counts, marker);
		} catch (error) {
			clearTimeout(timer);
			pending = undefined;
			reject(error);
		}
	});
}

export function reportMatchDiagnosticsError(error, event) {
	if (!canExportMatchDiagnostics() || game.ws?.readyState !== WebSocket.OPEN) return;
	try {
		game.send("dsMatchError", error.message.slice(0, 500), error.stack?.slice(0, 8000), event?.name);
	} catch {
		// The local error report must still open if the socket closes.
	}
}

export const matchDiagnosticsMessages = {
	dsMatchReady(roomId) {
		if (game.online && game.roomId === roomId) {
			enabledRoom = roomId;
			lastCheckpoint = 0;
		}
	},
	dsMatchProbe(roomId, id, ids) {
		if (roomId !== enabledRoom || !canExportMatchDiagnostics()) return;
		lastCheckpoint = id;
		const counts = ids.map(playerId => handView(lib.playerOL[playerId]));
		if (game.ws?.readyState === WebSocket.OPEN) game.send("dsMatchObservation", id, counts, build, _status.event?.name);
	},
	dsMatchDownload(roomId, id, path) {
		if (roomId !== enabledRoom || !canExportMatchDiagnostics() || pending?.id !== id) return;
		const { timer, resolve, reject } = pending;
		clearTimeout(timer);
		pending = undefined;
		const token = typeof path === "string" && path.startsWith(exportPrefix) ? path.slice(exportPrefix.length) : "";
		if (/^[0-9a-f-]{36}$/.test(token)) resolve(path);
		else reject(new Error("主机未能生成日志"));
	},
};

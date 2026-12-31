import { addresses } from "./trace.mjs";

export const endpoints = addresses(41001, 41002);
export const ready = { type: "ready", ...endpoints };
export const stopped = { type: "stopped" };

export function round(generation, target = 2, roomId = "same-key") {
	const room = { generation, roomId };
	return [
		...Array.from({ length: target + 1 }, (_, joined) => ({ ...room, type: "waiting", target, joined })),
		{ ...room, type: "started", humans: target, ai: 8 - target },
		{ ...room, type: "ended", reason: "normal" },
	];
}

export function seats(count = 2) {
	const seats = Array.from({ length: 8 }, (_, i) => String(i + 1));
	return seats.slice(0, count).map(id => ({
		id, roomId: "same-key", seats, connected: true, online: true, selected: true, acted: true, hand: true, leaked: false,
	}));
}

export function pair() {
	return [41001, 41003].map((web, i) => {
		const roomId = "room-" + i;
		const pid = 20 + i * 3;
		const lobby = web + 1;
		return {
			web, lobby, roomId, pid, tree: [pid, pid + 1], owners: [[pid], [pid + 1]], actions: 1,
			lobbyView: { ...addresses(web, lobby), rooms: [roomId] },
			connections: ["a", "b"].map(seat => ({ ...addresses(web, lobby), roomId, socket: seat + i, seat })),
		};
	});
}

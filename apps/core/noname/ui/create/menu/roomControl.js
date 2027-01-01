import { game, ui } from "noname";

// A connection receives its first projection only from a dedicated owner.
let session;
export function receiveRoomSettings(packet) {
	if (packet.projection && packet.snapshot?.roomId === game.roomId) {
		session?.dispose();
		session = connect(game.ws, packet.projection);
	}
	session?.receive(packet);
}

function connect(socket, projection) {
	let snapshot, menu, opening, disposed;
	const pending = new Map();
	// LAN phones can run on plain HTTP without crypto.randomUUID.
	function createRequestId() {
		return crypto.getRandomValues(new Uint32Array(4)).join("-");
	}

	function send(action, fields = {}) {
		if (disposed || game.ws !== socket || socket.readyState !== WebSocket.OPEN) return Promise.reject();
		const { instanceId, roomKey, roomId, generation, revision, editId } = snapshot;
		const command = {
			instanceId, roomKey, roomId, generation, baseRevision: revision, editId,
			requestId: createRequestId(), ...fields, action,
		};
		return new Promise((resolve, reject) => {
			const timer = setTimeout(() => {
				pending.delete(command.requestId);
				reject();
			}, 60000);
			pending.set(command.requestId, { resolve, reject, timer });
			game.send("dsSettings", JSON.stringify(command));
		});
	}

	async function act(action, fields) {
		try {
			const result = await send(action, fields);
			if (!result.ok && !disposed) {
				const { code } = result.error;
				alert(code === "REVISION_CONFLICT" ? "设置版本已变更，请重新打开" : "操作未受理，请重新查看房间设置");
			}
			return result.ok;
		} catch {
			if (!disposed) alert("未收到受理回执，请重新查看房间状态");
			return false;
		}
	}

	function management(actions, button) {
		if (!snapshot.canManage) return;
		if (snapshot.canEdit && !snapshot.confirmed) {
			button("确认开局", actions, async () => {
				if (await act("commit", { changes: {} })) await menu?.close();
			}).dataset.confirm = "";
		}
		if (["playing", "over"].includes(snapshot.phase) && !snapshot.holdGeneration) {
			button("下局先设置", actions, async () => {
				if (await act("holdNext", { targetGeneration: snapshot.generation + 1 })) await menu?.close();
			});
		}
		if (snapshot.phase === "waiting") {
			button("移交管理", actions, () => {
				if (snapshot.seatIds.length < 2) {
					alert("请等待另一位真人入座");
					return;
				}
				const list = document.createElement("dialog");
				for (const targetSeatId of snapshot.seatIds) {
					if (targetSeatId === snapshot.seatId) continue;
					button("移交给 " + targetSeatId, list, async () => {
						list.close();
						if (await act("transfer", { targetSeatId })) await menu?.close();
					});
				}
				button("返回", list, () => list.close());
				list.addEventListener("close", () => list.remove());
				actions.appendChild(list);
				list.showModal();
			});
		}
	}

	async function open() {
		if (opening || menu || disposed) return;
		opening = true;
		try {
			if (snapshot.canEdit && !snapshot.editId && !await act("beginEdit")) return;
			if (disposed || snapshot.rejoinRequired || snapshot.phase === "starting") return;
			menu = ui.create.dedicatedSettingsMenu({
				projection, snapshot, context: snapshot, createRequestId, management,
				async submit(request) {
					const result = await send("commit", request);
					if (result.ok) result.value.application = result.value.status;
					else if (result.snapshot) result.value = { snapshot: result.snapshot };
					return result;
				},
				async release(request) {
					if (disposed || request.editId !== snapshot.editId) return;
					const entry = ui.roomInfo;
					entry.dataset.busy = "true";
					try {
						return await act("cancel", request);
					} finally {
						delete entry.dataset.busy;
					}
				},
				onClose() { menu = undefined; },
			});
		} finally {
			opening = false;
		}
	}

	function dispose() {
		disposed = true;
		for (const request of pending.values()) {
			clearTimeout(request.timer);
			request.reject();
		}
		pending.clear();
		void menu?.close();
	}
	socket.addEventListener("close", dispose, { once: true });

	function receive(packet) {
		if (disposed || socket !== game.ws) return;
		if (snapshot && packet.snapshot && packet.snapshot.roomId !== snapshot.roomId) return;
		const request = pending.get(packet.requestId);
		if (request) {
			pending.delete(packet.requestId);
			clearTimeout(request.timer);
			request.resolve(packet.result);
		}
		const next = packet.snapshot;
		if (!next || next.roomId !== game.roomId || next.epoch < snapshot?.epoch) return;
		const previous = snapshot;
		snapshot = next;
		if (next.rejoinRequired) {
			void menu?.close();
			alert("设置已保存，等待房正在重建。请返回大厅重新加入新房间。");
			game.send("dsSettingsSeen", packet.nonce);
			return;
		}
		if (!previous || !ui.roomInfo?.isConnected) {
			ui.roomInfo?.remove();
			ui.create.roomInfo(() => {
				if (!ui.roomInfo.dataset.busy) void open();
			});
		}
		const waiting = next.phase === "waiting";
		let label = "房间设置";
		if (next.holdGeneration === next.generation + 1) label = "下局已暂停";
		else if (waiting && !next.confirmed) label += "（待确认）";
		else if (waiting && next.canManage) label += "（管理员）";
		ui.roomInfo.textContent = label;
		if (!menu) return;
		if (request && packet.result.ok && packet.result.value.status === "applied") {
			if (previous.phase !== next.phase) void menu.close();
			return;
		}
		if (previous.canManage !== next.canManage || previous.phase !== next.phase || previous.editId !== next.editId) {
			void menu.close();
		} else {
			menu.update(next, next);
		}
	}
	return { receive, dispose };
}

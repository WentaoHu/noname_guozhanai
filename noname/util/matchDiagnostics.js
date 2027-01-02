import "../../noname.js";
import { game } from "../game/index.js";
import { _status } from "../status/index.js";
import { lib } from "../library/index.js";
var define_NONAME_BUILD_VERSION_default = { commit: "0c7299bd9c4f3b553d977ce0272987b3bfe61ad6", summary: "Merge pull request #366 from WentaoHu/codex/fix-ios-match-export" };
const exportPrefix = "/__noname/match-diagnostics/";
const build = typeof define_NONAME_BUILD_VERSION_default === "undefined" ? null : define_NONAME_BUILD_VERSION_default?.commit ?? null;
let enabledRoom, serial = 0, lastCheckpoint = 0, pending;
function canExportMatchDiagnostics() {
  return !!enabledRoom && enabledRoom === game.roomId && game.online && !game.observe;
}
function handView(player) {
  if (!player?.node?.handcards1 || !player.node.handcards2) return [null, null];
  const text = player.node.count?.textContent.trim();
  const badge = /^\d+$/.test(text) ? Number(text) : null;
  return [player.countCards("h"), badge];
}
function requestMatchDiagnostics() {
  if (!canExportMatchDiagnostics() || game.ws?.readyState !== WebSocket.OPEN || pending) {
    return Promise.reject(new Error("当前无法导出"));
  }
  const id = ++serial;
  const counts = [...game.players, ...game.dead].map((player) => [String(player.playerid), ...handView(player)]);
  const marker = { time: (/* @__PURE__ */ new Date()).toISOString(), lastCheckpoint, event: _status.event?.name };
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending = void 0;
      reject(new Error("主机响应超时"));
    }, 1e4);
    pending = { id, timer, resolve, reject };
    try {
      game.send("dsMatchMark", id, counts, marker);
    } catch (error) {
      clearTimeout(timer);
      pending = void 0;
      reject(error);
    }
  });
}
function reportMatchDiagnosticsError(error, event) {
  if (!canExportMatchDiagnostics() || game.ws?.readyState !== WebSocket.OPEN) return;
  try {
    game.send("dsMatchError", error.message.slice(0, 500), error.stack?.slice(0, 8e3), event?.name);
  } catch {
  }
}
const matchDiagnosticsMessages = {
  dsMatchReady(roomId) {
    if (game.online && game.roomId === roomId) {
      enabledRoom = roomId;
      lastCheckpoint = 0;
    }
  },
  dsMatchProbe(roomId, id, ids) {
    if (roomId !== enabledRoom || !canExportMatchDiagnostics()) return;
    lastCheckpoint = id;
    const counts = ids.map((playerId) => handView(lib.playerOL[playerId]));
    if (game.ws?.readyState === WebSocket.OPEN) game.send("dsMatchObservation", id, counts, build, _status.event?.name);
  },
  dsMatchDownload(roomId, id, path) {
    if (roomId !== enabledRoom || !canExportMatchDiagnostics() || pending?.id !== id) return;
    const { timer, resolve, reject } = pending;
    clearTimeout(timer);
    pending = void 0;
    const token = typeof path === "string" && path.startsWith(exportPrefix) ? path.slice(exportPrefix.length) : "";
    if (/^[0-9a-f-]{36}$/.test(token)) resolve(path);
    else reject(new Error("主机未能生成日志"));
  }
};
export {
  canExportMatchDiagnostics,
  matchDiagnosticsMessages,
  reportMatchDiagnosticsError,
  requestMatchDiagnostics
};

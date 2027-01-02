import StackFrame from "../../_virtual/stackframe.js";
import ErrorStackParser from "../../_virtual/error-stack-parser.js";
import StackTraceGPS from "../../_virtual/stacktrace-gps.js";
import "./sandbox.js";
import { getRecentGameLog } from "./gameLog.js";
import { reportMatchDiagnosticsError } from "./matchDiagnostics.js";
import { ErrorManager } from "./sandbox/error.js";
var define_NONAME_BUILD_VERSION_default = { commit: "0c7299bd9c4f3b553d977ce0272987b3bfe61ad6", summary: "Merge pull request #366 from WentaoHu/codex/fix-ios-match-export" };
const selectionErrors = /* @__PURE__ */ new WeakMap();
let latestGameError;
function getLatestGameError() {
  return latestGameError?.report;
}
function recordSelectionError(error, field, filter) {
  if (!error || typeof error !== "object" || selectionErrors.has(error)) return;
  let code = "";
  if (typeof filter === "function") {
    const source = ErrorManager.getCodeSnippet(filter)?.code ?? Function.prototype.toString.call(filter);
    code = source.length > 800 ? source.slice(0, 800) + "…" : source;
  }
  selectionErrors.set(error, { field, code });
}
function getStatusInfo({ lib, get, _status }, evt) {
  if (!evt) return "";
  let str = "";
  str += `
event.name: ${evt.name}
event.step: ${evt.step}`;
  for (let depth = 1; depth <= 4; depth++) {
    const parent = evt.getParent(depth, true);
    if (!parent) break;
    const path = "event" + ".parent".repeat(depth);
    str += `
${path}.name: ${parent.name}
${path}.step: ${parent.step}`;
    if (parent.skill) str += `
${path}.skill: ${parent.skill}`;
  }
  if (evt.player || evt.target || evt.source || evt.skill || evt.card) {
    str += "\n-------------";
  }
  if (evt.player) {
    if (lib.translate[evt.player.name]) {
      str += `
player: ${lib.translate[evt.player.name]}[${evt.player.name}]`;
    } else {
      str += "\nplayer: " + evt.player.name;
    }
    const distance = get.distance(_status.roundStart, evt.player, "absolute");
    if (distance != Infinity) {
      str += `
座位号: ${distance + 1}`;
    }
  }
  if (evt.target) {
    if (lib.translate[evt.target.name]) {
      str += `
target: ${lib.translate[evt.target.name]}[${evt.target.name}]`;
    } else {
      str += "\ntarget: " + evt.target.name;
    }
  }
  if (evt.source) {
    if (lib.translate[evt.source.name]) {
      str += `
source: ${lib.translate[evt.source.name]}[${evt.source.name}]`;
    } else {
      str += "\nsource: " + evt.source.name;
    }
  }
  if (evt.skill) {
    if (lib.translate[evt.skill]) {
      str += `
skill: ${lib.translate[evt.skill]}[${evt.skill}]`;
    } else {
      str += "\nskill: " + evt.skill;
    }
  }
  if (evt.card) {
    if (lib.translate[evt.card.name]) {
      str += `
card: ${lib.translate[evt.card.name]}[${evt.card.name}]`;
    } else {
      str += "\ncard: " + evt.card.name;
    }
  }
  return str;
}
function normalizeError(reason) {
  if (reason instanceof Error) return reason;
  if (typeof reason === "string") {
    return new Error(reason);
  }
  try {
    return new Error(JSON.stringify(reason));
  } catch {
    return new Error(String(reason));
  }
}
function captureGameError(reason, context, event = context._status.event) {
  const { game, lib, ui, _status } = context;
  const error = normalizeError(reason);
  reportMatchDiagnosticsError(error, event);
  const selection = reason && typeof reason === "object" ? selectionErrors.get(reason) : void 0;
  const log = getRecentGameLog(ui.sidebar);
  const location2 = game.online ? "联机客机" : _status.connectMode ? "联机本机" : "单机";
  const details = [
    `异常时间: ${(/* @__PURE__ */ new Date()).toISOString()}`,
    `对局: ${location2} / ${lib.configOL?.mode || lib.config.mode || "未知"}`,
    `轮次: ${game.roundNumber ?? "未知"} / 托管: ${_status.auto ? "是" : "否"}`,
    `浏览器: ${navigator.userAgent}`
  ];
  if (typeof define_NONAME_BUILD_VERSION_default !== "undefined" && define_NONAME_BUILD_VERSION_default) {
    details.push(`构建提交: ${define_NONAME_BUILD_VERSION_default.commit}`);
  }
  if (selection) {
    details.push(`选择回调: ${selection.field}`);
    if (selection.code) details.push(selection.code);
  }
  details.push("", "原始调用栈", error.stack || error.toString());
  if (log.length) details.push("", `异常前最近 ${log.length} 条出牌记录`, ...log);
  let status = "";
  try {
    status = getStatusInfo(context, event);
  } catch {
    if (event) status = `
event.name: ${event.name}
event.step: ${event.step}`;
  }
  const saved = { report: [`游戏版本: ${lib.version || "未知"}`, `错误信息: ${error.message}`, status, ...details].join("\n") };
  latestGameError = saved;
  return { status, details: details.join("\n"), saved, stepContent: event?.content?.originals?.[event.step] };
}
async function fromError(error, opts) {
  try {
    const gps = new StackTraceGPS(opts);
    const stackframes = ErrorStackParser.parse(error);
    return Promise.all(
      stackframes.map(async (sf) => {
        try {
          if (sf.fileName?.startsWith("async ")) sf.setFileName(sf.fileName.slice("async ".length));
          const source = await gps.pinpoint(sf);
          return { origin: sf, source };
        } catch {
          return { origin: sf };
        }
      })
    );
  } catch (e) {
    return [{ origin: new StackFrame({}) }];
  }
}
function setOnError(context) {
  const { lib, game } = context;
  window.onunhandledrejection = async (event) => {
    const error = normalizeError(event.reason);
    window.onerror?.(error.message, void 0, void 0, void 0, error);
  };
  async function formatReport(err, { status, stepContent }) {
    const stackframes = await fromError(err);
    const frame = stackframes[0].source || stackframes[0].origin;
    const msg = err.message;
    const src = frame.fileName;
    const log = [];
    log.push(`错误文件: ${typeof src == "string" ? decodeURI(src).replace(lib.assetURL, "") : "未知文件"}`);
    log.push(`错误信息: ${msg}`);
    const tip = lib.getErrorTip(msg);
    if (tip) {
      log.push(`错误提示: ${tip}`);
    }
    log.push(`行号: ${frame.lineNumber}`);
    log.push(`列号: ${frame.columnNumber}`);
    const version = typeof lib.version != "undefined" ? lib.version : "";
    const match = version.match(/[^\d.]/) != null;
    log.push(`${match ? "游戏" : "无名杀"}版本: ${version || "未知版本"}`);
    if (match) {
      log.push("⚠️您使用的游戏代码不是源于libnoname/noname无名杀官方仓库，请自行寻找您所使用的游戏版本开发者反馈！");
    }
    log.push(status);
    log.push("-------------");
    const errorReporter = ErrorManager.getErrorReporter(err);
    if (!errorReporter) {
      if (typeof frame.lineNumber == "number" && (typeof game.readFile == "function" || location.origin != "file://")) {
        const createShowCode = (code, line) => {
          const lines = code.split("\n");
          const showCode = [];
          for (let i = Math.max(0, line - 5); i < line + 6 && i < lines.length; i++) {
            showCode.push(`${i + 1}| ${line == i + 1 ? "⚠️" : ""}${lines[i]}`);
          }
          showCode.push("-------------");
          return showCode;
        };
        if (frame.functionName === "packStep") {
          if (typeof stepContent == "function") {
            const regex = /<anonymous>:(\d+):\d+/;
            const match2 = err.stack?.split("\n")[1]?.match(regex);
            if (match2) {
              log.push(...createShowCode(stepContent.toString(), parseInt(match2[1])));
            }
          }
        } else if (typeof src == "string" && src.startsWith(location.protocol) && src.endsWith(".js")) {
          try {
            let relativeUrl = function(from, to) {
              try {
                const fromUrl = new URL(from);
                const toUrl = new URL(to);
                if (fromUrl.origin !== toUrl.origin) {
                  return to;
                }
                const fromParts = fromUrl.pathname.split("/").filter(Boolean);
                const toParts = toUrl.pathname.split("/").filter(Boolean);
                let i = 0;
                while (i < fromParts.length && i < toParts.length && fromParts[i] === toParts[i]) {
                  i++;
                }
                const backSteps = fromParts.length - i;
                const relativeParts = [...Array(backSteps).fill(".."), ...toParts.slice(i)];
                return relativeParts.join("/") || toParts[toParts.length - 1];
              } catch {
                return to;
              }
            };
            const source = stackframes[0].source;
            if (!source?.fileName) throw new Error();
            let rawSourceMap = await lib.init.promises.req(src + ".map");
            if (!rawSourceMap) throw new Error();
            const sourceMap = JSON.parse(rawSourceMap);
            const file = relativeUrl(src, source.fileName);
            const content = sourceMap.sourcesContent[sourceMap.sources.indexOf(file)];
            log.push(...createShowCode(content, frame.lineNumber || 0));
          } catch {
            try {
              const code = await lib.init.promises.req(src);
              if (code) log.push(...createShowCode(code, frame.lineNumber || 0));
            } catch {
            }
          }
        }
      }
      if (err && err.stack) {
        log.push(`${err.name}: ${err.message}`);
        log.push(
          ...stackframes.map((frame2) => {
            const f = frame2.source || frame2.origin;
            return `    at ${f.functionName || "(anonymous)"} (${decodeURI(f.fileName || "").replace(new RegExp(lib.assetURL, "g"), "")}:${f.lineNumber}:${f.columnNumber})`;
          })
        );
      }
    }
    const message = log.join("\n");
    return errorReporter ? errorReporter.report(message + "\n代码出现错误") : message;
  }
  window.onerror = async (_msg, _src, _line, _column, err) => {
    if (!err) return;
    const snapshot = captureGameError(err, context);
    try {
      snapshot.saved.report = await formatReport(err, snapshot) + "\n\n" + snapshot.details;
    } catch {
    }
    window.dispatchEvent(new CustomEvent("noname-error-report", { detail: snapshot.saved.report }));
    game.print(snapshot.saved.report);
  };
}
export {
  captureGameError,
  getLatestGameError,
  recordSelectionError,
  setOnError
};

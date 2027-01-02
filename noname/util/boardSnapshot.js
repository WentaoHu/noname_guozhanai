import "../../noname.js";
import { getRecentGameLog } from "./gameLog.js";
import { _status } from "../status/index.js";
import { game } from "../game/index.js";
import { get } from "../get/index.js";
import { ui } from "../ui/index.js";
import { lib } from "../library/index.js";
var define_NONAME_BUILD_VERSION_default = { commit: "0c7299bd9c4f3b553d977ce0272987b3bfe61ad6", summary: "Merge pull request #366 from WentaoHu/codex/fix-ios-match-export" };
const decisionLimit = 5;
const snapshotLogLimit = 10;
const pendingDecisions = /* @__PURE__ */ new WeakMap();
const decisionsByMatch = /* @__PURE__ */ new WeakMap();
function canCopyBoardSnapshot() {
  return !_status.connectMode && !game.online && !game.observe && !_status.video && _status.gameStarted && Boolean(game.me) && get.mode() === "guozhan";
}
function cardRef(card) {
  if (!card) return null;
  const { name, suit, number, nature, cardid, viewAs, gaintag } = card;
  return {
    name,
    suit,
    number,
    nature: Array.isArray(nature) ? [...nature] : nature,
    cardid,
    viewAs: typeof viewAs === "string" ? viewAs : void 0,
    tags: gaintag?.length ? [...gaintag] : void 0
  };
}
function virtualCardRef(card) {
  return { ...cardRef(card), materials: card.cards?.map(cardRef) };
}
function eventRef(event) {
  return {
    id: event.id,
    name: event.name,
    type: event.type,
    skill: event.skill,
    player: event.player?.playerid,
    source: event.source?.playerid,
    target: event.target?.playerid,
    targets: event.targets?.map((target) => target.playerid),
    card: cardRef(event.card)
  };
}
function captureBoard(event, observer) {
  const players = [...game.players, ...game.dead].sort((a, b) => a.getSeatNum() - b.getSeatNum());
  const eventChain = [];
  for (let current = event; current && eventChain.length < 8; current = current.parent) {
    eventChain.push(eventRef(current));
  }
  return {
    round: game.roundNumber,
    turn: game.phaseNumber,
    turnPlayer: _status.currentPhase?.playerid ?? null,
    localPlayer: game.me.playerid,
    auto: _status.auto,
    aozhan: Boolean(_status.aozhan),
    drawPileCount: ui.cardPile.childElementCount,
    resolving: Array.from(ui.ordering.children, cardRef),
    eventChain,
    players: players.map((player) => {
      const stat = player.getStat();
      return {
        id: player.playerid,
        seat: player.getSeatNum(),
        nextSeatPlayer: observer ? player.nextSeat?.playerid : void 0,
        owner: player.guozhanSeatOwner,
        dead: player.isDead(),
        out: player.isOut(),
        generals: [player.name1, player.name2],
        hiddenGenerals: [player.isUnseen(0), player.isUnseen(1)],
        identity: player.identity,
        group: player.group,
        hp: player.hp,
        maxHp: player.maxHp,
        armor: player.hujia,
        linked: player.isLinked(),
        turnedOver: player.isTurnedOver(),
        skippedPhases: [...player.skipList],
        skills: [...player.skills],
        hiddenSkills: [...player.hiddenSkills],
        temporarySkills: Object.keys(player.tempSkills),
        marks: Object.fromEntries(Object.keys(player.marks).map((mark) => [mark, player.countMark(mark)])),
        usedCards: { ...stat?.card },
        usedSkills: { ...stat?.skill },
        hand: player.getCards("h").map(cardRef),
        knownHand: observer ? player.getKnownCards(observer).map(cardRef) : void 0,
        equipment: player.getVCards("e").map(virtualCardRef),
        judgment: player.getVCards("j").map(virtualCardRef),
        expansion: player.getCards("x").map(cardRef),
        special: player.getCards("s").map(cardRef)
      };
    })
  };
}
function captureBoardBeforeAiChoice(event) {
  if (event.type !== "phase" || !canCopyBoardSnapshot() || pendingDecisions.has(event)) return;
  try {
    pendingDecisions.set(event, captureBoard(event, event.player));
  } catch (error) {
    console.warn("无法记录 AI 出牌前的场上状况", error);
  }
}
function recordAiBoardChoice(event, action) {
  const board = pendingDecisions.get(event);
  if (!board) return;
  pendingDecisions.delete(event);
  if (!action || !canCopyBoardSnapshot()) return;
  try {
    const match = _status.globalHistory;
    const decisions = decisionsByMatch.get(match) ?? [];
    decisions.push({ before: board, action: { ...eventRef(action), materials: action.cards?.map(cardRef) } });
    if (decisions.length > decisionLimit) decisions.shift();
    decisionsByMatch.set(match, decisions);
  } catch (error) {
    console.warn("无法记录 AI 出牌结果", error);
  }
}
function snapshotMetadata() {
  return {
    schemaVersion: 2,
    gameVersion: lib.version,
    buildCommit: typeof define_NONAME_BUILD_VERSION_default === "undefined" ? null : define_NONAME_BUILD_VERSION_default?.commit ?? null,
    mode: "guozhan",
    rules: {
      deck: _status.mode,
      pool: get.guozhanPoolSettings(),
      activeFactions: get.guozhanActiveFactions(),
      bannedFactions: _status.guozhanBannedFactions,
      separatism: Boolean(_status.separatism)
    }
  };
}
function omitDefaults(fields) {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => {
    if (value == null || value === false) return false;
    if (Array.isArray(value)) return value.length > 0;
    return typeof value !== "object" || Object.keys(value).length > 0;
  }));
}
function snapshotText(summary, snapshot) {
  return `${summary.join("\n")}

\`\`\`json
${JSON.stringify(snapshot)}
\`\`\``;
}
function getBoardSnapshotText() {
  if (!canCopyBoardSnapshot()) return "";
  const board = captureBoard(_status.event);
  const snapshot = {
    ...snapshotMetadata(),
    board: omitDefaults({
      ...board,
      eventChain: board.eventChain.map(omitDefaults),
      players: board.players.map((player) => omitDefaults({
        ...player,
        armor: player.armor || void 0
      }))
    }),
    recentAiActions: (decisionsByMatch.get(_status.globalHistory) ?? []).map(({ before, action }) => omitDefaults({
      round: before.round,
      turn: before.turn,
      player: action.player,
      name: action.name,
      skill: action.skill,
      card: action.card?.name,
      nature: action.card?.nature,
      targets: action.targets?.length ? action.targets : action.target ? [action.target] : void 0
    })),
    recentLog: getRecentGameLog(ui.sidebar).slice(-snapshotLogLimit)
  };
  const alive = board.players.filter((player) => !player.dead);
  const turnPlayer = alive.find((player) => player.id === board.turnPlayer);
  const summary = [
    "国战单机场上状况（含暗将和手牌）",
    `第 ${board.round} 轮 · ${alive.length} 人存活${turnPlayer ? ` · ${turnPlayer.seat} 号位的回合` : ""}`,
    ...alive.map((player) => {
      const generals = player.generals.map((id, slot) => id && `${get.translation(id)}${player.hiddenGenerals[slot] ? "（暗）" : ""}`).filter(Boolean);
      const local = player.id === board.localPlayer ? "（我）" : "";
      return `${player.seat} 号位${local} ${generals.join(" / ")} · ${get.translation(player.identity)} · ${player.hp}/${player.maxHp} 血 · ${player.hand.length} 张手牌`;
    }),
    `附 ${snapshot.recentLog.length} 条游戏记录与 ${snapshot.recentAiActions.length} 次 AI 出牌摘要。省略空牌区、空列表与关闭的状态。`
  ];
  return snapshotText(summary, snapshot);
}
function getLatestAiBoardSnapshotText() {
  if (!canCopyBoardSnapshot()) return "";
  const decision = decisionsByMatch.get(_status.globalHistory)?.at(-1);
  if (!decision) return "";
  return snapshotText(["国战单机最近一次 AI 出牌前的场上状况（含暗将和手牌）"], {
    ...snapshotMetadata(),
    aiDecision: decision
  });
}
export {
  canCopyBoardSnapshot,
  captureBoardBeforeAiChoice,
  getBoardSnapshotText,
  getLatestAiBoardSnapshotText,
  recordAiBoardChoice
};

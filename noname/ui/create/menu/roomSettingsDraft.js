const roomKeys = ["instanceId", "roomKey", "roomId", "generation"];
const copy = (value) => globalThis.structuredClone(value);
const failure = (code, path, detail) => ({ ok: false, error: { code, path, ...detail } });
function readPath(object, path) {
  for (const key of path.split(".")) {
    if (object == null || !Object.hasOwn(object, key)) return;
    object = object[key];
  }
  return object;
}
function writePath(object, path, value) {
  const keys = path.split(".");
  const leaf = keys.pop();
  for (const key of keys) {
    if (!Object.hasOwn(object, key)) object[key] = {};
    object = object[key];
  }
  object[leaf] = value;
}
function createRoomSettingsDraft({ projection, snapshot, context, submit, release, createRequestId }) {
  const { fields, catalogs } = copy(projection);
  const room = Object.fromEntries(roomKeys.map((key) => [key, context[key]]));
  const editId = context.editId;
  const baseRevision = snapshot.revision;
  let current = copy(snapshot);
  let draft = copy(current.settings);
  let changes = {};
  let inFlight;
  let retryRequest;
  let error;
  let conflict;
  let application;
  let closed = false;
  let invalidated = false;
  let canEdit = current.canEdit && editId != null;
  let ownsEdit = canEdit;
  const listeners = /* @__PURE__ */ new Set();
  const notify = () => listeners.forEach((listener) => listener());
  function report(result) {
    error = copy(result.error);
    notify();
    return result;
  }
  function discard() {
    canEdit = false;
    inFlight = retryRequest = void 0;
    changes = {};
    draft = copy(current.settings);
  }
  function update(next, nextContext = { ...room, editId }) {
    if (closed || invalidated) return;
    if (roomKeys.some((key) => room[key] !== nextContext[key])) {
      invalidated = true;
      discard();
      return report(failure("STALE_ROOM"));
    }
    current = copy(next);
    if (canEdit && (!current.canEdit || nextContext.editId !== editId)) {
      ownsEdit = false;
      discard();
      return report(failure("FORBIDDEN"));
    }
    if (canEdit && current.revision !== baseRevision) {
      conflict = failure("REVISION_CONFLICT", void 0, { revision: current.revision });
      return report(conflict);
    }
    if (!canEdit) {
      draft = copy(current.settings);
    }
    notify();
  }
  function set(path, value) {
    if (invalidated) return failure("STALE_ROOM", path);
    if (!canEdit || inFlight) return failure("FORBIDDEN", path);
    if (!Object.hasOwn(fields, path) || path.split(".").some((key) => ["__proto__", "prototype", "constructor"].includes(key))) {
      return report(failure("UNKNOWN_KEY", path));
    }
    const field = fields[path];
    if (!field.writable) return report(failure("READ_ONLY", path));
    if (field.type === "string[]") {
      if (!Array.isArray(value) || Array.from(value).some((id) => typeof id !== "string")) return report(failure("TYPE", path));
      const allowed = catalogs[field.catalog];
      if (value.some((id) => !allowed.includes(id))) return report(failure("UNKNOWN_ID", path, { allowed: copy(allowed) }));
      if (new Set(value).size !== value.length) return report(failure("DUPLICATE", path));
    } else {
      if (typeof value !== field.type) return report(failure("TYPE", path));
      if (field.values && !field.values.includes(value)) return report(failure("VALUE", path, { allowed: copy(field.values) }));
    }
    writePath(draft, path, copy(value));
    changes[path] = copy(value);
    retryRequest = void 0;
    error = copy(conflict?.error);
    notify();
    return { ok: true };
  }
  async function commit() {
    if (inFlight) return inFlight.promise;
    if (invalidated) return failure("STALE_ROOM");
    if (!canEdit) return failure("FORBIDDEN");
    if (conflict) return copy(conflict);
    if (current.revision !== baseRevision) return failure("REVISION_CONFLICT", void 0, { revision: current.revision });
    if (!Object.keys(changes).length) return { ok: true, value: { snapshot: copy(current) } };
    const request = retryRequest ?? { ...room, baseRevision, requestId: createRequestId(), editId, changes: copy(changes) };
    const operation = {};
    inFlight = operation;
    error = void 0;
    operation.promise = Promise.resolve().then(async () => {
      if (inFlight !== operation) return failure(error?.code ?? "STALE_ROOM");
      let result;
      try {
        result = await submit(copy(request));
      } catch {
        if (inFlight !== operation) return failure(error?.code ?? "STALE_ROOM");
        inFlight = void 0;
        retryRequest = request;
        return report(failure("TRANSPORT_FAILED"));
      }
      if (inFlight !== operation) return failure(error?.code ?? "STALE_ROOM");
      inFlight = retryRequest = void 0;
      if (result.value?.snapshot?.revision >= current.revision) current = copy(result.value.snapshot);
      if (!result.ok) {
        if (result.error.code === "REVISION_CONFLICT") conflict = copy(result);
        if (result.error.code === "FORBIDDEN" || result.error.code === "STALE_ROOM" || !current.canEdit) {
          invalidated = result.error.code === "STALE_ROOM";
          ownsEdit = false;
          discard();
        }
        return report(result);
      }
      application = result.value.application;
      error = void 0;
      ownsEdit = false;
      discard();
      notify();
      return result;
    });
    notify();
    return operation.promise;
  }
  async function cancel() {
    if (closed) return;
    closed = true;
    discard();
    error = void 0;
    notify();
    if (ownsEdit) return release?.({ ...room, baseRevision, editId });
  }
  return {
    get: (path) => copy(readPath(draft, path)),
    set,
    commit,
    cancel,
    update,
    projection: () => copy({ fields, catalogs }),
    state: () => ({
      snapshot: copy(current),
      error: copy(error),
      application,
      invalidated,
      canEdit,
      closed,
      saving: Boolean(inFlight),
      conflicted: Boolean(conflict || current.revision !== baseRevision),
      changedPaths: Object.keys(changes)
    }),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
export {
  createRoomSettingsDraft
};

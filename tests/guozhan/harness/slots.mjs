export const DEFAULT_PARALLEL = 5;

export function parseParallel(value = DEFAULT_PARALLEL) {
	const limit = Number(value);
	if (!Number.isSafeInteger(limit) || limit < 1) throw Error("Invalid parallel count");
	return limit;
}

// Workers claim an index synchronously before awaiting a fresh game or scenario.
export async function runInSlots(count, concurrency, run) {
	const results = new Array(count);
	let next = 0;
	let stopped = false;

	async function worker() {
		while (!stopped && next < count) {
			if (typeof process !== "undefined" && Date.now() >= Number(process.env?.GUOZHAN_DISPATCH_UNTIL)) throw Error("Nightly dispatch deadline");
			const index = next++;
			try {
				results[index] = await run(index);
			} catch (error) {
				// A runner failure must not close the shared browser under active pages.
				stopped = true;
				throw error;
			}
		}
	}

	const workers = await Promise.allSettled(Array.from({ length: Math.min(count, concurrency) }, worker));
	const failure = workers.find(worker => worker.status === "rejected");
	if (failure) throw failure.reason;
	return results;
}

// Assign interleaved indices after filtering, so a long character suite is
// distributed across runners. Use the original index for seeds and diagnostics.
export function scenarioIndices(count, shard) {
	const parts = shard === undefined ? ["1", "1"] : shard.split("/");
	const [part, total] = parts.map(Number);
	if (parts.length !== 2 || !parts.every(x => /^[1-9]\d*$/.test(x)) ||
		!Number.isSafeInteger(part) || !Number.isSafeInteger(total) || part > total || total > count) {
		throw Error("Expected --shard i/n with 1 <= i <= n <= matching scenarios");
	}
	const indices = [];
	for (let i = part - 1; i < count; i += total) indices.push(i);
	return indices;
}

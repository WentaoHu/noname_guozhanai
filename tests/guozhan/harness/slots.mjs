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

import { checkArchitecture, readArchitectureSources } from "./ai-architecture.mjs";

const sources = readArchitectureSources();
const errors = checkArchitecture(sources);
if (errors.length) {
	console.error(errors.join("\n"));
	process.exitCode = 1;
} else {
	console.log(`国战 AI 架构检查通过（${sources.size} 个模块）`);
}

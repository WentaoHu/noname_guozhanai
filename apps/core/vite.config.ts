import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const port = {
	client: 8080,
	server: 8089,
};

function readBuildVersion() {
	try {
		const [commit, subject, body = ""] = execFileSync(
			"git",
			["log", "-1", "--no-show-signature", "--encoding=UTF-8", "--format=%H%x00%s%x00%b"],
			{ cwd: fileURLToPath(new URL(".", import.meta.url)), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
		).trimEnd().split("\0");
		if (!/^[a-f0-9]{40}$/.test(commit)) return null;

		// GitHub puts the PR title in the body of its default merge commit.
		const prTitle = subject.startsWith("Merge pull request ") ? body.trim().split(/\r?\n/)[0] : "";
		return { commit, summary: prTitle || subject };
	} catch {
		return null;
	}
}

const buildVersion = readBuildVersion();

export default defineConfig({
	appType: "mpa",
	root: ".",
	base: "./",
	resolve: {
		alias: {
			"@": "/noname",
			noname: "/noname.js",
		},
	},
	define: {
		__NONAME_BUILD_VERSION__: JSON.stringify(buildVersion),
	},
	plugins: [
		vue(),
		{
			name: "noname-build-version",
			apply: "build",
			generateBundle: {
				order: "post",
				handler(_, bundle) {
					if (buildVersion && bundle["index.html"]) {
						this.emitFile({ type: "asset", fileName: "build-version.json", source: JSON.stringify(buildVersion) });
					}
				},
			},
		},
	],
	optimizeDeps: {
		// Electron modules are loaded only by the desktop runtime.
		exclude: ["electron", "@electron/remote"],
	},
	server: {
		host: "127.0.0.1",
		port: port.client,
		fs: {
			allow: ["../.."],
		},
		proxy: {
			"/checkFile": "http://127.0.0.1:" + port.server,
			"/checkDir": "http://127.0.0.1:" + port.server,
			"/readFile": "http://127.0.0.1:" + port.server,
			"/readFileAsText": "http://127.0.0.1:" + port.server,
			"/writeFile": "http://127.0.0.1:" + port.server,
			"/removeFile": "http://127.0.0.1:" + port.server,
			"/getFileList": "http://127.0.0.1:" + port.server,
			"/createDir": "http://127.0.0.1:" + port.server,
			"/removeDir": "http://127.0.0.1:" + port.server,
		},
	},
});

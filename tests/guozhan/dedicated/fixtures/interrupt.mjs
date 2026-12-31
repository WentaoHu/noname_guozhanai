// Windows 的 ChildProcess.kill("SIGINT") 会强杀。只在本地测试子进程转发信号。
process.on("message", message => {
	if (message === "interrupt") process.emit("SIGINT");
});
process.channel.unref();

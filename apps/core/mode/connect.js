import { lib, game, ui, get, ai, _status } from "noname";
export const type = "mode";
/**
 * @type { () => importModeConfig }
 */
export default () => {
	return {
		name: "connect",
		start() {
			var directstartmode = lib.config.directstartmode;
			ui.create.menu(true);
			event.textnode = document.createElement("output");
			var createNode = function () {
				if (event.created) {
					return;
				}
				if (directstartmode && lib.node) {
					ui.exitroom = ui.create.system(
						"退出房间",
						function () {
							game.saveConfig("directstartmode");
							game.reload();
						},
						true
					);
					game.switchMode(directstartmode);
					return;
				}
				if (lib.node && window.require) {
					ui.startServer = ui.create.system(
						"启动服务器",
						function (e) {
							ui.click.shortcut(false);
							e.stopPropagation();
							ui.click.connectMenu();
						},
						true
					);
				}

				event.created = true;
				const content = ui.create.connectPanel("联机");
				const form = document.createElement("form");
				form.className = "online-address";
				const label = document.createElement("label");
				label.htmlFor = "lobby-address";
				label.textContent = "大厅地址";
				const node = document.createElement("input");
				node.id = label.htmlFor;
				node.type = "text";
				node.spellcheck = false;
				node.autocomplete = "off";
				node.autocapitalize = "off";
				node.placeholder = "主机 IP:8083";
				node.value = lib.config.last_ip || lib.hallURL || "local";
				const hint = document.createElement("small");
				hint.textContent = "local 使用当前网页的主机名和默认大厅端口，也可直接输入大厅的 IP 和端口。";
				const text = event.textnode;
				text.className = "online-message";
				text.setAttribute("role", "status");
				text.textContent = "";
				content.append(form);
				form.append(label, node, hint);
				ui.ipnode = node;
				ui.iptext = text;

				var resolveConnectAddress = function (ip) {
					var address = (ip || "").trim();
					if (address.toLowerCase() == "local") {
						address = (location.hostname || "localhost") + ":8083";
					}
					return address;
				};
				function recentAddresses() {
					return lib.config.recentConnectAddresses ?? lib.config.recentIP;
				}
				function renderRecentAddresses() {
					recent.replaceChildren(new Option("最近输入的地址", "", true, true));
					recent.options[0].disabled = true;
					const addresses = recentAddresses();
					for (const address of addresses) {
						recent.add(new Option(address, address));
					}
					recent.disabled = !addresses.length;
					if (addresses.length) {
						const clear = new Option("清除地址记录");
						clear.dataset.clear = "true";
						recent.add(clear);
					}
				}
				function rememberAddress(input) {
					const addresses = [input, ...recentAddresses().filter(address => address !== input)].slice(0, 5);
					game.saveConfig("last_ip", input);
					game.saveConfig("recentConnectAddresses", addresses);
					renderRecentAddresses();
				}
				var connect = function (e) {
					e?.preventDefault();
					const input = node.value.trim();
					if (!input) {
						node.focus();
						text.textContent = "请填写大厅地址";
						return;
					}
					event.textnode.textContent = "正在连接...";
					clearTimeout(event.timeout);
					const ip = resolveConnectAddress(input);
					rememberAddress(input);
					game.requireSandboxOn(ip);
					game.connect(ip, function (success) {
						if (success) {
							var info = lib.config.reconnect_info;
							if (info && info[0] == _status.ip) {
								game.onlineID = info[1];
								if (typeof (game.roomId = info[2]) == "string") {
									game.roomIdServer = true;
								}
							}
							return;
						}
						if (event.textnode) {
							event.textnode.textContent = "连接失败，请检查大厅地址和端口。";
						}
					});
				};
				form.addEventListener("submit", connect);
				const actions = document.createElement("footer");
				actions.className = "connect-address-actions";
				const submit = document.createElement("button");
				submit.type = "submit";
				submit.textContent = "连接";
				submit.className = "online-primary";
				actions.append(submit);
				ui.ipbutton = actions;

				const recent = document.createElement("select");
				recent.setAttribute("aria-label", "最近输入的联机地址");
				recent.addEventListener("change", () => {
					if (recent.selectedOptions[0]?.dataset.clear) {
						game.saveConfig("recentConnectAddresses", []);
					} else if (recent.value) {
						node.value = recent.value;
					}
					renderRecentAddresses();
				});
				form.append(recent, text, actions);
				renderRecentAddresses();

				ui.hall_button = document.createElement("button");
				ui.hall_button.type = "button";
				ui.hall_button.textContent = "联机大厅";
				ui.hall_button.addEventListener("click", () => {
					node.value = get.config("hall_ip") || lib.hallURL || "local";
					connect();
				});
				actions.prepend(ui.hall_button);
				if (!get.config("hall_button")) {
					ui.hall_button.style.display = "none";
				}
				if (get.config("read_clipboard", "connect")) {
					var read = text => {
						try {
							var text2 = text.split("\n")[2];
							var ip = resolveConnectAddress(text2.slice(5));
							if (ip.length > 0 && text2.startsWith("联机地址:")) {
								node.value = ip;
								event.textnode.textContent = "正在连接...";
								clearTimeout(event.timeout);
								rememberAddress(ip);
								game.connect(ip, function (success) {
									if (!success && event.textnode) {
										event.textnode.textContent = "邀请链接解析失败";
									}
									if (success) {
										_status.read_clipboard_text = text;
									}
								});
							}
						} catch (e) {
							console.log(e);
						}
					};
					window.focus();
					if (navigator.clipboard && lib.node) {
						navigator.clipboard
							.readText()
							.then(read)
							.catch(_ => {});
					} else {
						var input = ui.create.node("textarea", ui.window, { opacity: "0" });
						input.select();
						var result = document.execCommand("paste");
						input.blur();
						ui.window.removeChild(input);
						if (result || input.value.length > 0) {
							read(input.value);
						}
					}
				}
				lib.init.onfree();
			};
			createNode();
			if (!game.onlineKey) {
				game.onlineKey = localStorage.getItem(lib.configprefix + "key");
				if (!game.onlineKey) {
					game.onlineKey = get.id();
					localStorage.setItem(lib.configprefix + "key", game.onlineKey);
				}
			}
			_status.connectDenied = createNode;
			setTimeout(lib.init.onfree, 1000);
		},
	};
};

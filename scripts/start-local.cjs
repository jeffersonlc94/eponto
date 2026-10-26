const { spawn } = require("node:child_process");
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
delete env.EPONTO_DEV;
delete env.EPONTO_DESKTOP;
const child = spawn(require("electron"), ["."], { env, stdio: "inherit" });
child.on("exit", (code) => process.exit(code || 0));

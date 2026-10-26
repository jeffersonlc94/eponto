const { spawn } = require("node:child_process");
const env = { ...process.env, EPONTO_DEV: "1" };
if (process.argv.includes("--smoke")) env.EPONTO_DESKTOP = "1";
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(
  require("electron"),
  [
    process.argv.includes("--web-smoke")
      ? "scripts/smoke-web.cjs"
      : process.argv.includes("--smoke")
        ? "scripts/smoke-electron.cjs"
        : ".",
  ],
  { env, stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code || 0));

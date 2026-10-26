const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
app.disableHardwareAcceleration();
app
  .whenReady()
  .then(async () => {
    const win = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true },
    });
    await win.loadURL("data:text/html,<html></html>");
    for (const [name, width, height] of [
      ["eponto-icon", 256, 256],
      ["aurora-logo", 680, 190],
    ]) {
      const svg = fs.readFileSync(
        path.resolve("public/brand", name + ".svg"),
        "utf8",
      );
      const result = await win.webContents.executeJavaScript(
        `(async()=>{const img=new Image();img.src=${JSON.stringify("data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"))};await img.decode();const canvas=document.createElement('canvas');canvas.width=${width};canvas.height=${height};canvas.getContext('2d').drawImage(img,0,0,${width},${height});return canvas.toDataURL('image/png').split(',')[1];})()`,
      );
      const png = Buffer.from(result, "base64");
      fs.writeFileSync(path.resolve("public/brand", name + ".png"), png);
      if (name === "eponto-icon") {
        fs.mkdirSync("build", { recursive: true });
        const header = Buffer.alloc(22);
        header.writeUInt16LE(1, 2);
        header.writeUInt16LE(1, 4);
        header.writeUInt16LE(1, 10);
        header.writeUInt16LE(32, 12);
        header.writeUInt32LE(png.length, 14);
        header.writeUInt32LE(22, 18);
        fs.writeFileSync("build/icon.ico", Buffer.concat([header, png]));
      }
    }
    app.quit();
  })
  .catch((e) => {
    console.error(e);
    app.exit(1);
  });

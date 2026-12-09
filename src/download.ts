export type FileDownload = { file: string; mime: string; base64: string };

export const isFileDownload = (data: any): data is FileDownload =>
  !!data &&
  typeof data === "object" &&
  typeof data.file === "string" &&
  typeof data.mime === "string" &&
  typeof data.base64 === "string";

export function saveDownload({ file, mime, base64 }: FileDownload) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function printDocument(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none";
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } finally {
      setTimeout(() => frame.remove(), 60000);
    }
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}

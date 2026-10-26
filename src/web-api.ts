// Electron's preload supplies this bridge for the legacy desktop smoke test.
// Browsers use the same authenticated service through the loopback HTTP API.
if (!window.api) {
  window.api = {
    async call(action: string, data: any = {}) {
      const response = await fetch("/api", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-ePonto-Client": "browser",
        },
        body: JSON.stringify({ action, data }),
      });
      const result = await response.json();
      if (!response.ok)
        throw Error(result.error || "Não foi possível conectar ao sistema.");
      return result;
    },
  };
}

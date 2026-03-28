const { contextBridge, ipcRenderer } = require("electron");

const {
  VAT_RATE_BPS,
  calculateBreakdown,
  parseEuroInput
} = require("./lib/calculation");
const { ValidationError } = require("./lib/errors");
const { formatEuro } = require("./lib/format");
const { buildLetterData } = require("./lib/letterTemplate");

function serializeBreakdown(breakdown) {
  return {
    principalCents: breakdown.principalCents,
    incassoFeeCents: breakdown.incassoFeeCents,
    vatCents: breakdown.vatCents,
    totalCents: breakdown.totalCents,
    principalFormatted: formatEuro(breakdown.principalCents),
    incassoFeeFormatted: formatEuro(breakdown.incassoFeeCents),
    vatFormatted: formatEuro(breakdown.vatCents),
    totalFormatted: formatEuro(breakdown.totalCents),
    vatLabel: `${VAT_RATE_BPS / 100}% btw`
  };
}

contextBridge.exposeInMainWorld("appApi", {
  getInitialData: () => ipcRenderer.invoke("app:get-initial-data"),
  openConfigLocation: () => ipcRenderer.invoke("app:open-config-location"),
  saveConfig: (nextConfig) => ipcRenderer.invoke("app:save-config", nextConfig),
  generateDocument: (formData) => ipcRenderer.invoke("docx:generate", formData),
  calculateSummary: (rawAmount) => {
    try {
      const amountCents = parseEuroInput(rawAmount);
      const breakdown = calculateBreakdown(amountCents);

      return {
        ok: true,
        data: serializeBreakdown(breakdown)
      };
    } catch (error) {
      return {
        ok: false,
        message: error.message
      };
    }
  },
  buildPreview: (formData, senderConfig) => {
    try {
      return {
        ok: true,
        data: buildLetterData({ formData, senderConfig })
      };
    } catch (error) {
      return {
        ok: false,
        message: error.message,
        errors: error instanceof ValidationError ? error.errors : {},
        isValidationError: error instanceof ValidationError
      };
    }
  }
});

const state = {
  senderConfig: null,
  demoConfig: null,
  configPath: "",
  configError: "",
  touched: new Set(),
  submitted: false,
  summary: null,
  preview: null
};

const form = document.getElementById("letter-form");
const generateButton = document.getElementById("generate-button");
const loadDemoButton = document.getElementById("load-demo");
const openSettingsButton = document.getElementById("open-settings");
const previewElement = document.getElementById("preview");
const statusMessage = document.getElementById("status-message");
const configPathElement = document.getElementById("config-path");
const configBanner = document.getElementById("config-banner");
const configBannerText = document.getElementById("config-banner-text");
const settingsModal = document.getElementById("settings-modal");
const settingsForm = document.getElementById("settings-form");
const closeSettingsButton = document.getElementById("close-settings");
const loadDemoConfigButton = document.getElementById("load-demo-config");
const openConfigLocationButton = document.getElementById("open-config-location");
const settingsStatus = document.getElementById("settings-status");

const DEMO_FORM_DATA = {
  customerName: "Sanne de Boer",
  customerAddress: "Merelstraat 22\n3514 CJ Utrecht",
  invoiceNumber: "FYS-2026-104",
  outstandingAmount: "89,00"
};

function getAppApi() {
  if (window.appApi) {
    return window.appApi;
  }

  throw new Error(
    "De lokale app-koppeling kon niet worden geladen. Start de bijgewerkte versie van de app opnieuw."
  );
}

function getFormData() {
  return {
    customerName: document.getElementById("customerName").value,
    customerAddress: document.getElementById("customerAddress").value,
    invoiceNumber: document.getElementById("invoiceNumber").value,
    outstandingAmount: document.getElementById("outstandingAmount").value
  };
}

function applyFormData(formData) {
  document.getElementById("customerName").value = formData.customerName || "";
  document.getElementById("customerAddress").value = formData.customerAddress || "";
  document.getElementById("invoiceNumber").value = formData.invoiceNumber || "";
  document.getElementById("outstandingAmount").value = formData.outstandingAmount || "";
}

function getSettingsFormData() {
  return {
    companyName: document.getElementById("settings-companyName").value,
    addressLines: document.getElementById("settings-addressLines").value,
    contactLine: document.getElementById("settings-contactLine").value,
    paymentInstruction: document.getElementById("settings-paymentInstruction").value,
    place: document.getElementById("settings-place").value,
    signatoryName: document.getElementById("settings-signatoryName").value,
    signatoryTitle: document.getElementById("settings-signatoryTitle").value,
    template: {
      subject: document.getElementById("settings-template-subject").value,
      salutation: document.getElementById("settings-template-salutation").value,
      body: document.getElementById("settings-template-body").value,
      closingGreeting: document.getElementById("settings-template-closingGreeting").value
    }
  };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function setFieldErrors(errors = {}) {
  const fieldNames = [
    "customerName",
    "customerAddress",
    "invoiceNumber",
    "outstandingAmount"
  ];

  for (const fieldName of fieldNames) {
    const errorElement = document.getElementById(`${fieldName}-error`);
    const shouldShow = state.submitted || state.touched.has(fieldName);
    errorElement.textContent = shouldShow ? errors[fieldName] || "" : "";
  }
}

function renderSummary(summary) {
  document.getElementById("summary-principal").textContent =
    summary?.principalFormatted || "-";
  document.getElementById("summary-incasso").textContent =
    summary?.incassoFeeFormatted || "-";
  document.getElementById("summary-vat-label").textContent =
    summary?.vatLabel || "21% btw";
  document.getElementById("summary-vat").textContent = summary?.vatFormatted || "-";
  document.getElementById("summary-total").textContent = summary?.totalFormatted || "-";
}

function renderPreview(preview) {
  if (!preview?.ok) {
    previewElement.classList.add("empty-state");
    previewElement.textContent = "Vul alle velden in om de brief te tonen.";
    return;
  }

  const data = preview.data;
  const senderLines = [data.sender.companyName, ...data.sender.addressLines];

  if (data.sender.contactLine) {
    senderLines.push(data.sender.contactLine);
  }

  const letterHtml = `
    <div class="letter-block">
      ${senderLines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
    </div>
    <div class="letter-block">
      <p>${escapeHtml(data.customerName)}</p>
      ${data.customerAddressLines
        .map((line) => `<p>${escapeHtml(line)}</p>`)
        .join("")}
    </div>
    <div class="letter-block">
      <p>${escapeHtml(data.dateLine)}</p>
    </div>
    <div class="letter-block">
      <h3>${escapeHtml(data.subject)}</h3>
      <p>${escapeHtml(data.salutation)}</p>
    </div>
    <div class="letter-block">
      ${data.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("")}
    </div>
    <table class="letter-table" aria-label="Bedragenoverzicht">
      <tbody>
        <tr>
          <td>Openstaand bedrag</td>
          <td>${escapeHtml(data.breakdown.principalFormatted)}</td>
        </tr>
        <tr>
          <td>Incassokosten</td>
          <td>${escapeHtml(data.breakdown.incassoFeeFormatted)}</td>
        </tr>
        <tr>
          <td>${escapeHtml(data.vatLabel)}</td>
          <td>${escapeHtml(data.breakdown.vatFormatted)}</td>
        </tr>
        <tr class="total">
          <td>Totaal bij uitblijven betaling</td>
          <td>${escapeHtml(data.breakdown.totalFormatted)}</td>
        </tr>
      </tbody>
    </table>
    <div class="letter-block">
      ${data.closingLines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
    </div>
  `;

  previewElement.classList.remove("empty-state");
  previewElement.innerHTML = letterHtml;
}

function renderStatus(message = "", isError = false) {
  statusMessage.textContent = message;
  statusMessage.style.color = isError ? "#b6473f" : "";
}

function renderSettingsStatus(message = "", isError = false) {
  settingsStatus.textContent = message;
  settingsStatus.style.color = isError ? "#b6473f" : "";
}

function renderConfigState() {
  configPathElement.textContent = state.configPath ? `Config: ${state.configPath}` : "";

  if (state.configError) {
    configBanner.hidden = false;
    configBannerText.textContent = state.configError;
  } else {
    configBanner.hidden = true;
    configBannerText.textContent = "";
  }
}

function populateSettingsForm(config) {
  if (!config) {
    return;
  }

  document.getElementById("settings-companyName").value = config.companyName || "";
  document.getElementById("settings-addressLines").value = (config.addressLines || []).join("\n");
  document.getElementById("settings-contactLine").value = config.contactLine || "";
  document.getElementById("settings-paymentInstruction").value =
    config.paymentInstruction || "";
  document.getElementById("settings-place").value = config.place || "";
  document.getElementById("settings-signatoryName").value = config.signatoryName || "";
  document.getElementById("settings-signatoryTitle").value = config.signatoryTitle || "";
  document.getElementById("settings-template-subject").value =
    config.template?.subject || "";
  document.getElementById("settings-template-salutation").value =
    config.template?.salutation || "";
  document.getElementById("settings-template-body").value = config.template?.body || "";
  document.getElementById("settings-template-closingGreeting").value =
    config.template?.closingGreeting || "";
}

function setSettingsOpen(isOpen) {
  settingsModal.hidden = !isOpen;
  document.body.style.overflow = isOpen ? "hidden" : "";

  if (isOpen) {
    populateSettingsForm(state.senderConfig);
    renderSettingsStatus("");
  }
}

function refresh() {
  const formData = getFormData();
  const appApi = getAppApi();
  const summaryResult = appApi.calculateSummary(formData.outstandingAmount);
  const previewResult =
    state.senderConfig && !state.configError
      ? appApi.buildPreview(formData, state.senderConfig)
      : { ok: false, errors: {} };

  state.summary = summaryResult.ok ? summaryResult.data : null;
  state.preview = previewResult;

  renderSummary(state.summary);
  renderPreview(previewResult);
  setFieldErrors(previewResult.errors || {});

  generateButton.disabled = !previewResult.ok || Boolean(state.configError);
}

async function bootstrap() {
  const initialData = await getAppApi().getInitialData();
  state.senderConfig = initialData.senderConfig;
  state.demoConfig = initialData.demoConfig;
  state.configPath = initialData.configPath;
  state.configError = initialData.configError || "";

  renderConfigState();

  if (state.configError) {
    renderStatus("Controleer eerst de praktijkconfig.", true);
  }

  if (
    !document.getElementById("customerName").value &&
    !document.getElementById("customerAddress").value &&
    !document.getElementById("invoiceNumber").value &&
    !document.getElementById("outstandingAmount").value
  ) {
    applyFormData(DEMO_FORM_DATA);
    renderStatus("Demogegevens geladen.");
  }

  refresh();
}

form.addEventListener("input", () => {
  renderStatus("");
  refresh();
});

form.addEventListener("focusout", (event) => {
  if (event.target?.name) {
    state.touched.add(event.target.name);
    refresh();
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  state.submitted = true;
  refresh();

  if (generateButton.disabled) {
    renderStatus("Vul eerst alle verplichte velden correct in.", true);
    return;
  }

  try {
    renderStatus("Word-document wordt aangemaakt...");
    const result = await getAppApi().generateDocument(getFormData());

    if (result.canceled) {
      renderStatus("Opslaan geannuleerd.");
      return;
    }

    renderStatus(`Word-document opgeslagen: ${result.filePath}`);
  } catch (error) {
    renderStatus(error.message || "Het document kon niet worden opgeslagen.", true);
  }
});

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    renderSettingsStatus("Instellingen worden opgeslagen...");
    const result = await getAppApi().saveConfig(getSettingsFormData());
    state.senderConfig = result.senderConfig;
    state.configPath = result.configPath;
    state.configError = "";
    renderConfigState();
    refresh();
    renderStatus("Instellingen opgeslagen.");
    renderSettingsStatus("Instellingen opgeslagen.");
    setTimeout(() => setSettingsOpen(false), 250);
  } catch (error) {
    renderSettingsStatus(error.message || "Opslaan van instellingen mislukte.", true);
  }
});

openSettingsButton.addEventListener("click", () => {
  setSettingsOpen(true);
});

loadDemoConfigButton.addEventListener("click", () => {
  if (!state.demoConfig) {
    renderSettingsStatus("De demo-praktijkconfig is niet beschikbaar.", true);
    return;
  }

  populateSettingsForm(state.demoConfig);
  renderSettingsStatus("Demo-praktijk geladen. Klik nog op 'Instellingen opslaan'.");
});

loadDemoButton.addEventListener("click", () => {
  applyFormData(DEMO_FORM_DATA);
  state.submitted = false;
  state.touched.clear();
  renderStatus("Demogegevens geladen.");
  refresh();
});

closeSettingsButton.addEventListener("click", () => {
  setSettingsOpen(false);
});

openConfigLocationButton.addEventListener("click", async () => {
  try {
    await getAppApi().openConfigLocation();
  } catch (error) {
    renderSettingsStatus(error.message || "De configmap kon niet worden geopend.", true);
  }
});

settingsModal.addEventListener("click", (event) => {
  if (event.target === settingsModal) {
    setSettingsOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !settingsModal.hidden) {
    setSettingsOpen(false);
  }
});

bootstrap().catch((error) => {
  configBanner.hidden = false;
  configBannerText.textContent = error.message || "Opstarten van de app mislukte.";
  renderStatus("De app kon niet correct starten.", true);
});

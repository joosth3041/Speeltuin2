const path = require("node:path");
const fs = require("node:fs/promises");
const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const { Packer } = require("docx");

const { buildLetterData, normalizeSenderConfig } = require("./lib/letterTemplate");
const { createLetterDocument } = require("./lib/docxGenerator");

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 920,
    minWidth: 1100,
    minHeight: 760,
    backgroundColor: "#f4efe7",
    title: "14-dagenbrief Generator",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
}

function getBundledConfigPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "config", "sender.json");
  }

  return path.join(app.getAppPath(), "config", "sender.json");
}

function getUserConfigPath() {
  return path.join(app.getPath("userData"), "sender.json");
}

async function readBundledSenderConfig() {
  const raw = await fs.readFile(getBundledConfigPath(), "utf8");
  return normalizeSenderConfig(JSON.parse(raw));
}

function shouldReplaceLegacyDemoConfig(senderConfig) {
  return (
    senderConfig &&
    senderConfig.companyName === "Fysiotherapie Praktijkvoorbeeld" &&
    senderConfig.contactLine === "T 020 123 45 67 | E administratie@praktijkvoorbeeld.nl"
  );
}

async function ensureSenderConfigExists() {
  const userConfigPath = getUserConfigPath();

  try {
    await fs.access(userConfigPath);
    return userConfigPath;
  } catch {
    await fs.mkdir(path.dirname(userConfigPath), { recursive: true });
    const bundledConfig = await fs.readFile(getBundledConfigPath(), "utf8");
    await fs.writeFile(userConfigPath, bundledConfig, "utf8");
    return userConfigPath;
  }
}

async function readSenderConfig() {
  const configPath = await ensureSenderConfigExists();
  const bundledConfig = await readBundledSenderConfig();
  const raw = await fs.readFile(configPath, "utf8");
  let senderConfig = normalizeSenderConfig(JSON.parse(raw));

  if (shouldReplaceLegacyDemoConfig(senderConfig)) {
    senderConfig = bundledConfig;
    await fs.writeFile(configPath, `${JSON.stringify(senderConfig, null, 2)}\n`, "utf8");
  }

  return {
    configPath,
    senderConfig
  };
}

async function saveSenderConfig(nextConfig) {
  const configPath = await ensureSenderConfigExists();
  const senderConfig = normalizeSenderConfig(nextConfig);
  await fs.writeFile(configPath, `${JSON.stringify(senderConfig, null, 2)}\n`, "utf8");
  return {
    configPath,
    senderConfig
  };
}

function sanitizeFilenamePart(value, fallback) {
  const normalized = String(value ?? "")
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

  return normalized || fallback;
}

async function writeDocument(filePath, letterData) {
  const document = createLetterDocument(letterData);
  const buffer = await Packer.toBuffer(document);
  await fs.writeFile(filePath, buffer);
}

ipcMain.handle("app:get-initial-data", async () => {
  try {
    const { configPath, senderConfig } = await readSenderConfig();
    const demoConfig = await readBundledSenderConfig();
    return {
      senderConfig,
      demoConfig,
      configPath,
      configError: null
    };
  } catch (error) {
    return {
      senderConfig: null,
      demoConfig: null,
      configPath: getUserConfigPath(),
      configError: `De praktijkconfig kon niet worden geladen: ${error.message}`
    };
  }
});

ipcMain.handle("app:open-config-location", async () => {
  const configPath = await ensureSenderConfigExists();
  shell.showItemInFolder(configPath);
  return { configPath };
});

ipcMain.handle("app:save-config", async (event, nextConfig) => {
  return saveSenderConfig(nextConfig);
});

ipcMain.handle("docx:generate", async (event, formData) => {
  const { senderConfig } = await readSenderConfig();
  const letterData = buildLetterData({ formData, senderConfig });
  const invoicePart = sanitizeFilenamePart(letterData.invoiceNumber, "factuur");
  const customerPart = sanitizeFilenamePart(letterData.customerName, "klant");
  const defaultPath = path.join(
    app.getPath("documents"),
    `14-dagenbrief_${invoicePart}_${customerPart}.docx`
  );
  const browserWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  const result = await dialog.showSaveDialog(browserWindow, {
    title: "Sla de 14-dagenbrief op",
    defaultPath,
    buttonLabel: "Opslaan",
    filters: [
      {
        name: "Word-document",
        extensions: ["docx"]
      }
    ]
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  await writeDocument(result.filePath, letterData);

  return {
    canceled: false,
    filePath: result.filePath
  };
});

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

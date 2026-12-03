// The desktop app's main process (docs/desktop.md): starts the server (server.ts) on 127.0.0.1 with
// the data in the app's data folder, and shows it in a window. The web app is the same as on Cloudflare; what Electron
// adds is what a browser would: back and forward by keyboard, mouse and swipe, links opening in the browser.

import { app, BrowserWindow, dialog, Menu, nativeTheme, shell, type Input } from "electron";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isWindowTheme } from "@score3ly/core";
import { leaveQuestion } from "./leaving.ts";
import { startServer, type RunningServer, type WindowTheme } from "./server.ts";

// The data folder is named after the app, not the package ("desktop").
app.setName("score3ly");

const ICON = join(import.meta.dirname, "web", "icon-cadenza-512.png");

// Cadenza's splash: its icon's light grey tile, until the page paints (docs/desktop.md, "Editions").
const SPLASH = "#dfe1e5";

let server: RunningServer | null = null;
let window: BrowserWindow | null = null;

// Back and forward, which Electron doesn't bind by itself (docs/desktop.md, "Navigation"): Alt+←/→ on Windows and
// Linux, Cmd+[/] and Cmd+←/→ on macOS, and the keyboards' own Back and Forward keys.
function historyKey(input: Input): "back" | "forward" | null {
  if (input.type !== "keyDown") return null;
  if (input.key === "BrowserBack") return "back";
  if (input.key === "BrowserForward") return "forward";
  const mac = process.platform === "darwin";
  const modifier = mac ? input.meta && !input.alt && !input.control : input.alt && !input.meta && !input.control;
  if (!modifier || input.shift) return null;
  if (input.key === "ArrowLeft" || (mac && input.key === "[")) return "back";
  if (input.key === "ArrowRight" || (mac && input.key === "]")) return "forward";
  return null;
}

// The window's frame, drawn by the system, follows the app's theme rather than the system's setting (docs/desktop.md,
// "`main.ts`"): the page says which (POST /api/window/theme), and the last one is kept for the next start, so the
// frame is right at once.
function themeFile(): string {
  return join(app.getPath("userData"), "window-theme.json");
}

function restoreWindowTheme() {
  try {
    const { theme } = JSON.parse(readFileSync(themeFile(), "utf8")) as { theme?: unknown };
    if (isWindowTheme(theme)) nativeTheme.themeSource = theme;
  } catch {
    // First start: the system's setting, until the page says.
  }
}

function setWindowTheme(theme: WindowTheme) {
  nativeTheme.themeSource = theme;
  try {
    writeFileSync(themeFile(), JSON.stringify({ theme }));
  } catch {
    // Not kept: the next start shows the system's setting until the page says.
  }
}

// Reloading and the developer tools, which went with the menu (docs/desktop.md, "`main.ts`"): Ctrl+R or F5 and
// Ctrl+Shift+I or F12 on Windows and Linux; Cmd+R and Cmd+Alt+I on macOS.
function toolKey(input: Input): "reload" | "devtools" | null {
  if (input.type !== "keyDown") return null;
  const mac = process.platform === "darwin";
  const key = input.key.toLowerCase();
  if (input.key === "F5" || (key === "r" && (mac ? input.meta : input.control) && !input.alt && !input.shift)) return "reload";
  if (input.key === "F12" || (key === "i" && (mac ? input.meta && input.alt : input.control && input.shift))) return "devtools";
  return null;
}

function go(direction: "back" | "forward") {
  const history = window?.webContents.navigationHistory;
  if (!history) return;
  if (direction === "back" && history.canGoBack()) history.goBack();
  if (direction === "forward" && history.canGoForward()) history.goForward();
}

// A link to another site: in the system's browser, never in the app's window; anything but http(s) nowhere.
function openOutside(url: string) {
  if (/^https?:/.test(url)) void shell.openExternal(url);
}

// No menu bar (docs/desktop.md): the app has its own header and menu. macOS always has the global menu bar, so there
// it keeps a minimal one: the app's menu (Quit), Edit, which gives text fields copy and paste by keyboard there, and
// Window.
function setMenu() {
  if (process.platform === "darwin") {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" }]));
  } else {
    Menu.setApplicationMenu(null);
  }
}

function createWindow(url: string) {
  window = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 360,
    minHeight: 480,
    title: "score3ly",
    backgroundColor: SPLASH,
    // The cadenza edition's icon (docs/desktop.md, "Editions"): the window's, and the taskbar's on Windows and Linux.
    icon: ICON,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  const origin = new URL(url).origin;

  window.webContents.on("before-input-event", (event, input) => {
    const direction = historyKey(input);
    if (direction) {
      event.preventDefault();
      go(direction);
    }
    const tool = toolKey(input);
    if (tool) {
      event.preventDefault();
      if (tool === "reload") window?.webContents.reload();
      else window?.webContents.toggleDevTools();
    }
  });
  // The mouse's side buttons (Windows, Linux) and a swipe between pages (macOS).
  window.on("app-command", (_, command) => {
    if (command === "browser-backward") go("back");
    if (command === "browser-forward") go("forward");
  });
  window.on("swipe", (_, direction) => {
    if (direction === "right") go("back");
    if (direction === "left") go("forward");
  });

  // Links to other sites (the About page's, the licences) open in the browser, never in the app's window.
  window.webContents.setWindowOpenHandler(({ url: target }) => {
    openOutside(target);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, target) => {
    if (new URL(target).origin !== origin) {
      event.preventDefault();
      openOutside(target);
    }
  });

  // While a stage runs, an import goes on or an edit isn't saved, the page holds back from being left (its `beforeunload`), and Electron would then keep the
  // window open without a word: the app asks instead (leaving.ts). The window's "close" comes before the page's
  // `beforeunload`, so it says whether this is quitting or a reload.
  let closing = false;
  window.on("close", () => (closing = true));
  window.webContents.on("will-prevent-unload", (event) => {
    const question = leaveQuestion(closing);
    closing = false;
    const answer = dialog.showMessageBoxSync(window!, { type: "question", ...question, defaultId: 1, cancelId: 1, noLink: true });
    // Prevented, the page's hold is ignored: the window closes, or the page reloads.
    if (answer === 0) event.preventDefault();
  });

  window.on("closed", () => (window = null));
  void window.loadURL(url);
}

// One instance: a second start shows the first one's window (both would share the database).
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  app.whenReady().then(async () => {
    // macOS takes the dock's icon from the app bundle; running from the repository there is none, so it is set here.
    app.dock?.setIcon(ICON);
    restoreWindowTheme();
    setMenu();
    const here = import.meta.dirname;
    server = await startServer({
      dataDir: app.getPath("userData"),
      webDir: join(here, "web"),
      migrationsDir: join(here, "migrations"),
      host: "desktop",
      openSecretsFile: (path) => void shell.openPath(path),
      setWindowTheme,
      // `npm run desktop -- --dev-providers`: the providers for development offered too (docs/llm.md).
      devProviders: process.argv.includes("--dev-providers"),
    });
    createWindow(server.url);
    // macOS: clicking the dock icon with no window open opens one.
    app.on("activate", () => {
      if (!window && server) createWindow(server.url);
    });
  }).catch((err: unknown) => {
    // A failed start (a migration, a data folder that can't be written) would otherwise leave an app with no window
    // and no message (review E11).
    const detail = err instanceof Error ? (err.stack ?? err.message) : String(err);
    dialog.showErrorBox("score3ly couldn't start", `Its data is in ${app.getPath("userData")}.\n\n${detail}`);
    app.quit();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("will-quit", () => {
    void server?.close();
  });
}

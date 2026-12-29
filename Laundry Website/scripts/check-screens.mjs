// `npm run check:screens`, after `npm run build`: opens the built site at phone, iPad, and laptop sizes, and looks for
// the layout mistakes that have reached customers before. SCREEN-CHECKS.md explains each one.
// It uses the Chrome on this computer. Chrome isn't Safari, so it also looks for styles that Safari reads differently.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const site = path.join(import.meta.dirname, "..");
const built = path.join(site, "out");
const pictures = path.join(site, ".screens");

/** Width, height, and what it stands for. The heights leave out the bars that Safari and Messenger take up. */
const SCREENS = [
  [320, 568, "smallest iPhone"],
  [360, 648, "Android phone"],
  [393, 670, "iPhone"],
  [430, 760, "large iPhone"],
  [768, 954, "iPad mini, upright"],
  [820, 1106, "iPad, upright"],
  [1024, 700, "iPad mini, sideways"],
  [1180, 764, "iPad in Messenger, sideways"],
  [1366, 650, "small laptop"],
  [1366, 954, "iPad Pro, sideways"],
  [1536, 730, "laptop"],
  [1920, 950, "big screen"],
];

const CHROME = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((file) => file && existsSync(file));

const TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

/** Runs inside the page. Returns one sentence for each problem. */
function findProblems() {
  const problems = [];
  const visible = (element) => element.getClientRects().length > 0;
  const name = (element) => {
    const className = (element.getAttribute("class") ?? "").split(" ")[0].replace(/^.*?_+(?=[a-z]+$)/i, "");
    return `${element.closest("section")?.id || "page"}: <${element.localName}${className && ` class="${className}"`}>`;
  };
  const textBox = (element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getBoundingClientRect();
  };

  const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (extra > 0) problems.push(`The page scrolls sideways by ${extra}px`);

  for (const font of document.fonts) {
    if (font.status === "error") problems.push(`The font ${font.family} did not load`);
  }

  // Safari reads these two differently, so they are mistakes even when Chrome draws them right
  for (const element of document.querySelectorAll("body *")) {
    if (!visible(element)) continue;
    const written = element.computedStyleMap();
    const is = (property) => written.get(property)?.toString() ?? "";
    const auto = (property) => is(property) === "auto";

    if (["svg", "img", "video", "canvas", "iframe"].includes(element.localName)) {
      const placed = ["absolute", "fixed"].includes(is("position"));
      const stretched = (size, start, end) => placed && auto(size) && !auto(start) && !auto(end);
      if (stretched("width", "left", "right") || stretched("height", "top", "bottom")) {
        problems.push(`${name(element)} is stretched with inset, but its width or height is auto. Give it both`);
      }
    }

    const percentPadding = ["top", "right", "bottom", "left"].some((side) => is(`padding-${side}`).includes("%"));
    if (!auto("aspect-ratio") && percentPadding && (auto("width") || auto("height"))) {
      problems.push(`${name(element)} mixes aspect-ratio with padding in %. Give it a width and a height`);
    }
  }

  // The washer: a round door, with the water and the pictures exactly inside it
  const door = document.querySelector("#about [class*=door]");
  const water = document.querySelector("#about [class*=wash]");
  const photo = door?.querySelector("img");
  if (!door || !water || !photo) {
    problems.push("about: the washer was not found. If it was renamed, update scripts/check-screens.mjs");
  } else {
    const inside = photo.getBoundingClientRect();
    const drum = water.getBoundingClientRect();
    const ring = parseFloat(getComputedStyle(photo).borderLeftWidth);
    for (const [what, box] of [
      ["door", door.getBoundingClientRect()],
      ["picture", inside],
      ["water", drum],
    ]) {
      const difference = Math.abs(box.width - box.height);
      if (difference > 1) problems.push(`about: the washer's ${what} is not round, by ${difference.toFixed(1)}px`);
    }
    const spill = (drum.width - (inside.width - 2 * ring)) / 2;
    if (spill > 1.5) problems.push(`about: the water is ${spill.toFixed(1)}px too big for the door on each side`);
    if (spill < -3) problems.push(`about: the water is ${(-spill).toFixed(1)}px too small for the door on each side`);
  }

  // The napkins: Safari once made 8 lines where Chrome made 6, so there must be room for a third more lines
  const napkins = [...document.querySelectorAll("#why-us details")];
  if (napkins.length === 0) {
    problems.push("why-us: no napkins were found. If they were renamed, update scripts/check-screens.mjs");
  }
  for (const napkin of napkins) {
    napkin.open = true;
    const words = napkin.querySelector("p");
    const sheet = words.getBoundingClientRect();
    const text = textBox(words);
    const line = parseFloat(getComputedStyle(words).lineHeight);
    const lines = Math.round(text.height / line);
    const spare = 2 * Math.min(text.top - sheet.top, sheet.bottom - text.bottom);
    const needed = Math.ceil(lines / 3) * line;
    if (spare < needed - 1) {
      const title = napkin.querySelector("h3").textContent;
      problems.push(
        `why-us: "${title}" is too full: ${lines} lines, with ${Math.round(spare)}px to spare. It needs ${Math.round(needed)}px`,
      );
    }
    napkin.open = false;
  }
  return problems;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (!CHROME) throw new Error("Chrome was not found. Set CHROME_PATH to its location.");
if (!existsSync(path.join(built, "index.html"))) throw new Error("Run `npm run build` first.");

const server = http.createServer(async (request, response) => {
  const asked = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const file = path.join(built, asked === "/" ? "index.html" : asked);
  try {
    if (!file.startsWith(built + path.sep)) throw new Error("Outside the site");
    const content = await readFile(file);
    response.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(content);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = `http://127.0.0.1:${server.address().port}/`;

const profile = await mkdtemp(path.join(os.tmpdir(), "check-screens-"));
const chrome = spawn(
  CHROME,
  ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "about:blank"],
  { stdio: "ignore" },
);
const closed = new Promise((resolve) => chrome.once("exit", resolve));

let failed = 0;
try {
  // Chrome writes the port it chose into this file
  let port;
  for (let tries = 0; !port && tries < 60; tries++) {
    await wait(250);
    port = (await readFile(path.join(profile, "DevToolsActivePort"), "utf8").catch(() => "")).split("\n")[0];
  }
  if (!port) throw new Error("Chrome did not start.");
  const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = new WebSocket(pages.find((page) => page.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });

  const answers = new Map();
  let loadProblems = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { resolve, reject } = answers.get(message.id);
      answers.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
    if (message.method === "Runtime.exceptionThrown") {
      loadProblems.push(`Error in the page: ${message.params.exceptionDetails.exception?.description ?? "unknown"}`);
    }
    if (message.method === "Network.responseReceived" && message.params.response.status >= 400) {
      loadProblems.push(`Did not load: ${message.params.response.url.replace(address, "/")}`);
    }
  };
  let last = 0;
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      answers.set(++last, { resolve, reject });
      socket.send(JSON.stringify({ id: last, method, params }));
    });
  const run = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };

  await Promise.all(["Page.enable", "Runtime.enable", "Network.enable"].map((method) => send(method)));
  await send("Emulation.setScrollbarsHidden", { hidden: true });
  await rm(pictures, { recursive: true, force: true });
  await mkdir(pictures, { recursive: true });

  for (const [width, height, label] of SCREENS) {
    loadProblems = [];
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 1100 });
    await send("Page.navigate", { url: address });
    await run(`new Promise((done) => {
      const ready = () => document.fonts.ready.then(() => setTimeout(done, 300));
      if (document.readyState === "complete" && location.href !== "about:blank") ready();
      else addEventListener("load", ready);
    })`);
    await run(`document.head.insertAdjacentHTML("beforeend",
      "<style>*, *::before, *::after, ::details-content { transition: none !important }</style>")`);

    const problems = [...(await run(`(${findProblems})()`)), ...loadProblems];
    if (problems.length > 0) failed++;
    console.log(`${problems.length > 0 ? "PROBLEM" : "ok     "}  ${width} x ${height}  ${label}`);
    for (const problem of new Set(problems)) console.log(`           ${problem}`);

    // Pictures of the two parts that broke before, for a person to look at: the washer full, and a napkin open
    for (const [part, prepare] of [
      ["about", `document.querySelector("#about input")?.click()`],
      ["why-us", `document.querySelector("#why-us details")?.setAttribute("open", "")`],
    ]) {
      await run(`${prepare}; document.getElementById("${part}")?.scrollIntoView({ behavior: "instant" })`);
      await wait(350);
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      await writeFile(path.join(pictures, `${width}x${height}-${part}.png`), Buffer.from(data, "base64"));
    }
  }
  await send("Browser.close").catch(() => {});
} finally {
  server.close();
  server.closeAllConnections();
  await Promise.race([closed, wait(3000)]);
  chrome.kill();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
}

console.log(
  failed > 0
    ? `\n${failed} of ${SCREENS.length} sizes have a problem. SCREEN-CHECKS.md says what each one means.`
    : `\nAll ${SCREENS.length} sizes passed. Now look at the pictures in .screens/, then follow SCREEN-CHECKS.md.`,
);
process.exit(failed > 0 ? 1 : 0);

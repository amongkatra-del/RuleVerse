import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8"
};

const server = createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url || "/", "http://127.0.0.1");
    const route = requestUrl.pathname === "/" ? "/index.html" : decodeURIComponent(requestUrl.pathname);
    const filePath = resolve(root, "." + route);
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const body = await readFile(filePath);
    response.writeHead(200, { "Content-Type": mime[extname(filePath)] || "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

let browser;
try {
  await new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(4173, "127.0.0.1", resolveListen);
  });

  browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-gl=angle",
      "--use-angle=swiftshader"
    ]
  });

  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1
  });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => Boolean(window.THREE && window.NIYAMDimensionSystem),
    null,
    { timeout: 30000 }
  );

  assert.equal(await page.title(), "NIYAM: The Hollow Realms");
  await page.locator("#charName").fill("SmokeTester");
  await page.locator("#create").click();
  await page.locator("#startMatch").click();
  await page.locator("#game canvas").waitFor({ state: "visible", timeout: 15000 });
  assert.equal(await page.locator("#hud").evaluate(el => !el.classList.contains("hidden")), true);

  // Every realm must be selectable and update the visible realm label.
  await page.locator("#openDimensions").click();
  for (const [realm, label] of [
    ["NIGHTMARE", "NIGHTMARE REALM"],
    ["REVERSE", "REVERSE REALM"],
    ["ECHO", "ECHO REALM"],
    ["VOID", "VOID REALM"],
    ["NORMAL", "NORMAL REALM"]
  ]) {
    await page.locator('[data-dimension="' + realm + '"]').click();
    assert.equal((await page.locator("#dimensionReadout").textContent()).trim(), label);
    await page.locator("#openDimensions").click();
  }
  await page.locator("#closeDimensions").click();

  // Rule Book: unique IDs, duplicate effects, Unicode names, activate/deactivate.
  await page.locator("#openRule").click();
  await page.locator("#ruleNameInput").fill("छाया जाल");
  await page.locator("#ruleInput").fill("अदृश्य हो जाओ");
  await page.locator("#activateRule").click();
  await page.locator("#openRule").click();
  assert.match(await page.locator("#ruleList").innerText(), /#001/);
  assert.match(await page.locator("#ruleList").innerText(), /छाया जाल/);

  await page.locator("#ruleNameInput").fill("दूसरी छाया");
  await page.locator("#ruleInput").fill("अदृश्य हो जाओ");
  await page.locator("#activateRule").click();
  await page.locator("#openRule").click();
  const ruleText = await page.locator("#ruleList").innerText();
  assert.match(ruleText, /#001/);
  assert.match(ruleText, /#002/);
  assert.match(ruleText, /दूसरी छाया/);

  // Return to lobby and enter again. This previously failed after the first match.
  await page.locator("#toLobby").click();
  assert.equal(await page.locator("#startMatch").isDisabled(), false);
  await page.locator("#startMatch").click();
  assert.equal(await page.locator("#hud").evaluate(el => !el.classList.contains("hidden")), true);

  assert.deepEqual(pageErrors, [], "Browser runtime errors: " + pageErrors.join(" | "));
  console.log("NIYAM browser smoke passed: startup, 5 realms, numbered Rule Book, Unicode, deactivation, and rematch.");
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

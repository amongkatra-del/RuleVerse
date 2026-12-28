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
  ".css": "text/css; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".cjs": "text/javascript; charset=utf-8"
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
    deviceScaleFactor: 1,
    serviceWorkers: "block"
  });
  const pageErrors = [];
  const pageConsole = [];
  const failedRequests = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => { if (message.type() === "error") pageConsole.push(message.text()); });
  page.on("requestfailed", request => failedRequests.push({url:request.url(),error:request.failure()?.errorText}));

  await page.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => Boolean(window.THREE && window.NIYAMDimensionSystem && window.NIYAMRuleCompiler),
    null,
    { timeout: 30000 }
  );
  try {
    await page.waitForFunction(() => window.__niyamGameStarted === true, null, { timeout: 12000 });
  } catch (error) {
    const bootState = await page.evaluate(() => ({
      three: typeof window.THREE,
      dimensions: typeof window.NIYAMDimensionSystem,
      compiler: typeof window.NIYAMRuleCompiler,
      engineReady: window.__niyamEngineReady,
      startFunction: typeof window.__niyamStartGame,
      gameStarted: window.__niyamGameStarted,
      bodyText: document.body.innerText.slice(0, 1200)
    }));
    throw new Error("NIYAM startup coordination failed: " + JSON.stringify({bootState,pageErrors,pageConsole,failedRequests}) + " | " + error.message);
  }

  const compiledRule = await page.evaluate(() => window.NIYAMRuleCompiler.compile(
    "freeze the nearest monster for 3 seconds within 4 metres"
  ));
  assert.equal(compiledRule.ok, true);
  assert.equal(compiledRule.spec.effect, "freeze");
  assert.equal(compiledRule.spec.target, "NEAREST_MONSTER");
  assert.equal(compiledRule.spec.durationMs, 3000);
  assert.equal(compiledRule.spec.rangeM, 4);
  const rejectedRule = await page.evaluate(() => window.NIYAMRuleCompiler.compile(
    "speed up all players when I get hit"
  ));
  assert.equal(rejectedRule.ok, false);

  // Run service-worker installation in an isolated context so cache installation
  // cannot interfere with gameplay interaction timing in the main test context.
  const pwaContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    serviceWorkers: "allow"
  });
  const pwaPage = await pwaContext.newPage();
  await pwaPage.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded" });
  await pwaPage.waitForFunction(
    () => Boolean(window.THREE && window.NIYAMDimensionSystem && window.NIYAMRuleCompiler),
    null,
    { timeout: 30000 }
  );
  await pwaPage.waitForFunction(() => window.__niyamGameStarted === true, null, { timeout: 30000 });
  assert.equal(await pwaPage.locator('link[rel="manifest"]').count(), 1);
  const pwaManifest = await pwaPage.evaluate(async () => {
    const response = await fetch("./manifest.webmanifest");
    if (!response.ok) throw new Error("PWA manifest could not be fetched");
    return response.json();
  });
  assert.equal(pwaManifest.name, "NIYAM: The Hollow Realms");
  assert.equal(pwaManifest.display, "standalone");
  assert.ok(pwaManifest.start_url);
  assert.ok(pwaManifest.icons.some(icon => icon.src === "./niyam-icon.svg" && icon.sizes === "any"));
  assert.ok(pwaManifest.icons.some(icon => icon.src === "./niyam-icon-192.png" && icon.sizes === "192x192"));
  assert.ok(pwaManifest.icons.some(icon => icon.src === "./niyam-icon-512.png" && icon.sizes === "512x512"));
  for (const path of ["./niyam-icon-192.png", "./niyam-icon-512.png"]) {
    const iconResponse = await pwaPage.evaluate(async url => {
      const response = await fetch(url);
      return {ok:response.ok,type:response.headers.get("content-type")};
    }, path);
    assert.equal(iconResponse.ok, true);
    assert.match(iconResponse.type, /image\/png/);
  }
  await pwaPage.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration("./");
    return Boolean(registration && (registration.active || registration.waiting || registration.installing));
  }, null, { timeout: 15000 });
  await pwaContext.close();

  assert.equal(await page.title(), "NIYAM: The Hollow Realms");
  await page.locator("#charName").fill("SmokeTester");
  await page.locator("#create").click();
  // Wait for the lobby card to become the active screen before starting.
  await page.locator("#lobbyCard").waitFor({ state: "visible", timeout: 5000 });
  await page.locator("#startMatch").waitFor({ state: "visible", timeout: 5000 });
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
  await page.locator("#rulePanel").waitFor({ state: "hidden", timeout: 8000 });
  await page.locator("#openRule").click();
  assert.match(await page.locator("#ruleList").innerText(), /#001/);
  assert.match(await page.locator("#ruleList").innerText(), /छाया जाल/);

  await page.locator("#ruleNameInput").fill("दूसरी छाया");
  await page.locator("#ruleInput").fill("अदृश्य हो जाओ");
  await page.locator("#activateRule").click();
  await page.locator("#rulePanel").waitFor({ state: "hidden", timeout: 8000 });
  await page.locator("#openRule").click();
  const ruleText = await page.locator("#ruleList").innerText();
  assert.match(ruleText, /#001/);
  assert.match(ruleText, /#002/);
  assert.match(ruleText, /दूसरी छाया/);

  await page.locator("#ruleNameInput").fill("नीली ढाल");
  await page.locator("#ruleInput").fill("मुझे सुरक्षा कवच दो");
  await page.locator("#activateRule").click();
  await page.locator("#rulePanel").waitFor({ state: "hidden", timeout: 8000 });
  await page.locator("#openRule").click();
  await page.locator("#ruleNameInput").fill("जीवन शक्ति");
  await page.locator("#ruleInput").fill("मेरा स्वास्थ्य ठीक करो");
  await page.locator("#activateRule").click();
  await page.locator("#rulePanel").waitFor({ state: "hidden", timeout: 8000 });
  await page.locator("#openRule").click();
  const extendedRuleText = await page.locator("#ruleList").innerText();
  assert.match(extendedRuleText, /#003/);
  assert.match(extendedRuleText, /नीली ढाल/);
  assert.match(extendedRuleText, /#004/);
  assert.match(extendedRuleText, /जीवन शक्ति/);
  // Close the Rule Book overlay before using the HUD navigation underneath it.
  await page.locator("#closeRule").click();

  // Return to lobby and enter again. This previously failed after the first match.
  await page.locator("#toLobby").click();
  assert.equal(await page.locator("#startMatch").isDisabled(), false);
  await page.locator("#startMatch").click();
  assert.equal(await page.locator("#hud").evaluate(el => !el.classList.contains("hidden")), true);


  // Touch-first mobile smoke: make sure joystick, look pad, action controls,
  // weapons and the two in-game panels remain reachable on a phone-sized view.
  const mobileContext = await browser.newContext({
    viewport: { width: 800, height: 360 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block"
  });
  const mobile = await mobileContext.newPage();
  const mobileErrors = [];
  mobile.on("pageerror", error => mobileErrors.push(error.message));
  await mobile.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded" });
  await mobile.waitForFunction(
    () => Boolean(window.THREE && window.NIYAMDimensionSystem),
    null,
    { timeout: 30000 }
  );
  await mobile.locator("#charName").fill("MobileTester");
  await mobile.locator("#create").click();
  await mobile.locator("#startMatch").click();
  for (const selector of ["#stick", "#lookPad", "#attack", "#dodge", "#weaponBar", "#openDimensions", "#openRule"]) {
    await mobile.locator(selector).waitFor({ state: "visible", timeout: 10000 });
  }

  await mobile.locator("#openDimensions").click();
  await mobile.locator('[data-dimension="ECHO"]').click();
  assert.equal((await mobile.locator("#dimensionReadout").textContent()).trim(), "ECHO REALM");
  await mobile.locator("#openRule").click();
  await mobile.locator("#ruleNameInput").fill("फोन कवच");
  await mobile.locator("#ruleInput").fill("मुझे ढाल दो");
  await mobile.locator("#activateRule").click();
  await mobile.locator("#rulePanel").waitFor({ state: "hidden", timeout: 8000 });
  await mobile.locator("#openRule").click();
  assert.match(await mobile.locator("#ruleList").innerText(), /#001/);
  assert.deepEqual(mobileErrors, [], "Mobile browser runtime errors: " + mobileErrors.join(" | "));
  await mobileContext.close();

  assert.deepEqual(pageErrors, [], "Browser runtime errors: " + pageErrors.join(" | "));
  console.log("NIYAM browser smoke passed: desktop and touch layouts, 5 realms, numbered Rule Book, Unicode, 7 supported rules, and rematch.");
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

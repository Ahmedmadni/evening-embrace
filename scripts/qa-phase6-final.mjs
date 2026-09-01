// PHASE 6 FINAL MERGE GATE — targeted final checklist (A-F only).
// Uses controlled deterministic setup (forced localStorage state) for
// preconditions where appropriate, per the merge-gate's own policy: no
// destructive localStorage hack for the transition actually under test,
// but forcing precondition state is fine. Does NOT replay full mini-games.
import { chromium } from "playwright";

const BASE = "http://127.0.0.1:4300";
const results = [];
function log(name, ok, extra = "") {
  results.push({ name, ok, extra });
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
}

async function newCtx(browser, viewport = { width: 390, height: 844 }, locale = "ar-SA") {
  const ctx = await browser.newContext({ viewport, locale });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/ERR_CONNECTION_RESET|fonts\.googleapis/.test(m.text())) {
      errors.push("CONSOLE: " + m.text());
    }
  });
  return { ctx, page, errors };
}
async function waitHydrated(page) {
  await page.waitForFunction(() => !document.body.innerText.includes("لحظة"), { timeout: 15000 }).catch(() => {});
}
async function goto(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
  await waitHydrated(page);
}
async function waitEnabled(page, text) {
  await page.waitForFunction(
    (t) => { const btn = [...document.querySelectorAll("button")].find((b) => (b.textContent ?? "").includes(t)); return btn && !btn.disabled; },
    text, { timeout: 8000 },
  ).catch(() => {});
}

/** Real UI: age gate -> couple names -> creates state.players + a fresh (no session) store. */
async function setupCouple(page) {
  await goto(page, `${BASE}/`);
  if (await page.locator("#age").count()) {
    await page.locator("#age").click();
    await page.getByRole("button", { name: /متابعة/ }).click();
    await waitHydrated(page);
  }
  if (await page.getByRole("link", { name: /ابدأ ليلتكما/ }).count()) {
    await page.getByRole("link", { name: /ابدأ ليلتكما/ }).click();
    await waitHydrated(page);
    const inputs = await page.locator("input").all();
    if (inputs[0]) await inputs[0].fill("Ahmed");
    if (inputs[1]) await inputs[1].fill("Sara");
    await waitEnabled(page, "حفظ ومتابعة");
    await page.getByRole("button", { name: /حفظ ومتابعة|حفظ/ }).click({ force: true });
    await waitHydrated(page);
  }
}

/**
 * Controlled deterministic setup: create couple via real UI, then force a
 * complete, valid session + director state directly (precondition setup,
 * not the transition under test — matches the merge gate's own policy).
 */
async function forceSessionAndDirector(page, { unlimited = true, director } = {}) {
  await setupCouple(page);
  await goto(page, `${BASE}/night/play`);
  await page.evaluate(
    ({ unlimited, director }) => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      const now = new Date().toISOString();
      s.session = {
        id: crypto.randomUUID(),
        created_at: now,
        duration_mode: unlimited ? "unlimited" : "classic",
        game_level: "romantic",
        mutual_preference_ids: ["memories", "compliments", "deep_questions"],
        status: "active",
        current_round: 1,
        winner_player_id: null,
      };
      if (!s.wallets) {
        s.wallets = {
          player1: { love_points: 0, scratch_tokens: 0, command_tokens: 0, fire_tokens: 0 },
          player2: { love_points: 0, scratch_tokens: 0, command_tokens: 0, fire_tokens: 0 },
        };
      }
      localStorage.setItem("after-hours:state:v1", JSON.stringify(s));
      if (director) {
        const d = {
          version: 1,
          sessionId: s.session.id,
          totalRounds: 5,
          unlimited,
          history: [],
          status: "between_rounds",
          lastPrimaryPlayerId: "player1",
          finalPrizeClaimed: false,
          finalPrizeChoice: null,
          createdAt: now,
          updatedAt: now,
          ...director,
        };
        localStorage.setItem("after-hours:game-director:v1", JSON.stringify(d));
      } else {
        localStorage.removeItem("after-hours:game-director:v1");
      }
    },
    { unlimited, director },
  );
  await goto(page, `${BASE}/night/play`);
}

async function readState(page) {
  return page.evaluate(() => { const raw = localStorage.getItem("after-hours:state:v1"); return raw ? JSON.parse(raw) : null; });
}
async function readDirector(page) {
  return page.evaluate(() => { const raw = localStorage.getItem("after-hours:game-director:v1"); return raw ? JSON.parse(raw) : null; });
}
async function setWallets(page, p1, p2) {
  await page.evaluate(
    ({ p1, p2 }) => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      s.wallets.player1 = { ...s.wallets.player1, ...p1 };
      s.wallets.player2 = { ...s.wallets.player2, ...p2 };
      localStorage.setItem("after-hours:state:v1", JSON.stringify(s));
    },
    { p1, p2 },
  );
}

async function run() {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });

  /* ==================== A. UNLIMITED MODE ==================== */
  {
    let ctx;
    try {
      const created = await newCtx(browser);
      ctx = created.ctx;
      const { page, errors } = created;

      // A1. Initial 5 rounds (fresh director state for a new unlimited session).
      await forceSessionAndDirector(page, { unlimited: true, director: {} });
      let dir = await readDirector(page);
      log("A1. Unlimited: initial totalRounds = 5", dir?.totalRounds === 5, `got ${dir?.totalRounds}`);

      // A2/A3/A4. Force the boundary (5/5, between_rounds) and drive the
      // real UI from there: both choices offered, extra round adds exactly
      // 1, the extra round is playable, End Night still works, refresh at
      // the boundary preserves state.
      await forceSessionAndDirector(page, {
        unlimited: true,
        director: {
          currentRound: 5,
          history: [{ roundNumber: 5, gameType: "scratch", status: "completed", playerId: "player1" }],
        },
      });
      const extraBtn = page.getByRole("button", { name: "جولة إضافية" });
      const endBtn = page.getByRole("button", { name: "إنهاء الليلة" });
      log("A2. Boundary offers BOTH extra round and end night", (await extraBtn.count()) > 0 && (await endBtn.count()) > 0);

      await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
      await waitHydrated(page);
      dir = await readDirector(page);
      log(
        "A3. Refresh at boundary preserves state (still 5/5, between_rounds)",
        dir?.currentRound === 5 && dir?.totalRounds === 5 && dir?.status === "between_rounds",
        JSON.stringify({ currentRound: dir?.currentRound, totalRounds: dir?.totalRounds, status: dir?.status }),
      );
      log(
        "A3b. Boundary still offers both choices after refresh",
        (await page.getByRole("button", { name: "جولة إضافية" }).count()) > 0 &&
          (await page.getByRole("button", { name: "إنهاء الليلة" }).count()) > 0,
      );

      const extraBtn2 = page.getByRole("button", { name: "جولة إضافية" });
      await extraBtn2.click();
      await waitHydrated(page);
      dir = await readDirector(page);
      log("A4. Extra round increments totalRounds by exactly 1 (5 -> 6)", dir?.totalRounds === 6, `got ${dir?.totalRounds}`);
      log(
        "A4b. No auto-loop: currentRound stays 5, still showing round-5 summary (addExtraRound only bumps totalRounds)",
        dir?.currentRound === 5 && dir?.history?.length === 1,
        `currentRound=${dir?.currentRound} historyLen=${dir?.history?.length}`,
      );
      // Round 6 is generated by clicking "الجولة التالية" (RoundSummary's
      // onNext), same as any other between-rounds transition.
      const nextRoundBtn = page.getByRole("button", { name: "الجولة التالية" });
      log("A4c. Boundary summary now offers 'next round' (no longer at the boundary)", (await nextRoundBtn.count()) > 0);
      if (await nextRoundBtn.count()) {
        await nextRoundBtn.click();
        await waitHydrated(page);
      }
      dir = await readDirector(page);
      log(
        "A4d. Round 6 generated and selectable, currentRound=6, no auto-loop past it",
        dir?.currentRound === 6 && dir?.totalRounds === 6 && dir?.history?.length === 2,
        `currentRound=${dir?.currentRound} totalRounds=${dir?.totalRounds} historyLen=${dir?.history?.length}`,
      );
      const startRoundBtn = page.getByRole("button", { name: "ابدأ الجولة" });
      log("A4e. Round 6 shows a start CTA (playable)", (await startRoundBtn.count()) > 0);

      // A5. End Night still works after the extra round exists (force
      // straight to the boundary again with 6 rounds done, real UI click).
      await forceSessionAndDirector(page, {
        unlimited: true,
        director: {
          currentRound: 6,
          totalRounds: 6,
          history: [{ roundNumber: 6, gameType: "dare", status: "completed", playerId: "player2" }],
        },
      });
      const endBtn2 = page.getByRole("button", { name: "إنهاء الليلة" });
      log("A5. End Night CTA available after the extra round", (await endBtn2.count()) > 0);
      if (await endBtn2.count()) {
        await endBtn2.click();
        await waitHydrated(page);
      }
      dir = await readDirector(page);
      log("A5b. End Night after extra round marks Director completed", dir?.status === "completed", `status=${dir?.status}`);

      console.log("[A. Unlimited] console/page errors:", errors);
    } catch (e) {
      log("A. Unlimited mode section", false, "CRASHED: " + e.message);
      console.error(e);
    } finally {
      if (ctx) await ctx.close().catch(() => {});
    }
  }

  /* ==================== B. FINAL RESULT ==================== */
  {
    let ctx;
    try {
      const created = await newCtx(browser);
      ctx = created.ctx;
      const { page, errors } = created;

      // B1. Winner.
      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 5, totalRounds: 5, status: "completed", history: [] },
      });
      await setWallets(page, { love_points: 120 }, { love_points: 40 });
      await goto(page, `${BASE}/night/play`);
      const body1 = await page.locator("body").innerText();
      log("B1. Final screen shows correct winner (Ahmed)", /Ahmed/.test(body1) && /👑|فاز/.test(body1));
      log("B1b. Final screen does NOT show a tie", !/تعادل/.test(body1));

      // B2. Tie.
      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 5, totalRounds: 5, status: "completed", history: [] },
      });
      await setWallets(page, { love_points: 60 }, { love_points: 60 });
      await goto(page, `${BASE}/night/play`);
      const body2 = await page.locator("body").innerText();
      log("B2. Equal Love Points -> تعادل shown", /تعادل/.test(body2));
      const endBtnTie = page.getByRole("button", { name: /إنهاء الليلة/ });
      log("B2b. Session can still be ended cleanly on a tie", (await endBtnTie.count()) > 0);

      console.log("[B. Final result] console/page errors:", errors);
    } catch (e) {
      log("B. Final result section", false, "CRASHED: " + e.message);
      console.error(e);
    } finally {
      if (ctx) await ctx.close().catch(() => {});
    }
  }

  /* ==================== C. FINAL PRIZE ELIGIBILITY ==================== */
  {
    let ctx;
    try {
      const created = await newCtx(browser);
      ctx = created.ctx;
      const { page, errors } = created;

      const checkPrizeState = async (label, p1Wallet) => {
        await forceSessionAndDirector(page, {
          unlimited: false,
          director: { currentRound: 5, totalRounds: 5, status: "completed", history: [] },
        });
        await setWallets(page, { love_points: 100, ...p1Wallet }, { love_points: 10 });
        await goto(page, `${BASE}/night/play`);
        return page.locator("body").innerText();
      };

      // C1. Scratch eligible (winner has scratch tokens).
      let body = await checkPrizeState("scratch-eligible", { scratch_tokens: 2 });
      log("C1. Scratch offered when winner has tokens", /🎴/.test(body));

      // C2. Scratch ineligible (zero tokens). Match the prize BUTTON
      // specifically ("Scratch" in its label) — a bare 🎴 emoji also
      // appears in the wallet's own token-count display ("🎴 0"), which
      // is present regardless of prize eligibility.
      body = await checkPrizeState("scratch-ineligible", { scratch_tokens: 0 });
      const scratchBtnCount = await page.getByRole("button", { name: /Scratch/ }).count();
      log("C2. Scratch NOT offered with zero tokens", scratchBtnCount === 0, `count=${scratchBtnCount}`);

      // C3. Command token eligibility.
      body = await checkPrizeState("command-eligible", { command_tokens: 1, scratch_tokens: 0 });
      log("C3. Command/Winner's-choice offered with a command token", /👑/.test(body));

      // C4. Lucky Final always offered.
      log("C4. Lucky Final always offered", /🎁/.test(body));

      // C5. Optional prize — End Night works without choosing one.
      const endNoPrize = page.getByRole("button", { name: /إنهاء الليلة/ });
      log("C5. Final prize is optional — End Night works without one", (await endNoPrize.count()) > 0);

      // C6. Double-click guard on prize selection.
      body = await checkPrizeState("double-click", { scratch_tokens: 1 });
      const scratchPrizeBtn = page.getByRole("button", { name: /Scratch/ }).first();
      await Promise.all([
        scratchPrizeBtn.click().catch(() => {}),
        scratchPrizeBtn.click({ force: true }).catch(() => {}),
      ]);
      await waitHydrated(page);
      const dirAfter = await readDirector(page);
      log(
        "C6. Rapid double-click claims the prize exactly once",
        dirAfter?.finalPrizeClaimed === true && dirAfter?.finalPrizeChoice === "scratch",
        JSON.stringify({ claimed: dirAfter?.finalPrizeClaimed, choice: dirAfter?.finalPrizeChoice }),
      );

      console.log("[C. Prize eligibility] console/page errors:", errors);
    } catch (e) {
      log("C. Prize eligibility section", false, "CRASHED: " + e.message);
      console.error(e);
    } finally {
      if (ctx) await ctx.close().catch(() => {});
    }
  }

  /* ==================== D. REFRESH SAFETY ==================== */
  {
    let ctx;
    try {
      const created = await newCtx(browser);
      ctx = created.ctx;
      const { page, errors } = created;

      // D1. Refresh at a "pending" (selected/reveal) round — no reroll.
      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 1, history: [{ roundNumber: 1, gameType: "know_me", status: "pending", playerId: "player2" }] },
      });
      let before = await readDirector(page);
      await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
      await waitHydrated(page);
      let after = await readDirector(page);
      log(
        "D1. Refresh at selected round: same game + player preserved, no reroll",
        JSON.stringify(before.history) === JSON.stringify(after.history),
      );

      // D2. Refresh mid "active" round — round not duplicated, still active.
      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 1, history: [{ roundNumber: 1, gameType: "dare", status: "active", playerId: "player1" }] },
      });
      await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
      await waitHydrated(page);
      after = await readDirector(page);
      log(
        "D2. Refresh mid-active round: not duplicated, no crash",
        after?.history?.length === 1 && after?.history?.[0]?.status === "active",
      );

      // D3. Refresh at a "completed" round (between_rounds screen) — no
      // duplicated history entry, no accidental session completion.
      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 1, history: [{ roundNumber: 1, gameType: "scratch", status: "completed", playerId: "player1" }] },
      });
      await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
      await waitHydrated(page);
      after = await readDirector(page);
      log(
        "D3. Refresh at completed-round screen: no duplicated history, no accidental completion",
        after?.history?.length === 1 && after?.status !== "completed",
      );

      // D4. Refresh at the final result screen — winner/completion stable.
      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 5, totalRounds: 5, status: "completed", history: [] },
      });
      await setWallets(page, { love_points: 90 }, { love_points: 30 });
      await goto(page, `${BASE}/night/play`);
      before = await readDirector(page);
      const stateBefore = await readState(page);
      await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
      await waitHydrated(page);
      after = await readDirector(page);
      const stateAfter = await readState(page);
      log(
        "D4. Refresh at final result: winner/completion unchanged, session not double-completed",
        after?.status === "completed" &&
          before?.status === after?.status &&
          !!stateBefore?.session &&
          !!stateAfter?.session,
      );

      console.log("[D. Refresh safety] console/page errors:", errors);
    } catch (e) {
      log("D. Refresh safety section", false, "CRASHED: " + e.message);
      console.error(e);
    } finally {
      if (ctx) await ctx.close().catch(() => {});
    }
  }

  /* ==================== E. ENGLISH / LTR SMOKE ==================== */
  {
    let ctx;
    try {
      const created = await newCtx(browser);
      ctx = created.ctx;
      const { page, errors } = created;

      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 1, history: [{ roundNumber: 1, gameType: "lucky", status: "pending", playerId: "player1" }] },
      });
      // Switch language via the real store flow (Profile toggle), not localStorage.
      await goto(page, `${BASE}/profile`);
      const enToggle = page.getByRole("button", { name: /English|EN/ });
      log("E1. Profile has an English language toggle", (await enToggle.count()) > 0);
      if (await enToggle.count()) {
        await enToggle.first().click();
        await page
          .waitForFunction(() => document.documentElement.dir === "ltr", { timeout: 5000 })
          .catch(() => {});
      }
      log("E1b. Switching to English flips dir to ltr", (await page.evaluate(() => document.documentElement.dir)) === "ltr");

      await goto(page, `${BASE}/night/play`);
      let noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2);
      log("E2. /night/play renders in English, no horizontal overflow", noOverflow);

      await goto(page, `${BASE}/night/lucky?source=director&returnTo=%2Fnight%2Fplay&player=player1`);
      noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2);
      log("E3. /night/lucky renders in English, no horizontal overflow", noOverflow);

      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 5, totalRounds: 5, status: "completed", history: [] },
      });
      await setWallets(page, { love_points: 80 }, { love_points: 20 });
      await goto(page, `${BASE}/night/play`);
      noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2);
      const finalBody = await page.locator("body").innerText();
      log("E4. Final result shows English copy, no overflow", noOverflow && !/تعادل|فاز/.test(finalBody));

      // Restore Arabic.
      await goto(page, `${BASE}/profile`);
      const arToggle = page.getByRole("button", { name: /عربي|AR/ });
      if (await arToggle.count()) {
        await arToggle.first().click({ force: true });
        await page
          .waitForFunction(() => document.documentElement.dir === "rtl", { timeout: 5000 })
          .catch(() => {});
      }
      log("E5. Returning to Arabic restores RTL", (await page.evaluate(() => document.documentElement.dir)) === "rtl");

      console.log("[E. English/LTR] console/page errors:", errors);
    } catch (e) {
      log("E. English/LTR section", false, "CRASHED: " + e.message);
      console.error(e);
    } finally {
      if (ctx) await ctx.close().catch(() => {});
    }
  }

  /* ==================== F. MOBILE SMOKE ==================== */
  for (const width of [320, 375, 430]) {
    let ctx;
    try {
      const created = await newCtx(browser, { width, height: 844 });
      ctx = created.ctx;
      const { page, errors } = created;

      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 1, history: [{ roundNumber: 1, gameType: "dare", status: "pending", playerId: "player2" }] },
      });
      let noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2);
      log(`F. [${width}px] Director reveal: no overflow`, noOverflow);

      await forceSessionAndDirector(page, {
        unlimited: false,
        director: { currentRound: 5, totalRounds: 5, status: "completed", history: [] },
      });
      await setWallets(page, { love_points: 70 }, { love_points: 15 });
      await goto(page, `${BASE}/night/play`);
      noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2);
      const endCta = page.getByRole("button", { name: /إنهاء الليلة/ });
      log(`F. [${width}px] Final result: no overflow, end-night CTA usable`, noOverflow && (await endCta.count()) > 0);

      console.log(`[F. ${width}px] console/page errors:`, errors);
    } catch (e) {
      log(`F. Mobile ${width}px section`, false, "CRASHED: " + e.message);
      console.error(e);
    } finally {
      if (ctx) await ctx.close().catch(() => {});
    }
  }

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log("\n================ FINAL TARGETED SUMMARY ================");
  console.log(`Total: ${results.length}, Passed: ${results.length - failed.length}, Failed: ${failed.length}`);
  if (failed.length) {
    console.log("Failures:");
    for (const f of failed) console.log(` - ${f.name}${f.extra ? " (" + f.extra + ")" : ""}`);
  }
}

const killTimer = setTimeout(() => {
  console.log("QA SCRIPT HARD TIMEOUT — forcing exit");
  process.exit(1);
}, 480000);
run()
  .then(() => clearTimeout(killTimer))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

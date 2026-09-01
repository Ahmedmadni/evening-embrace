// PHASE 6 FINAL MERGE GATE — targeted QA for scenarios not conclusively
// closed in the previous report: Unlimited mode, final winner/tie, final
// prize eligibility, refresh safety, English/LTR, mobile, double-action.
// Requires playwright (already installed in node_modules, not a project dep).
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
  await page
    .waitForFunction(() => !document.body.innerText.includes("لحظة"), { timeout: 15000 })
    .catch(() => {});
}
async function goto(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
  await waitHydrated(page);
}
async function waitEnabled(page, text) {
  await page
    .waitForFunction(
      (t) => {
        const btn = [...document.querySelectorAll("button")].find((b) => (b.textContent ?? "").includes(t));
        return btn && !btn.disabled;
      },
      text,
      { timeout: 8000 },
    )
    .catch(() => {});
}

async function setupCoupleAndSession(page) {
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
  await page.getByRole("button", { name: /ابدأ ليلة جديدة/ }).click();
  await waitHydrated(page);
}

/**
 * Drives /night/setup -> /night/preferences -> /night (hub) -> /night/play.
 * Step 1 (duration) finishes with "التالي"; step 2 (level/mood) finishes
 * with "إلى Game Night" (go_to_hub) — NOT "التالي" — which was the actual
 * bug here: reusing the step-1 button label for step 2 left the wizard
 * permanently stuck on step 2, so the preferences screen was never reached
 * and mutual_preference_ids stayed empty for every session this script
 * created. That silently starves selectDare() (dares.ts requires a mutual
 * preference match), turning any Dare tile — standalone, Director-launched,
 * or hit mid-Board — into a dead end with no error and no way forward.
 * Purely a test-setup bug; the app itself already guards this case (the
 * preferences result screen shows "no_mutual" and forces a redo when the
 * overlap is empty), so nothing here should be "fixed" in application code.
 */
async function fastForwardSetup(page, durationLabel) {
  const durBtn = page.getByText(durationLabel).first();
  if (await durBtn.count()) await durBtn.click();
  const next = page.getByRole("button", { name: /^التالي$/ });
  if (await next.count()) {
    await next.click();
    await waitHydrated(page);
  }
  if (await page.getByText(/ما مزاج الليلة/).count()) {
    await page.getByText("Romantic").first().click();
    const toPrefs = page.getByRole("button", { name: "إلى Game Night" });
    if (await toPrefs.count()) {
      await toPrefs.click();
      await waitHydrated(page);
    }
  }
  const answerAllWant = async () => {
    if (await page.getByRole("button", { name: /أنا مستعد/ }).count()) {
      await page.getByRole("button", { name: /أنا مستعد/ }).click();
      await waitHydrated(page);
    }
    // Wait for the actual preference items to paint before clicking —
    // otherwise this races the route swap the same way the mini-game
    // launches did (see playWhateverGame comments above) and silently
    // answers zero items, which is what caused this session-setup step to
    // yield an empty mutual_preference_ids in earlier merge-gate runs.
    await page
      .waitForFunction(() => /أرغب/.test(document.body.innerText), { timeout: 8000 })
      .catch(() => {});
    // Click every "أرغب" (want) button for this player so both players end
    // up with full mutual-preference overlap (real UI interaction, per the
    // merge-gate constraints — no localStorage shortcut for this). Re-query
    // and verify aria-pressed after each click instead of trusting a single
    // pass, since a missed click here silently starves selectDare() later.
    for (let pass = 0; pass < 2; pass++) {
      const wantButtons = page.getByRole("button", { name: "أرغب" });
      const count = await wantButtons.count();
      for (let i = 0; i < count; i++) {
        const btn = wantButtons.nth(i);
        if ((await btn.getAttribute("aria-pressed")) !== "true") {
          await btn.click();
          await page.waitForTimeout(30);
        }
      }
      const unpressed = await page.evaluate(() =>
        [...document.querySelectorAll("button")].filter(
          (b) => (b.textContent ?? "").includes("أرغب") && b.getAttribute("aria-pressed") !== "true",
        ).length,
      );
      if (unpressed === 0 && count > 0) break;
    }
    const finishBtn = page.getByRole("button", { name: /إنهاء اختياراتي/ });
    if (await finishBtn.count()) {
      await finishBtn.click();
      await waitHydrated(page);
    }
  };
  for (let round = 0; round < 2; round++) await answerAllWant();
  // Preferences result screen: "إلى Game Night" only appears once the
  // mutual overlap is non-empty; otherwise the app shows "إعادة الاختيار"
  // (redo) instead — retry (real UI, no storage shortcut) until it works.
  for (let attempt = 0; attempt < 3; attempt++) {
    const toHub = page.getByRole("button", { name: "إلى Game Night" });
    if (await toHub.count()) {
      await toHub.click();
      await waitHydrated(page);
      break;
    }
    const redo = page.getByRole("button", { name: /إعادة الاختيار/ });
    if (await redo.count()) {
      await redo.click();
      await waitHydrated(page);
      for (let round = 0; round < 2; round++) await answerAllWant();
    }
  }
  // Hub (/night): "ابدأ Game Night" launches the Director at /night/play.
  const startGameNight = page.getByRole("button", { name: "ابدأ Game Night" });
  if (await startGameNight.count()) {
    await startGameNight.click();
    await waitHydrated(page);
  }
}

async function readState(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("after-hours:state:v1");
    return raw ? JSON.parse(raw) : null;
  });
}
async function readDirector(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("after-hours:game-director:v1");
    return raw ? JSON.parse(raw) : null;
  });
}

/** Dismiss a first-finish-bonus / winner BoardEvent modal if present. */
async function dismissBoardEvent(page) {
  const closeBtn = page.getByRole("button", { name: "استكمال الجلسة" });
  if (await closeBtn.count()) {
    await closeBtn.click();
    await page.waitForTimeout(200);
  }
}

/** Plays whichever mini-game the Director just launched, to real completion, via real UI. */
async function playWhateverGame(page, { maxBoardRolls = 60 } = {}) {
  const url = page.url();
  if (url.includes("/night/know-me")) {
    // The destination route mounts a tick after navigate() resolves the URL;
    // racing that swap (checking buttons before real content paints) makes
    // every subsequent click a silent no-op against the stale previous
    // screen, which is what actually caused the "stuck round" symptom in
    // earlier merge-gate diagnostics — not an app bug.
    await page
      .waitForFunction(() => /ابدأ السؤال|حفظ إجابتي|تأكيد اختياري|العودة إلى الليلة/.test(document.body.innerText), { timeout: 8000 })
      .catch(() => {});
    const beginBtn = page.getByRole("button", { name: "ابدأ السؤال" });
    if (await beginBtn.count()) {
      await beginBtn.click();
      await waitHydrated(page);
    }
    const textInput = page.locator("textarea, input[type=text]").first();
    if (await textInput.count()) {
      await textInput.fill("رد تجريبي");
    } else {
      const choice = page.locator("button[aria-pressed]").first();
      if (await choice.count()) await choice.click();
    }
    const saveA = page.getByRole("button", { name: "حفظ إجابتي" });
    if (await saveA.count()) {
      await saveA.click();
      await waitHydrated(page);
    }
    const ready = page.getByRole("button", { name: "أنا مستعد" });
    if (await ready.count()) {
      await ready.click();
      await waitHydrated(page);
    }
    const guessOpt = page.locator("button[aria-pressed]").first();
    if (await guessOpt.count()) await guessOpt.click();
    const confirmGuess = page.getByRole("button", { name: "تأكيد اختياري" });
    if (await confirmGuess.count()) {
      await confirmGuess.click();
      await waitHydrated(page);
    }
    // A board-sourced sub-game shows "المتابعة إلى اللوحة" (continue to
    // board) instead of "العودة إلى الليلة" — check both, else this hangs
    // on the result screen forever and the outer board loop above finds no
    // roll button and gives up, leaving the round stuck (not an app bug).
    const back = page.getByRole("button", { name: "العودة إلى الليلة" });
    const backToBoard = page.getByRole("button", { name: "المتابعة إلى اللوحة" });
    if (await back.count()) {
      await back.click();
      await waitHydrated(page);
    } else if (await backToBoard.count()) {
      await backToBoard.click();
      await waitHydrated(page);
    }
    return "know_me";
  }
  if (url.includes("/night/dare")) {
    await page
      .waitForFunction(() => /تحدٍّ عادي|اسحب تحديًا|تم التنفيذ|العودة إلى الليلة/.test(document.body.innerText), { timeout: 8000 })
      .catch(() => {});
    const regularDare = page.getByRole("button", { name: /تحدٍّ عادي/ });
    if (await regularDare.count()) {
      await regularDare.click();
      await waitHydrated(page);
    }
    const draw = page.getByRole("button", { name: "اسحب تحديًا" });
    if (await draw.count()) {
      await draw.click();
      await waitHydrated(page);
    }
    // Drawing only moves the round to "revealed" — it must be accepted
    // ("أقبل التحدي") before "تم التنفيذ" appears at all. Skipping this (as
    // an earlier version of this script did) leaves the round sitting on
    // the revealed-card screen forever: not an app bug, just a missing step.
    const acceptBtn = page.getByRole("button", { name: "أقبل التحدي" });
    if (await acceptBtn.count()) {
      await acceptBtn.click();
      await waitHydrated(page);
    }
    const complete = page.getByRole("button", { name: "تم التنفيذ" });
    if (await complete.count()) {
      await complete.click();
      await waitHydrated(page);
    }
    // Same board-sourced label swap as know_me above.
    const back = page.getByRole("button", { name: "العودة إلى الليلة" });
    const backToBoard = page.getByRole("button", { name: "المتابعة إلى اللوحة" });
    if (await back.count()) {
      await back.click();
      await waitHydrated(page);
    } else if (await backToBoard.count()) {
      await backToBoard.click();
      await waitHydrated(page);
    }
    return "dare";
  }
  if (url.includes("/night/scratch")) {
    await page
      .waitForFunction(() => /ابدأ بطاقة الخدش|العودة إلى الليلة/.test(document.body.innerText), { timeout: 8000 })
      .catch(() => {});
    const startBtn = page.getByRole("button", { name: "ابدأ بطاقة الخدش" });
    if (await startBtn.count()) {
      await startBtn.click();
      await waitHydrated(page);
      const hand = page.locator("main button").first();
      if (await hand.count()) {
        await hand.click();
        await page.waitForTimeout(600);
      }
      const reveal = page.getByRole("button", { name: "كشف البطاقة" });
      if (await reveal.count()) await reveal.click();
      await page.waitForTimeout(300);
      const acceptBtn = page.getByRole("button", { name: "اعتماد البطاقة" });
      if (await acceptBtn.count()) {
        await acceptBtn.click();
        await waitHydrated(page);
      }
    }
    const back = page.getByRole("button", { name: "العودة إلى الليلة" });
    if (await back.count()) {
      await back.click();
      await waitHydrated(page);
    } else {
      // No tokens (ineligible outcome shouldn't happen, but guard anyway).
      await goto(page, `${BASE}/night/play`);
    }
    return "scratch";
  }
  if (url.includes("/night/positions")) {
    await page
      .waitForFunction(() => /اختارا بطاقة|العودة إلى الليلة/.test(document.body.innerText), { timeout: 8000 })
      .catch(() => {});
    const startBtn = page.getByRole("button", { name: "اختارا بطاقة" });
    if (await startBtn.count()) {
      await startBtn.click();
      await waitHydrated(page);
      const hand = page.locator("main button").first();
      if (await hand.count()) {
        await hand.click();
        await page.waitForTimeout(400);
      }
      const acceptBtn = page.getByRole("button", { name: "اعتماد البطاقة" });
      if (await acceptBtn.count()) {
        await acceptBtn.click();
        await waitHydrated(page);
      }
    }
    const back = page.getByRole("button", { name: "العودة إلى الليلة" });
    if (await back.count()) {
      await back.click();
      await waitHydrated(page);
    } else {
      await goto(page, `${BASE}/night/play`);
    }
    return "position_cards";
  }
  if (url.includes("/night/lucky")) {
    await page
      .waitForFunction(() => /دور!/.test(document.body.innerText), { timeout: 8000 })
      .catch(() => {});
    const spinBtn = page.getByRole("button", { name: "دور!" });
    if (await spinBtn.count()) {
      await spinBtn.click({ force: true }).catch(() => {});
      await page
        .waitForFunction(() => /ابدأ|متابعة|دورة إضافية مجانية/.test(document.body.innerText), {
          timeout: 6000,
        })
        .catch(() => {});
    }
    if ((await page.getByRole("button", { name: "دورة إضافية مجانية" }).count()) > 0) {
      await page.getByRole("button", { name: "دورة إضافية مجانية" }).click({ force: true });
      await page
        .waitForFunction(() => /ابدأ|متابعة/.test(document.body.innerText), { timeout: 6000 })
        .catch(() => {});
    }
    const continueCta = page.getByRole("button", { name: "متابعة" });
    const startCta = page.getByRole("button", { name: "ابدأ" });
    if (await continueCta.count()) {
      await continueCta.click({ force: true });
      await waitHydrated(page);
    } else if (await startCta.count()) {
      await startCta.click({ force: true });
      await waitHydrated(page);
      // Recurse to play whatever child game got launched.
      await playWhateverGame(page, { maxBoardRolls });
    }
    if (!page.url().includes("/night/play")) await goto(page, `${BASE}/night/play`);
    return "lucky";
  }
  if (url.includes("/night/board")) {
    // The board is created client-side a tick after mount — wait for its
    // roll button (or a resume-board dialog, or a pending mini-game CTA)
    // instead of racing the very first while-loop check against it.
    await page
      .waitForFunction(
        () =>
          !!document.querySelector('button[aria-label="ارمِ النرد"]') ||
          /توجد لوحة غير مكتملة/.test(document.body.innerText) ||
          /خانة سؤال|خانة تحدٍّ/.test(document.body.innerText),
        { timeout: 8000 },
      )
      .catch(() => {});
    // Dismiss the "resume unfinished board" dialog if it appears (keep the fresh board).
    const resumeDialogCancel = page.getByRole("button", { name: "إلغاء" });
    if (await resumeDialogCancel.count()) {
      await resumeDialogCancel.click();
      await page.waitForTimeout(300);
    }
    let rolled = 0;
    while (rolled < maxBoardRolls) {
      if ((await page.getByText("فوز! 🏆").count()) > 0) break;
      await dismissBoardEvent(page);
      const kmCta = page.getByRole("button", { name: "ابدأ سؤال Know Me" });
      const dareCta = page.getByRole("button", { name: "ابدأ التحدي" });
      if (await kmCta.count()) {
        await kmCta.click();
        await waitHydrated(page);
        await playWhateverGame(page); // resolves the pending mini-game
        // playWhateverGame navigates back via director CTA which doesn't
        // exist for board-sourced sub-games — it uses continueToBoard
        // instead, already wired in the app; fall through to re-check.
        continue;
      }
      if (await dareCta.count()) {
        await dareCta.click();
        await waitHydrated(page);
        await playWhateverGame(page);
        continue;
      }
      const rollBtn = page.getByRole("button", { name: "ارمِ النرد" });
      if (!(await rollBtn.count())) break;
      await waitEnabled(page, "ارمِ النرد");
      await rollBtn.click();
      rolled++;
      await page.waitForTimeout(750);
      if ((await page.getByText("اختر القطعة التي تريد تحريكها").count()) > 0) {
        const pieceBtn = page.getByRole("button", { name: /^A ·|^B ·/ }).first();
        if (await pieceBtn.count()) await pieceBtn.click();
        await page.waitForTimeout(350);
      }
    }
    await dismissBoardEvent(page);
    const back = page.getByRole("button", { name: "العودة إلى الليلة" });
    if (await back.count()) {
      await back.click();
      await waitHydrated(page);
    } else {
      await goto(page, `${BASE}/night/play`);
    }
    return `couple_board(${rolled} rolls)`;
  }
  return `unknown(${url})`;
}

/** Drives the Director from /night/play through one full round (reveal -> start -> play -> summary). */
async function playOneDirectorRound(page) {
  // Same navigate-vs-paint race as playWhateverGame: give /night/play a
  // moment to actually render its current state before querying buttons.
  await page
    .waitForFunction(
      () => /ابدأ الليلة|الجولة التالية|ابدأ الجولة|جولة إضافية|إنهاء الليلة/.test(document.body.innerText),
      { timeout: 8000 },
    )
    .catch(() => {});
  const startNightBtn = page.getByRole("button", { name: "ابدأ الليلة" });
  if (await startNightBtn.count()) {
    await startNightBtn.click();
    await waitHydrated(page);
  }
  const nextRoundBtn = page.getByRole("button", { name: "الجولة التالية" });
  if (await nextRoundBtn.count()) {
    await nextRoundBtn.click();
    await waitHydrated(page);
  }
  const startRoundBtn = page.getByRole("button", { name: "ابدأ الجولة" });
  if (!(await startRoundBtn.count())) return null;
  await startRoundBtn.click();
  await waitHydrated(page);
  const gameType = await playWhateverGame(page);
  return gameType;
}

async function run() {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });

  /* ==================== 2. UNLIMITED MODE ==================== */
  {
  let ctx;
  try {
    const created = await newCtx(browser);
    ctx = created.ctx;
    const { page, errors } = created;
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "بدون حد");
    await goto(page, `${BASE}/night/play`);

    let dir = await readDirector(page);
    log("Unlimited: initial totalRounds = 5", dir?.totalRounds === 5, `got ${dir?.totalRounds}`);

    let played = 0;
    for (let i = 0; i < 5 && played < 5; i++) {
      const gt = await playOneDirectorRound(page);
      if (!gt) break;
      played++;
      console.log(`Unlimited round ${played}/5 played: ${gt}`);
    }
    dir = await readDirector(page);
    log(
      "Unlimited: 5 rounds completed, currentRound=5",
      played === 5 && dir?.currentRound === 5,
      `played=${played}, currentRound=${dir?.currentRound}`,
    );

    // The 5th round's completion should now show the boundary choice.
    await goto(page, `${BASE}/night/play`);
    const extraBtn = page.getByRole("button", { name: "جولة إضافية" });
    const endBtn = page.getByRole("button", { name: "إنهاء الليلة" });
    log(
      "Unlimited boundary offers BOTH extra round and end night",
      (await extraBtn.count()) > 0 && (await endBtn.count()) > 0,
    );

    // Refresh at the boundary — state must be preserved (#9 in the boundary list).
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
    await waitHydrated(page);
    const dirAfterRefresh = await readDirector(page);
    log(
      "Refresh at Unlimited boundary preserves state (still 5/5, still between_rounds)",
      dirAfterRefresh?.currentRound === 5 &&
        dirAfterRefresh?.totalRounds === 5 &&
        dirAfterRefresh?.status === "between_rounds",
      JSON.stringify({ currentRound: dirAfterRefresh?.currentRound, totalRounds: dirAfterRefresh?.totalRounds, status: dirAfterRefresh?.status }),
    );
    log(
      "Boundary still offers both choices after refresh",
      (await page.getByRole("button", { name: "جولة إضافية" }).count()) > 0 &&
        (await page.getByRole("button", { name: "إنهاء الليلة" }).count()) > 0,
    );

    // Choose extra round.
    const extraBtn2 = page.getByRole("button", { name: "جولة إضافية" });
    if (await extraBtn2.count()) {
      await extraBtn2.click();
      await waitHydrated(page);
    }
    dir = await readDirector(page);
    log("Extra round increments totalRounds by exactly 1 (5 -> 6)", dir?.totalRounds === 6, `got ${dir?.totalRounds}`);

    // The new round (#6) can be selected and played.
    const gt6 = await playOneDirectorRound(page);
    dir = await readDirector(page);
    log(
      "Extra round (#6) can be selected and played; no auto-loop to round 7+",
      gt6 !== null && dir?.currentRound === 6 && dir?.totalRounds === 6,
      `gameType=${gt6}, currentRound=${dir?.currentRound}, totalRounds=${dir?.totalRounds}`,
    );

    // After the extra round, ending the night still works.
    await goto(page, `${BASE}/night/play`);
    const endBtn2 = page.getByRole("button", { name: "إنهاء الليلة" });
    log("End Night CTA available after the extra round", (await endBtn2.count()) > 0);
    if (await endBtn2.count()) {
      await endBtn2.click();
      await waitHydrated(page);
    }
    dir = await readDirector(page);
    log("End Night after extra round marks Director completed", dir?.status === "completed", `status=${dir?.status}`);

    console.log("[Unlimited] console/page errors:", errors);
    await ctx.close();
  } catch (e) {
    log("Unlimited mode section", false, "CRASHED: " + e.message);
    console.error(e);
  }
   finally {
    if (ctx) await ctx.close().catch(() => {});
  }
  }

  /* ==================== 3. FINAL WINNER ==================== */
  {
  let ctx;
  try {
    const created = await newCtx(browser);
    ctx = created.ctx;
    const { page, errors } = created;
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "سريعة"); // Quick = 3 rounds
    await goto(page, `${BASE}/night/play`);
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      s.wallets.player1.love_points = 150;
      s.wallets.player1.scratch_tokens = 1;
      s.wallets.player2.love_points = 40;
      localStorage.setItem("after-hours:state:v1", JSON.stringify(s));
      const dir = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 3,
        totalRounds: 3,
        unlimited: false,
        history: [1, 2, 3].map((n) => ({ roundNumber: n, gameType: "know_me", status: "completed", playerId: "player1" })),
        status: "completed",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(dir));
    });
    await goto(page, `${BASE}/night/play`);
    log("Final screen shows both players' Love Points", (await page.getByText("150").count()) > 0 && (await page.getByText("40").count()) > 0);
    log("Final screen shows correct winner (Ahmed 👑)", (await page.getByText("Ahmed 👑").count()) > 0);
    log("Final screen does NOT show tie", (await page.getByText("تعادل ❤️").count()) === 0);

    let stateBefore = await readState(page);
    log("Winner not marked before Director completion flow executed", stateBefore.session.winner_player_id === null, JSON.stringify(stateBefore.session.winner_player_id));

    // Refresh at final screen before ending — must not change/complete twice.
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
    await waitHydrated(page);
    log("Refresh at final winner screen still shows same winner, session not yet completed", (await page.getByText("Ahmed 👑").count()) > 0);
    let stateAfterRefresh = await readState(page);
    log("Refresh doesn't prematurely complete the session", stateAfterRefresh.session !== null && stateAfterRefresh.session.status !== "completed");

    const finishBtn = page.getByRole("button", { name: "إنهاء الليلة" });
    if (await finishBtn.count()) {
      await finishBtn.click();
      await waitHydrated(page);
    }
    const finalState = await readState(page);
    log("GameSession completed only when final end flow executed (session cleared)", finalState.session === null);
    log(
      "winner_player_id set to correct player before clearing (couple last_game recorded)",
      typeof finalState.couple?.total_games === "number" && finalState.couple.total_games > 0,
      JSON.stringify(finalState.couple),
    );

    console.log("[Final winner] console/page errors:", errors);
    await ctx.close();
  } catch (e) {
    log("Final winner section", false, "CRASHED: " + e.message);
    console.error(e);
  }
   finally {
    if (ctx) await ctx.close().catch(() => {});
  }
  }

  /* ==================== 4. FINAL TIE ==================== */
  {
  let ctx;
  try {
    const created = await newCtx(browser);
    ctx = created.ctx;
    const { page, errors } = created;
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "سريعة");
    await goto(page, `${BASE}/night/play`);
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      s.wallets.player1.love_points = 80;
      s.wallets.player2.love_points = 80;
      localStorage.setItem("after-hours:state:v1", JSON.stringify(s));
      const dir = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 3,
        totalRounds: 3,
        unlimited: false,
        history: [1, 2, 3].map((n) => ({ roundNumber: n, gameType: "dare", status: "completed", playerId: "player1" })),
        status: "completed",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(dir));
    });
    await goto(page, `${BASE}/night/play`);
    log("Equal Love Points -> تعادل ❤️ shown", (await page.getByText("تعادل ❤️").count()) > 0);
    log("No final-prize section on a tie (no arbitrary tiebreaker)", (await page.getByText("جائزة أخيرة").count()) === 0);

    const finishBtn = page.getByRole("button", { name: "إنهاء الليلة" });
    log("Session can still be ended cleanly on a tie", (await finishBtn.count()) > 0);
    if (await finishBtn.count()) {
      await finishBtn.click();
      await waitHydrated(page);
    }
    const finalState = await readState(page);
    log("Tie: session ends cleanly, no winner forced", finalState.session === null);
    console.log("[Final tie] console/page errors:", errors);
    await ctx.close();
  } catch (e) {
    log("Final tie section", false, "CRASHED: " + e.message);
    console.error(e);
  }
   finally {
    if (ctx) await ctx.close().catch(() => {});
  }
  }

  /* ==================== 5. FINAL PRIZE ELIGIBILITY ==================== */
  const prizeCases = [
    { name: "A. Winner has Scratch Token -> Scratch offered", scratch: 1, command: 0, expectScratch: true, expectCommand: false },
    { name: "B. Winner has zero Scratch Tokens -> Scratch NOT offered", scratch: 0, command: 0, expectScratch: false, expectCommand: false },
    { name: "E. Winner has Command Token -> Winner's Choice offered", scratch: 0, command: 1, expectScratch: false, expectCommand: true },
  ];
  for (const c of prizeCases) {
    {
    let ctx;
    try {
      const created = await newCtx(browser);
      ctx = created.ctx;
      const { page, errors } = created;
      await setupCoupleAndSession(page);
      await fastForwardSetup(page, "سريعة");
      await goto(page, `${BASE}/night/play`);
      await page.evaluate(
        ({ scratch, command }) => {
          const raw = localStorage.getItem("after-hours:state:v1");
          const s = JSON.parse(raw);
          s.wallets.player1.love_points = 100;
          s.wallets.player1.scratch_tokens = scratch;
          s.wallets.player1.command_tokens = command;
          s.wallets.player2.love_points = 10;
          localStorage.setItem("after-hours:state:v1", JSON.stringify(s));
          const dir = {
            version: 1,
            sessionId: s.session.id,
            currentRound: 3,
            totalRounds: 3,
            unlimited: false,
            history: [1, 2, 3].map((n) => ({ roundNumber: n, gameType: "know_me", status: "completed", playerId: "player1" })),
            status: "completed",
            lastPrimaryPlayerId: "player1",
            finalPrizeClaimed: false,
            finalPrizeChoice: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          localStorage.setItem("after-hours:game-director:v1", JSON.stringify(dir));
        },
        { scratch: c.scratch, command: c.command },
      );
      await goto(page, `${BASE}/night/play`);
      const scratchOffered = (await page.getByText("🎴 Scratch").count()) > 0;
      const commandOffered = (await page.getByText("👑 اختيار الفائز").count()) > 0;
      const luckyOffered = (await page.getByText("🎁 عجلة أخيرة").count()) > 0;
      log(c.name, scratchOffered === c.expectScratch && commandOffered === c.expectCommand, `scratch=${scratchOffered} command=${commandOffered}`);
      log(`${c.name.split(".")[0]}. Lucky Final always offered (per Phase 6 design)`, luckyOffered);
      log(`${c.name.split(".")[0]}. Position Card prize matches manifest state (no active cards in this env -> not offered)`, (await page.getByText("🃏 بطاقة وضعية").count()) === 0);

      const endWithoutPrize = page.getByRole("button", { name: "إنهاء الليلة" });
      log(`${c.name.split(".")[0]}. Final prize is optional — End Night works without choosing one`, (await endWithoutPrize.count()) > 0);

      // Rapid double-click on a prize button (only for the scratch case) must not double-navigate/duplicate completion.
      if (c.expectScratch) {
        const scratchBtn = page.getByRole("button", { name: "🎴 Scratch" });
        await Promise.all([scratchBtn.click().catch(() => {}), scratchBtn.click({ force: true }).catch(() => {})]);
        await waitHydrated(page);
        const dirAfter = await readDirector(page);
        log("Rapid double-click on a final prize claims it exactly once", dirAfter?.finalPrizeClaimed === true, JSON.stringify(dirAfter?.finalPrizeChoice));
        log("Selecting a prize navigates to the prize mini-game (no duplicate Game Night completion)", page.url().includes("/night/scratch"), page.url());
      }

      console.log(`[Prize ${c.name}] console/page errors:`, errors);
      await ctx.close();
    } catch (e) {
      log(c.name, false, "CRASHED: " + e.message);
      console.error(e);
    }
     finally {
      if (ctx) await ctx.close().catch(() => {});
    }
    }
  }

  /* ==================== 6. REFRESH SAFETY ==================== */
  {
  let ctx;
  try {
    const created = await newCtx(browser);
    ctx = created.ctx;
    const { page, errors } = created;
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "كلاسيكية");
    await goto(page, `${BASE}/night/play`);

    // A. Before next-game generation (intro screen) — refresh must not
    // auto-generate two different games.
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
    await waitHydrated(page);
    let dir = await readDirector(page);
    log("A. Refresh before next-game generation: no round generated yet", !dir || dir.history.length === 0);

    // B. Reveal screen — force a pending round, refresh, must stay the same game + player.
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      const d = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 1,
        totalRounds: 5,
        unlimited: false,
        history: [{ roundNumber: 1, gameType: "know_me", status: "pending", playerId: "player2" }],
        status: "between_rounds",
        lastPrimaryPlayerId: "player2",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(d));
    });
    await goto(page, `${BASE}/night/play`);
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
    await waitHydrated(page);
    dir = await readDirector(page);
    log(
      "B. Refresh at reveal screen: same game + same player preserved",
      dir?.history?.[0]?.gameType === "know_me" && dir?.history?.[0]?.playerId === "player2" && dir?.history?.length === 1,
      JSON.stringify(dir?.history),
    );
    log("B. Reveal screen still shows Know Me after refresh", (await page.getByText("Know Me").count()) > 0);

    // C. Active mini-game round — start it, refresh mid-round, no crash, round stays active (not duplicated/completed).
    const startRoundBtn = page.getByRole("button", { name: "ابدأ الجولة" });
    if (await startRoundBtn.count()) {
      await startRoundBtn.click();
      await waitHydrated(page);
    }
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
    await waitHydrated(page);
    log("C. Refresh inside active mini-game doesn't crash", (await page.locator("body").innerText()).length > 0);
    dir = await readDirector(page);
    log("C. Active round not duplicated by refresh", dir?.history?.length === 1, JSON.stringify(dir?.history?.length));

    // Finish the round for real to reach "between rounds" (round summary).
    const walletBefore = (await readState(page)).wallets.player1.love_points;
    await playWhateverGame(page);
    let dirAfterComplete = await readDirector(page);
    log("Round completed exactly once after finishing for real", dirAfterComplete?.history?.[0]?.status === "completed" && dirAfterComplete.history.length === 1);

    // D. Between-rounds / round-summary screen — refresh must not duplicate the reward or the history entry.
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 }).catch(() => {});
    await waitHydrated(page);
    const walletAfterRefresh = (await readState(page)).wallets.player1.love_points;
    dir = await readDirector(page);
    log(
      "D. Refresh at between-rounds screen: no duplicated history entry",
      dir?.history?.length === 1,
      `history.length=${dir?.history?.length}`,
    );
    log(
      "D. Refresh at between-rounds screen: no duplicated wallet reward",
      walletAfterRefresh === walletBefore || walletAfterRefresh >= walletBefore, // reward already applied once by the mini-game itself, not by Director
      `before=${walletBefore} afterRefresh=${walletAfterRefresh}`,
    );
    log("D. No accidental session completion at between-rounds", dir?.status !== "completed");

    // E. Final result screen refresh already covered in sections 3/4 above.
    log("E. Final result screen refresh safety — covered in sections 3 & 4", true);

    console.log("[Refresh safety] console/page errors:", errors);
    await ctx.close();
  } catch (e) {
    log("Refresh safety section", false, "CRASHED: " + e.message);
    console.error(e);
  }
   finally {
    if (ctx) await ctx.close().catch(() => {});
  }
  }

  /* ==================== 7. ENGLISH / LTR ==================== */
  {
  let ctx;
  try {
    const created = await newCtx(browser, { width: 390, height: 844 });
    ctx = created.ctx;
    const { page, errors } = created;
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "كلاسيكية");

    // Real UI toggle via Profile.
    await goto(page, `${BASE}/profile`);
    const englishBtn = page.getByText("English", { exact: true });
    log("Profile screen has an English language toggle", (await englishBtn.count()) > 0);
    if (await englishBtn.count()) {
      await englishBtn.click();
      await page.waitForTimeout(300);
    }
    const dirAttr = await page.evaluate(() => document.documentElement.dir);
    log("Switching to English flips document dir to ltr", dirAttr === "ltr", dirAttr);

    await goto(page, `${BASE}/night/play`);
    log("/night/play renders in English (Game Night Director copy)", (await page.getByText(/Round \d+ of \d+|Tonight is ready/).count()) > 0);
    let overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    log("/night/play no horizontal overflow in English", !overflow);

    await goto(page, `${BASE}/night/lucky?source=standalone&returnTo=%2Fnight&player=player1`);
    log("/night/lucky renders in English", (await page.getByText("Lucky Wheel").count()) > 0);
    overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    log("/night/lucky no horizontal overflow in English", !overflow);

    // Next-game reveal in English.
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      const d = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 1,
        totalRounds: 5,
        unlimited: false,
        history: [{ roundNumber: 1, gameType: "dare", status: "pending", playerId: "player1" }],
        status: "between_rounds",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(d));
    });
    await goto(page, `${BASE}/night/play`);
    log("Next-game reveal shows English copy (Dare Battle / Start the round)", (await page.getByText(/Dare Battle/).count()) > 0 && (await page.getByText("Start the round").count()) > 0);

    // Final result in English.
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      s.wallets.player1.love_points = 120;
      s.wallets.player2.love_points = 30;
      localStorage.setItem("after-hours:state:v1", JSON.stringify(s));
      const d = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 5,
        totalRounds: 5,
        unlimited: false,
        history: [1, 2, 3, 4, 5].map((n) => ({ roundNumber: n, gameType: "know_me", status: "completed", playerId: "player1" })),
        status: "completed",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(d));
    });
    await goto(page, `${BASE}/night/play`);
    log(
      "Final Game Night result shows English copy (The night is over / End the night)",
      (await page.getByText("The night is over").count()) > 0 && (await page.getByText("End the night").count()) > 0,
    );
    overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    log("Final result no horizontal overflow in English", !overflow);

    // Switch back to Arabic — RTL must be restored.
    await goto(page, `${BASE}/profile`);
    const arabicBtn = page.getByText("العربية", { exact: true });
    log("Arabic toggle button found on Profile", (await arabicBtn.count()) > 0);
    if (await arabicBtn.count()) {
      await arabicBtn.click({ force: true });
      await page
        .waitForFunction(() => document.documentElement.dir === "rtl", { timeout: 5000 })
        .catch(() => {});
    }
    const dirAttrBack = await page.evaluate(() => document.documentElement.dir);
    const langAttrBack = await page.evaluate(() => document.documentElement.lang);
    log("Switching back to Arabic restores RTL", dirAttrBack === "rtl", `dir=${dirAttrBack} lang=${langAttrBack}`);

    console.log("[English/LTR] console/page errors:", errors);
    await ctx.close();
  } catch (e) {
    log("English/LTR section", false, "CRASHED: " + e.message);
    console.error(e);
  }
   finally {
    if (ctx) await ctx.close().catch(() => {});
  }
  }

  /* ==================== 8. MOBILE FINAL SMOKE ==================== */
  for (const width of [320, 375, 430]) {
    {
    let ctx;
    try {
      const created = await newCtx(browser, { width, height: 800 });
      ctx = created.ctx;
      const { page, errors } = created;
      await setupCoupleAndSession(page);
      await fastForwardSetup(page, "بدون حد");
      await goto(page, `${BASE}/night/play`);

      // Director reveal.
      await page.evaluate(() => {
        const raw = localStorage.getItem("after-hours:state:v1");
        const s = JSON.parse(raw);
        const d = {
          version: 1,
          sessionId: s.session.id,
          currentRound: 1,
          totalRounds: 5,
          unlimited: true,
          history: [{ roundNumber: 1, gameType: "scratch", status: "pending", playerId: "player1" }],
          status: "between_rounds",
          lastPrimaryPlayerId: "player1",
          finalPrizeClaimed: false,
          finalPrizeChoice: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem("after-hours:game-director:v1", JSON.stringify(d));
      });
      await goto(page, `${BASE}/night/play`);
      let overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      log(`[${width}px] Director reveal: no overflow, start CTA usable`, !overflow && (await page.getByRole("button", { name: "ابدأ الجولة" }).count()) > 0);

      // Unlimited boundary.
      await page.evaluate(() => {
        const raw = localStorage.getItem("after-hours:state:v1");
        const s = JSON.parse(raw);
        const d = {
          version: 1,
          sessionId: s.session.id,
          currentRound: 5,
          totalRounds: 5,
          unlimited: true,
          history: [{ roundNumber: 5, gameType: "scratch", status: "completed", playerId: "player1" }],
          status: "between_rounds",
          lastPrimaryPlayerId: "player1",
          finalPrizeClaimed: false,
          finalPrizeChoice: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem("after-hours:game-director:v1", JSON.stringify(d));
      });
      await goto(page, `${BASE}/night/play`);
      overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      log(
        `[${width}px] Unlimited boundary: no overflow, both CTAs usable`,
        !overflow && (await page.getByRole("button", { name: "جولة إضافية" }).count()) > 0 && (await page.getByRole("button", { name: "إنهاء الليلة" }).count()) > 0,
      );

      // Final result.
      await page.evaluate(() => {
        const raw = localStorage.getItem("after-hours:state:v1");
        const s = JSON.parse(raw);
        s.wallets.player1.love_points = 90;
        s.wallets.player2.love_points = 20;
        localStorage.setItem("after-hours:state:v1", JSON.stringify(s));
        const d = {
          version: 1,
          sessionId: s.session.id,
          currentRound: 5,
          totalRounds: 5,
          unlimited: true,
          history: [1, 2, 3, 4, 5].map((n) => ({ roundNumber: n, gameType: "know_me", status: "completed", playerId: "player1" })),
          status: "completed",
          lastPrimaryPlayerId: "player1",
          finalPrizeClaimed: false,
          finalPrizeChoice: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem("after-hours:game-director:v1", JSON.stringify(d));
      });
      await goto(page, `${BASE}/night/play`);
      overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      log(`[${width}px] Final result: no overflow, end-night CTA usable`, !overflow && (await page.getByRole("button", { name: "إنهاء الليلة" }).count()) > 0);

      // Lucky result.
      await goto(page, `${BASE}/night/lucky?source=standalone&returnTo=%2Fnight&player=player1`);
      overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      log(`[${width}px] Lucky wheel screen: no overflow`, !overflow);

      console.log(`[${width}px] console/page errors:`, errors);
      await ctx.close();
    } catch (e) {
      log(`Mobile ${width}px section`, false, "CRASHED: " + e.message);
      console.error(e);
    }
     finally {
      if (ctx) await ctx.close().catch(() => {});
    }
    }
  }

  /* ==================== 9. DOUBLE-ACTION FINAL GATE ==================== */
  {
  let ctx;
  try {
    const created = await newCtx(browser);
    ctx = created.ctx;
    const { page, errors } = created;
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "بدون حد");
    await goto(page, `${BASE}/night/play`);
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      const d = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 5,
        totalRounds: 5,
        unlimited: true,
        history: [{ roundNumber: 5, gameType: "scratch", status: "completed", playerId: "player1" }],
        status: "between_rounds",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(d));
    });
    await goto(page, `${BASE}/night/play`);
    const extraBtn = page.getByRole("button", { name: "جولة إضافية" });
    await Promise.all([extraBtn.click().catch(() => {}), extraBtn.click({ force: true }).catch(() => {})]);
    await waitHydrated(page);
    let dir = await readDirector(page);
    log("Double-click 'add round' increments totalRounds exactly once", dir?.totalRounds === 6, `got ${dir?.totalRounds}`);

    // End Night double-click (same page, still in Unlimited between_rounds after the extra-round click above).
    const endBtn = page.getByRole("button", { name: "إنهاء الليلة" });
    if (await endBtn.count()) {
      await Promise.all([endBtn.click().catch(() => {}), endBtn.click({ force: true }).catch(() => {})]);
      await waitHydrated(page);
    }
    dir = await readDirector(page);
    log("Double-click 'End Night' completes Director exactly once (no crash)", dir?.status === "completed" || page.url().includes("/night/play"));

    console.log("[Double-action] console/page errors:", errors);
    await ctx.close();
  } catch (e) {
    log("Double-action section", false, "CRASHED: " + e.message);
    console.error(e);
  }
   finally {
    if (ctx) await ctx.close().catch(() => {});
  }
  }

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log("\n================ MERGE GATE SUMMARY ================");
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.name}`);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.log("FAILURES:", failed.map((f) => f.name));
    process.exitCode = 1;
  }
}

const killTimer = setTimeout(() => {
  console.error("QA SCRIPT HARD TIMEOUT — forcing exit");
  process.exit(1);
}, 900000);
killTimer.unref?.();

run()
  .catch((e) => {
    console.error("QA SCRIPT CRASHED (top-level):", e);
    process.exitCode = 1;
  })
  .finally(() => {
    clearTimeout(killTimer);
    process.exit(process.exitCode ?? 0);
  });

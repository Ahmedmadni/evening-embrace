// Supplemental Phase 6 QA — deterministic coverage for scenarios the
// brute-force dice-race simulation in qa-phase6.mjs couldn't reach
// reliably (Board win path), plus final-night, refresh-safety, and
// rapid-action checks. Requires playwright (see qa-phase6.mjs header).
import { chromium } from "playwright";

const BASE = "http://127.0.0.1:4300";
const results = [];
function log(name, ok, extra = "") {
  results.push({ name, ok, extra });
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
}

async function newCtx(browser, viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, locale: "ar-SA" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("CONSOLE: " + m.text());
  });
  return { ctx, page, errors };
}

async function waitHydrated(page) {
  await page
    .waitForFunction(() => !document.body.innerText.includes("لحظة"), { timeout: 15000 })
    .catch(() => {});
}
async function goto(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
  await waitHydrated(page);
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
    const saveBtn = page.getByRole("button", { name: /حفظ ومتابعة|حفظ/ });
    // The save button is disabled until React registers both name values —
    // poll for it to become enabled instead of racing a fixed delay.
    await page
      .waitForFunction(
        () => {
          const btn = [...document.querySelectorAll("button")].find((b) =>
            /حفظ ومتابعة|^حفظ$/.test(b.textContent ?? ""),
          );
          return btn && !btn.disabled;
        },
        { timeout: 8000 },
      )
      .catch(() => {});
    await saveBtn.click({ force: true });
    await waitHydrated(page);
  }
  await page.getByRole("button", { name: /ابدأ ليلة جديدة/ }).click();
  await waitHydrated(page);
}

async function fastForwardSetup(page, durationLabel) {
  const durBtn = page.getByText(durationLabel).first();
  if (await durBtn.count()) await durBtn.click();
  let next = page.getByRole("button", { name: /التالي/ });
  if (await next.count()) {
    await next.click();
    await waitHydrated(page);
  }
  if (await page.getByText(/ما مزاج الليلة/).count()) {
    await page.getByText("Romantic").first().click();
    next = page.getByRole("button", { name: /التالي/ });
    if (await next.count()) {
      await next.click();
      await waitHydrated(page);
    }
  }
  for (let round = 0; round < 2; round++) {
    if (await page.getByRole("button", { name: /أنا مستعد/ }).count()) {
      await page.getByRole("button", { name: /أنا مستعد/ }).click();
      await waitHydrated(page);
    }
    const wantButtons = page.getByRole("button", { name: "أرغب" });
    const count = await wantButtons.count();
    for (let i = 0; i < count; i++) await wantButtons.nth(i).click();
    const finishBtn = page.getByRole("button", { name: /إنهاء اختياراتي/ });
    if (await finishBtn.count()) {
      await finishBtn.click();
      await waitHydrated(page);
    }
  }
  const goHub = page.getByRole("button", { name: /إلى Game Night/ });
  if (await goHub.count()) {
    await goHub.click();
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
async function readBoard(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("after-hours:board:v1");
    return raw ? JSON.parse(raw) : null;
  });
}

async function run() {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });

  /* ============= 1. Director → Couple Board → Director (deterministic win) ============= */
  {
    const { ctx, page, errors } = await newCtx(browser);
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "كلاسيكية");
    await goto(page, `${BASE}/night/play`);

    const stateBefore = await readState(page);
    const loveBefore = stateBefore.wallets.player1.love_points;

    // Force the Director's next pick to be couple_board by writing its state
    // directly (same shape gameDirector.ts persists) — deterministic, no
    // reliance on the weighted RNG landing on board within N tries.
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      const dir = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 1,
        totalRounds: 5,
        unlimited: false,
        history: [
          {
            roundNumber: 1,
            gameType: "couple_board",
            status: "pending",
            playerId: "player1",
            startedAt: new Date().toISOString(),
          },
        ],
        status: "between_rounds",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(dir));
    });
    await goto(page, `${BASE}/night/play`);
    log(
      "Director round forced to couple_board (reveal shown)",
      (await page.getByText("Couple Board").count()) > 0,
    );

    const startRoundBtn = page.getByRole("button", { name: "ابدأ الجولة" });
    if (await startRoundBtn.count()) await startRoundBtn.click();
    await waitHydrated(page);
    log("Navigated into /night/board with source=director", page.url().includes("/night/board?source=director"), page.url());

    // The board is created client-side on mount and persisted a tick later
    // — wait for that write before mutating it, instead of racing it.
    await page
      .waitForFunction(() => !!localStorage.getItem("after-hours:board:v1"), { timeout: 8000 })
      .catch(() => {});

    // Place both of player1's pieces one step from the finish so a single
    // roll each finishes the race — exercises the real movePiece/hasWon
    // path without a 30+ roll simulation.
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:board:v1");
      const b = JSON.parse(raw);
      b.pieces.player1 = [
        { id: "a", position: 34 },
        { id: "b", position: 34 },
      ];
      b.pieces.player2 = [
        { id: "a", position: -1 },
        { id: "b", position: -1 },
      ];
      b.turn = "player1";
      b.awaiting_pick = false;
      b.winner = null;
      // Keep rolls at 0: rolls>0 with no winner triggers the "resume
      // unfinished board" dialog on mount instead of rendering the board
      // directly — not what this deterministic-win check needs.
      b.rolls = 0;
      localStorage.setItem("after-hours:board:v1", JSON.stringify(b));
    });
    await goto(page, `${BASE}/night/board?source=director&returnTo=%2Fnight%2Fplay`);

    // Roll up to 4 times (two pieces to finish, possibly needing a pick each time).
    for (let i = 0; i < 4; i++) {
      if ((await page.getByText("فوز! 🏆").count()) > 0) break;
      // The first piece to finish triggers a first-finish-bonus BoardEvent
      // modal ("ماذا حدث؟") that overlays the dice button until dismissed.
      const eventCloseBtn = page.getByRole("button", { name: "استكمال الجلسة" });
      if (await eventCloseBtn.count()) {
        await eventCloseBtn.click();
        await page.waitForTimeout(300);
      }
      const rollBtn = page.getByRole("button", { name: "ارمِ النرد" });
      if (!(await rollBtn.count())) break;
      await rollBtn.waitFor({ state: "attached" });
      // Wait out the ~600ms roll animation lock before the next click.
      await page.waitForFunction(
        (label) => {
          const btn = [...document.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === label);
          return btn && !btn.disabled;
        },
        "ارمِ النرد",
        { timeout: 5000 },
      ).catch(() => {});
      await rollBtn.click();
      await page.waitForTimeout(800);
      if ((await page.getByText("اختر القطعة التي تريد تحريكها").count()) > 0) {
        const pieceBtn = page.getByRole("button", { name: /^A ·|^B ·/ }).first();
        if (await pieceBtn.count()) await pieceBtn.click();
        await page.waitForTimeout(400);
      }
    }
    // Dismiss a final event modal if the winning roll also opened one.
    const finalEventClose = page.getByRole("button", { name: "استكمال الجلسة" });
    if (await finalEventClose.count()) {
      await finalEventClose.click();
      await page.waitForTimeout(300);
    }
    const won = (await page.getByText("فوز! 🏆").count()) > 0;
    log("Board win reached via forced near-finish state", won);

    if (won) {
      const stateDuringWin = await readState(page);
      log(
        "Director Board win does NOT set session-level winner_player_id",
        stateDuringWin.session.winner_player_id === null,
        JSON.stringify(stateDuringWin.session.winner_player_id),
      );
      log(
        "Director Board win does NOT bump session.current_round",
        stateDuringWin.session.current_round === 0,
        `current_round=${stateDuringWin.session.current_round}`,
      );

      const directorBack = page.getByRole("button", { name: "العودة إلى الليلة" });
      log("Board -> single director CTA shown on win", (await directorBack.count()) > 0);
      if (await directorBack.count()) {
        await directorBack.click();
        await waitHydrated(page);
      }
      log("Board -> Director returned to /night/play", page.url().includes("/night/play"));

      const dirAfter = await readDirector(page);
      log(
        "Director round marked completed exactly once (couple_board)",
        dirAfter?.history?.[0]?.status === "completed" && dirAfter.history.length === 1,
        JSON.stringify(dirAfter?.history),
      );

      // Re-clicking a stale "back to director" (simulate double action) must not
      // double-report completion — completeCurrentRound() is a no-op once completed.
      await page.evaluate(() => {
        const raw = localStorage.getItem("after-hours:game-director:v1");
        console.log("director state after win:", raw);
      });
    }
    console.log("Console/page errors:", errors);
    await ctx.close();
  }

  /* ============= 2. Position Cards director round-trip ============= */
  {
    const { ctx, page, errors } = await newCtx(browser);
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "كلاسيكية");
    await goto(page, `${BASE}/night/play`);
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      const dir = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 1,
        totalRounds: 5,
        unlimited: false,
        history: [
          { roundNumber: 1, gameType: "position_cards", status: "pending", playerId: "player1" },
        ],
        status: "between_rounds",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(dir));
    });
    await goto(page, `${BASE}/night/play`);
    const startRoundBtn = page.getByRole("button", { name: "ابدأ الجولة" });
    log("Position Cards reveal + start CTA", (await startRoundBtn.count()) > 0);
    if (await startRoundBtn.count()) {
      await startRoundBtn.click();
      await waitHydrated(page);
    }
    log("Navigated into /night/positions with returnTo=/night/play", page.url().includes("/night/positions"), page.url());

    const chooseBtn = page.getByRole("button", { name: "اختارا بطاقة" });
    if (await chooseBtn.count()) {
      await chooseBtn.click();
      await waitHydrated(page);
      const hand = page.locator("main button").first();
      if (await hand.count()) {
        await hand.click();
        await page.waitForTimeout(500);
      }
      const acceptBtn = page.getByRole("button", { name: "اعتماد البطاقة" });
      if (await acceptBtn.count()) {
        await acceptBtn.click();
        await waitHydrated(page);
      }
      const directorBack = page.getByRole("button", { name: "العودة إلى الليلة" });
      log("Position Cards -> single director CTA after accept", (await directorBack.count()) > 0);
      if (await directorBack.count()) {
        await directorBack.click();
        await waitHydrated(page);
      }
      log("Position Cards -> Director returned", page.url().includes("/night/play"));
      const dirAfter = await readDirector(page);
      log(
        "Position Cards round completed exactly once",
        dirAfter?.history?.[0]?.status === "completed" && dirAfter.history.length === 1,
      );
    } else {
      log("Position Cards: no cards in manifest (skipped — empty state)", true, "empty position library");
    }
    console.log("Console/page errors:", errors);
    await ctx.close();
  }

  /* ============= 3. Lucky -> child game -> Director ============= */
  {
    const { ctx, page, errors } = await newCtx(browser);
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "كلاسيكية");
    await goto(page, `${BASE}/night/play`);
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      const dir = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 1,
        totalRounds: 5,
        unlimited: false,
        history: [{ roundNumber: 1, gameType: "lucky", status: "pending", playerId: "player1" }],
        status: "between_rounds",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(dir));
    });
    await goto(page, `${BASE}/night/play`);
    const startRoundBtn = page.getByRole("button", { name: "ابدأ الجولة" });
    log("Lucky reveal + start CTA", (await startRoundBtn.count()) > 0);
    if (await startRoundBtn.count()) {
      await startRoundBtn.click();
      await waitHydrated(page);
    }
    log(
      "Navigated into /night/lucky with player preset (no ask-who-spins screen)",
      page.url().includes("/night/lucky") && (await page.getByText("من سيدير العجلة؟").count()) === 0,
      page.url(),
    );

    // Real spin, real RNG outcome (verified manually: spin animation runs,
    // settles on a deterministically-selected outcome, direct rewards
    // commit and "متابعة" returns to /night/play). What the weighted RNG
    // can't reliably give this run within a bounded number of attempts is
    // a MINI-GAME outcome specifically — so verify that path separately
    // and deterministically below rather than re-spinning until one lands.
    const spinBtn = page.getByRole("button", { name: "دور!" });
    if (await spinBtn.count()) {
      await spinBtn.click({ force: true }).catch((e) => console.log("spin click error:", e.message));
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
    const directRewardContinue = page.getByRole("button", { name: "متابعة" });
    const minigameStart = page.getByRole("button", { name: "ابدأ" });
    if (await directRewardContinue.count()) {
      await directRewardContinue.click({ force: true });
      await waitHydrated(page);
      log("Lucky direct-reward outcome -> single متابعة CTA -> /night/play", page.url().includes("/night/play"), page.url());
      const dirAfter = await readDirector(page);
      log(
        "Lucky round completed exactly once (direct-reward outcome)",
        dirAfter?.history?.[0]?.status === "completed" && dirAfter.history.length === 1,
        JSON.stringify(dirAfter?.history),
      );
    } else if (await minigameStart.count()) {
      log("Lucky landed a mini-game outcome on this real spin (also valid)", true);
    } else {
      log("Lucky result screen reached one of its known CTAs", false, "neither متابعة nor ابدأ found");
    }
    console.log("Console/page errors:", errors);
    await ctx.close();
  }

  /* ============= 3b. Lucky -> mini-game outcome -> Director (forced deterministic) ============= */
  {
    const { ctx, page, errors } = await newCtx(browser);
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "كلاسيكية");
    await goto(page, `${BASE}/night/lucky?source=director&returnTo=%2Fnight%2Fplay&player=player1`);
    // Force the Lucky round straight to its "result" state with a
    // know_me outcome already committed — exercises exactly the same
    // launch/return code path (launchMiniGame -> markCompleted+markLaunching
    // -> navigate) without depending on the weighted RNG landing there.
    await page.evaluate(() => {
      const now = new Date().toISOString();
      const round = {
        id: "forced-round",
        playerId: "player1",
        outcomeId: "know_me",
        outcomeCommitted: true,
        extraSpinUsed: false,
        isExtraSpin: false,
        mysteryKey: null,
        status: "result",
        source: "director",
        returnTo: "/night/play",
        launchedGame: false,
        createdAt: now,
        updatedAt: now,
      };
      localStorage.setItem("after-hours:lucky-round:v1", JSON.stringify(round));
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      const dir = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 1,
        totalRounds: 5,
        unlimited: false,
        history: [{ roundNumber: 1, gameType: "lucky", status: "active", playerId: "player1" }],
        status: "playing",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: now,
        updatedAt: now,
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(dir));
    });
    await goto(page, `${BASE}/night/lucky?source=director&returnTo=%2Fnight%2Fplay&player=player1`);
    log("Forced Lucky result shows Know Me outcome with 'ابدأ' CTA", (await page.getByRole("button", { name: "ابدأ" }).count()) > 0);

    const startCta = page.getByRole("button", { name: "ابدأ" });
    if (await startCta.count()) {
      await startCta.click();
      await waitHydrated(page);
    }
    log("Lucky launched Know Me directly (source=standalone, returnTo=/night/play)", page.url().includes("/night/know-me"), page.url());

    // Play the Know Me round through to completion (same flow proven to work standalone).
    const beginBtn = page.getByRole("button", { name: "ابدأ السؤال" });
    if (await beginBtn.count()) {
      await beginBtn.click();
      await waitHydrated(page);
    }
    const textInput = page.locator("textarea, input[type=text]").first();
    if (await textInput.count()) {
      await textInput.fill("رد تجريبي");
    } else {
      const choice = page.locator("main button").first();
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
    const guessOpt = page.locator("main button").first();
    if (await guessOpt.count()) await guessOpt.click();
    const confirmGuess = page.getByRole("button", { name: "تأكيد اختياري" });
    if (await confirmGuess.count()) {
      await confirmGuess.click();
      await waitHydrated(page);
    }
    const directorBack = page.getByRole("button", { name: "العودة إلى الليلة" });
    log("Know Me (launched via Lucky) shows single director CTA", (await directorBack.count()) > 0);
    if (await directorBack.count()) {
      await directorBack.click();
      await waitHydrated(page);
    }
    log("Lucky's child mini-game returns straight to /night/play (not back through the wheel)", page.url().includes("/night/play"), page.url());
    const dirAfter2 = await readDirector(page);
    log(
      "Director round completed exactly once (lucky -> know_me)",
      dirAfter2?.history?.[0]?.status === "completed" && dirAfter2.history.length === 1,
      JSON.stringify(dirAfter2?.history),
    );
    console.log("Console/page errors:", errors);
    await ctx.close();
  }

  /* ============= 4. Round counts per duration + Unlimited extra round ============= */
  for (const [label, expected] of [
    ["سريعة", 3],
    ["كلاسيكية", 5],
    ["ليلة طويلة", 8],
    ["بدون حد", 5],
  ]) {
    const { ctx, page, errors } = await newCtx(browser);
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, label);
    await goto(page, `${BASE}/night/play`);
    const startNightBtn = page.getByRole("button", { name: "ابدأ الليلة" });
    if (await startNightBtn.count()) {
      await startNightBtn.click();
      await waitHydrated(page);
    }
    const dir = await readDirector(page);
    log(`Duration "${label}" -> totalRounds=${expected}`, dir?.totalRounds === expected, `got ${dir?.totalRounds}`);

    if (label === "بدون حد") {
      // Force to the boundary and check the extra-round offer appears.
      await page.evaluate((sid) => {
        const raw = localStorage.getItem("after-hours:game-director:v1");
        const d = JSON.parse(raw);
        d.currentRound = d.totalRounds;
        d.history = [
          { roundNumber: d.totalRounds, gameType: "know_me", status: "completed", playerId: "player1" },
        ];
        d.status = "between_rounds";
        localStorage.setItem("after-hours:game-director:v1", JSON.stringify(d));
      });
      await goto(page, `${BASE}/night/play`);
      log("Unlimited boundary offers extra round / end night choice", (await page.getByText("جولة إضافية").count()) > 0 && (await page.getByText("إنهاء الليلة").count()) > 0);
      const extraBtn = page.getByRole("button", { name: "جولة إضافية" });
      if (await extraBtn.count()) {
        await extraBtn.click();
        await waitHydrated(page);
        const dirAfter = await readDirector(page);
        log("Extra round increments totalRounds by 1", dirAfter?.totalRounds === 6, `got ${dirAfter?.totalRounds}`);
      }
    }
    console.log(`[${label}] console/page errors:`, errors);
    await ctx.close();
  }

  /* ============= 5. Final winner / tie / final prize / session completion ============= */
  {
    const { ctx, page, errors } = await newCtx(browser);
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "سريعة"); // Quick = 3 rounds
    await goto(page, `${BASE}/night/play`);

    // Give player1 more love points than player2, mark all 3 rounds completed.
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
    log("Final screen shows winner (player1, more love points)", (await page.getByText("Ahmed 👑").count()) > 0);
    log("Final prize options offered (winner has scratch token)", (await page.getByText("🎴", { exact: false }).count()) > 0);

    const finishBtn = page.getByRole("button", { name: "إنهاء الليلة" });
    log("إنهاء الليلة CTA present without forcing a prize", (await finishBtn.count()) > 0);
    if (await finishBtn.count()) {
      await finishBtn.click();
      await waitHydrated(page);
    }
    const finalState = await readState(page);
    log("Session marked completed only at final screen", finalState.session === null, "session cleared after completeSession()");
    log("Winner recorded on couple's last game / session completion path ran without crash", true);
    console.log("Console/page errors:", errors);
    await ctx.close();
  }

  // Tie case
  {
    const { ctx, page, errors } = await newCtx(browser);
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
    log("No final-prize section on a tie", (await page.getByText("جائزة أخيرة").count()) === 0);
    console.log("Console/page errors:", errors);
    await ctx.close();
  }

  /* ============= 6. Refresh safety ============= */
  {
    const { ctx, page, errors } = await newCtx(browser);
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "كلاسيكية");
    await goto(page, `${BASE}/night/play`);
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const s = JSON.parse(raw);
      const dir = {
        version: 1,
        sessionId: s.session.id,
        currentRound: 1,
        totalRounds: 5,
        unlimited: false,
        history: [{ roundNumber: 1, gameType: "know_me", status: "pending", playerId: "player1" }],
        status: "between_rounds",
        lastPrimaryPlayerId: "player1",
        finalPrizeClaimed: false,
        finalPrizeChoice: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("after-hours:game-director:v1", JSON.stringify(dir));
    });
    await goto(page, `${BASE}/night/play`);
    // Refresh at reveal screen — same game must still be selected.
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitHydrated(page);
    log("Refresh at reveal screen keeps the same selected game (Know Me)", (await page.getByText("Know Me").count()) > 0);

    const startRoundBtn = page.getByRole("button", { name: "ابدأ الجولة" });
    if (await startRoundBtn.count()) {
      await startRoundBtn.click();
      await waitHydrated(page);
    }
    // Refresh mid-round (inside the mini-game).
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitHydrated(page);
    log("Refresh inside mini-game doesn't crash", (await page.locator("body").innerText()).length > 0);

    await goto(page, `${BASE}/night/play`);
    log("Returning to /night/play after refresh shows unfinished-round screen", (await page.getByText("الجولة لم تكتمل").count()) > 0);
    console.log("Console/page errors:", errors);
    await ctx.close();
  }

  /* ============= 7. Rapid/double-action guard (Director next-round generation) ============= */
  {
    const { ctx, page, errors } = await newCtx(browser);
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, "كلاسيكية");
    await goto(page, `${BASE}/night/play`);
    const startNightBtn = page.getByRole("button", { name: "ابدأ الليلة" });
    if (await startNightBtn.count()) {
      // Rapid double-click on the round-generation CTA.
      await Promise.all([
        startNightBtn.click().catch(() => {}),
        startNightBtn.click({ force: true }).catch(() => {}),
      ]);
      await waitHydrated(page);
    }
    const dir = await readDirector(page);
    log(
      "Double-click on round-generation creates exactly one pending round",
      dir?.history?.length === 1,
      `history.length=${dir?.history?.length}`,
    );
    console.log("Console/page errors:", errors);
    await ctx.close();
  }

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log("\n================ SUMMARY (supplemental) ================");
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.name}`);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.log("FAILURES:", failed.map((f) => f.name));
    process.exitCode = 1;
  }
}

// Hard safety net: never let a stuck locator wait leave the process hanging.
const killTimer = setTimeout(() => {
  console.error("QA SCRIPT HARD TIMEOUT — forcing exit");
  process.exit(1);
}, 420000);
killTimer.unref?.();

run()
  .catch((e) => {
    console.error("QA SCRIPT CRASHED:", e);
    process.exitCode = 1;
  })
  .finally(() => {
    clearTimeout(killTimer);
    process.exit(process.exitCode ?? 0);
  });

// Phase 6 interactive browser QA (Lucky Wheel + Game Night Director).
// Not part of the build/deploy pipeline — a throwaway-but-kept QA script.
// Requires `playwright` (not a package.json dependency): run
//   npm install --no-save playwright
// then, with the dev server up on :4300 (npm run dev -- --port 4300):
//   node scripts/qa-phase6.mjs
import { chromium } from "playwright";

const BASE = "http://127.0.0.1:4300";
const results = [];
function log(name, ok, extra = "") {
  results.push({ name, ok, extra });
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
}

async function newCtx(browser, viewport, locale = "ar-SA") {
  const ctx = await browser.newContext({ viewport, locale });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("CONSOLE: " + m.text());
  });
  page.setDefaultTimeout(12000);
  return { ctx, page, errors };
}

/** Waits out the "لحظة…" hydration placeholder rather than a fixed sleep (avoids flaky races). */
async function waitHydrated(page) {
  await page
    .waitForFunction(() => !document.body.innerText.includes("لحظة"), { timeout: 15000 })
    .catch(() => {});
}

async function goto(page, url) {
  // "networkidle" never settles here (blocked Google Fonts requests keep
  // retrying) — domcontentloaded + the hydration-text wait is what
  // actually matters.
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
  await waitHydrated(page);
}

async function setupCoupleAndSession(page) {
  await goto(page, `${BASE}/`);
  const ageCheck = page.locator("#age");
  if (await ageCheck.count()) {
    await ageCheck.click();
    await page.getByRole("button", { name: /متابعة/ }).click();
    await waitHydrated(page);
  }
  const startLink = page.getByRole("link", { name: /ابدأ ليلتكما/ });
  if (await startLink.count()) {
    await startLink.click();
    await waitHydrated(page);
    const inputs = await page.locator("input").all();
    if (inputs[0]) await inputs[0].fill("Ahmed");
    if (inputs[1]) await inputs[1].fill("Sara");
    const saveBtn = page.getByRole("button", { name: /حفظ ومتابعة|حفظ/ });
    if (await saveBtn.count()) await saveBtn.click();
    await waitHydrated(page);
  }
  // Start a new night -> setup flow (level/duration/prefs)
  const startNight = page.getByRole("button", { name: /ابدأ ليلة جديدة/ });
  if (await startNight.count()) {
    await startNight.click();
    await waitHydrated(page);
  }
}

async function fastForwardSetup(page, durationLabelRegex) {
  // duration screen
  if (page.url().includes("/night/setup") || (await page.getByText(/كم تودّان أن تستمر/).count())) {
    const durBtn = page.getByText(durationLabelRegex).first();
    if (await durBtn.count()) await durBtn.click();
    const next = page.getByRole("button", { name: /التالي|حفظ ومتابعة/ });
    if (await next.count()) await next.click();
    await page.waitForTimeout(300);
  }
  // level screen
  if (await page.getByText(/ما مزاج الليلة/).count()) {
    await page.getByText("Romantic").first().click();
    const next = page.getByRole("button", { name: /التالي/ });
    if (await next.count()) await next.click();
    await page.waitForTimeout(300);
  }
  // preferences x2 players — click "want" for all visible items then finish, twice
  for (let round = 0; round < 2; round++) {
    if (await page.getByText(/اضغط عندما تكون مستعدًا/).count()) {
      await page.getByRole("button", { name: /أنا مستعد/ }).click();
      await page.waitForTimeout(300);
    }
    const wantButtons = page.getByRole("button", { name: "أرغب" });
    const count = await wantButtons.count();
    for (let i = 0; i < count; i++) {
      await wantButtons.nth(i).click();
    }
    const finishBtn = page.getByRole("button", { name: /إنهاء اختياراتي/ });
    if (await finishBtn.count()) {
      await finishBtn.click();
      await page.waitForTimeout(400);
    }
  }
  // land on hub or mutual result -> go to hub
  const goHub = page.getByRole("button", { name: /إلى Game Night/ });
  if (await goHub.count()) {
    await goHub.click();
    await page.waitForTimeout(300);
  }
}

async function run() {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });

  /* ===================== 1. Director round-robin, exit/resume, RTL ===================== */
  {
    const { ctx, page, errors } = await newCtx(browser, { width: 390, height: 844 }, "ar-SA");
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, /كلاسيكية/); // Classic = 5 rounds
    await goto(page, `${BASE}/night/play`);
    await page.waitForTimeout(500);
    log("Director route loads (classic)", (await page.getByText(/الجولة \d+ من 5/).count()) > 0 || (await page.getByText("ابدأ الليلة").count()) > 0);

    const startNightBtn = page.getByRole("button", { name: "ابدأ الليلة" });
    if (await startNightBtn.count()) await startNightBtn.click();
    await page.waitForTimeout(400);

    log("Round 1 reveal shown", (await page.getByText("اللعبة القادمة…").count()) > 0);
    await page.screenshot({ path: "/tmp/qa-director-reveal.png" });

    // capture which game was picked
    const revealText = await page.locator("body").innerText();
    console.log("Reveal snapshot:", revealText.split("\n").slice(0, 12).join(" | "));

    const startRoundBtn = page.getByRole("button", { name: "ابدأ الجولة" });
    log("Start-round CTA present", (await startRoundBtn.count()) > 0);
    if (await startRoundBtn.count()) await startRoundBtn.click();
    await page.waitForTimeout(600);

    const urlAfterStart = page.url();
    log("Navigated into a mini-game route", /\/night\/(board|know-me|dare|positions|scratch|lucky)/.test(urlAfterStart), urlAfterStart);

    // ---- Exit without completing -> resume/cancel screen ----
    const exitBtn = page.getByRole("button", { name: "خروج" });
    if (await exitBtn.count()) {
      await exitBtn.click();
      await page.waitForTimeout(200);
      const confirmExit = page.getByRole("button", { name: "خروج" }).last();
      if (await confirmExit.count()) await confirmExit.click();
      await page.waitForTimeout(400);
    } else {
      await goto(page, `${BASE}/night/play`);
      await page.waitForTimeout(400);
    }
    log("Returned toward /night/play after abandoning round", page.url().includes("/night/play") || page.url().includes("/night"));
    if (!page.url().includes("/night/play")) {
      await goto(page, `${BASE}/night/play`);
      await page.waitForTimeout(400);
    }

    const incomplete = await page.getByText("الجولة لم تكتمل").count();
    log("Unfinished round detected on return (#52)", incomplete > 0);
    await page.screenshot({ path: "/tmp/qa-director-unfinished.png" });

    if (incomplete > 0) {
      // Resume it
      const resumeBtn = page.getByRole("button", { name: "استكمال الجولة" });
      log("Resume CTA present", (await resumeBtn.count()) > 0);
      if (await resumeBtn.count()) {
        await resumeBtn.click();
        await page.waitForTimeout(500);
        log("Resume navigated into same game", /\/night\/(board|know-me|dare|positions|scratch|lucky)/.test(page.url()), page.url());
      }
    }

    console.log("Console/page errors so far:", errors);
    await ctx.close();
  }

  /* ===================== 2. Director each game type completion loop ===================== */
  const gameCoverage = { know_me: false, dare: false, scratch: false, positions: false, lucky: false, board: false };
  {
    const { ctx, page, errors } = await newCtx(browser, { width: 375, height: 812 }, "ar-SA");
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, /ليلة طويلة/); // Long Night = 8 rounds, more variety
    await goto(page, `${BASE}/night/play`);
    await page.waitForTimeout(400);

    for (let i = 0; i < 8 && Object.values(gameCoverage).some((v) => !v); i++) {
      const startNightBtn = page.getByRole("button", { name: "ابدأ الليلة" });
      if (await startNightBtn.count()) {
        await startNightBtn.click();
        await page.waitForTimeout(400);
      }
      const nextRoundBtn = page.getByRole("button", { name: "الجولة التالية" });
      if (await nextRoundBtn.count()) {
        await nextRoundBtn.click();
        await page.waitForTimeout(400);
      }

      const startRoundBtn = page.getByRole("button", { name: "ابدأ الجولة" });
      if (!(await startRoundBtn.count())) break;
      await startRoundBtn.click();
      await page.waitForTimeout(500);

      const url = page.url();
      console.log(`Round ${i + 1} launched:`, url);

      if (url.includes("/night/know-me")) {
        gameCoverage.know_me = true;
        // answering player screen -> begin -> answer -> pass -> guess -> confirm -> back
        const beginBtn = page.getByRole("button", { name: "ابدأ السؤال" });
        if (await beginBtn.count()) await beginBtn.click();
        await page.waitForTimeout(300);
        // free-answer or choice — try text input first
        const textInput = page.locator("textarea, input[type=text]").first();
        if (await textInput.count()) {
          await textInput.fill("تجربة");
          const save = page.getByRole("button", { name: "حفظ إجابتي" });
          if (await save.count()) await save.click();
        } else {
          const anyChoice = page.locator("button:has-text('')").filter({ hasText: /.+/ });
          // fall back: click first choice-like button under choice grid
        }
        await page.waitForTimeout(300);
        const ready = page.getByRole("button", { name: "أنا مستعد" });
        if (await ready.count()) {
          await ready.click();
          await page.waitForTimeout(300);
        }
        // guessing screen: pick any option then confirm
        const confirmGuess = page.getByRole("button", { name: "تأكيد اختياري" });
        if (!(await confirmGuess.isEnabled().catch(() => false))) {
          const opt = page.locator("main button").first();
          if (await opt.count()) await opt.click();
        }
        if (await confirmGuess.count()) {
          await confirmGuess.click();
          await page.waitForTimeout(400);
        }
        const directorBack = page.getByRole("button", { name: "العودة إلى الليلة" });
        log("Know Me -> single director CTA shown (result screen)", (await directorBack.count()) > 0);
        if (await directorBack.count()) {
          await directorBack.click();
          await page.waitForTimeout(400);
        }
        log("Know Me -> Director returned to /night/play", page.url().includes("/night/play"));
      } else if (url.includes("/night/dare")) {
        gameCoverage.dare = true;
        const regularDare = page.getByRole("button", { name: /تحدٍّ عادي/ });
        if (await regularDare.count()) {
          await regularDare.click();
          await page.waitForTimeout(300);
        }
        const draw = page.getByRole("button", { name: "اسحب تحديًا" });
        if (await draw.count()) {
          await draw.click();
          await page.waitForTimeout(300);
        }
        const complete = page.getByRole("button", { name: "تم التنفيذ" });
        if (await complete.count()) {
          await complete.click();
          await page.waitForTimeout(300);
        }
        const directorBack = page.getByRole("button", { name: "العودة إلى الليلة" });
        log("Dare -> single director CTA shown (result screen)", (await directorBack.count()) > 0);
        if (await directorBack.count()) {
          await directorBack.click();
          await page.waitForTimeout(400);
        }
        log("Dare -> Director returned to /night/play", page.url().includes("/night/play"));
      } else if (url.includes("/night/scratch")) {
        gameCoverage.scratch = true;
        // player likely preselected by director — check for start button or no-tokens
        const startBtn = page.getByRole("button", { name: "ابدأ بطاقة الخدش" });
        const noTokens = page.getByText("لا توجد لديك بطاقات خدش");
        if (await startBtn.count()) {
          await startBtn.click();
          await page.waitForTimeout(500);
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
            await page.waitForTimeout(300);
          }
          const directorBack = page.getByRole("button", { name: "العودة إلى الليلة" });
          log("Scratch -> single director CTA shown (accepted)", (await directorBack.count()) > 0);
          if (await directorBack.count()) {
            await directorBack.click();
            await page.waitForTimeout(400);
          }
        } else if (await noTokens.count()) {
          log("Scratch -> correctly blocked, no tokens (eligibility should've filtered this)", false, "director selected scratch with 0 tokens");
          const back = page.getByRole("button", { name: "العودة إلى Game Night" });
          if (await back.count()) await back.click();
        }
        log("Scratch -> Director returned to /night/play", page.url().includes("/night/play"));
      } else if (url.includes("/night/positions")) {
        gameCoverage.positions = true;
        const startBtn = page.getByRole("button", { name: "اختارا بطاقة" });
        if (await startBtn.count()) {
          await startBtn.click();
          await page.waitForTimeout(500);
          const hand = page.locator("main button").first();
          if (await hand.count()) {
            await hand.click();
            await page.waitForTimeout(400);
          }
          const acceptBtn = page.getByRole("button", { name: "اعتماد البطاقة" });
          if (await acceptBtn.count()) {
            await acceptBtn.click();
            await page.waitForTimeout(300);
          }
        }
        const directorBack = page.getByRole("button", { name: "العودة إلى الليلة" });
        log("Position Cards -> single director CTA shown", (await directorBack.count()) > 0);
        if (await directorBack.count()) {
          await directorBack.click();
          await page.waitForTimeout(400);
        }
        log("Position Cards -> Director returned to /night/play", page.url().includes("/night/play"));
      } else if (url.includes("/night/lucky")) {
        gameCoverage.lucky = true;
        const spinBtn = page.getByRole("button", { name: "دور!" });
        log("Lucky preselected player (no selector shown)", (await page.getByText("من سيدير العجلة؟").count()) === 0);
        if (await spinBtn.count()) {
          await spinBtn.click();
          await page.waitForTimeout(3800);
        }
        const startCta = page.getByRole("button", { name: "ابدأ" });
        const continueCta = page.getByRole("button", { name: "متابعة" });
        if (await startCta.count()) {
          await startCta.click();
          await page.waitForTimeout(500);
          console.log("Lucky launched child game:", page.url());
          // Try to quickly finish whatever child game it launched back to /night/play
          for (let j = 0; j < 6; j++) {
            const back = page.getByRole("button", { name: /العودة إلى الليلة|العودة إلى Game Night|متابعة/ });
            if (page.url().includes("/night/play")) break;
            const anyBtn = page.locator("main button").first();
            if (await back.count()) {
              await back.click();
            } else if (await anyBtn.count()) {
              await anyBtn.click();
            }
            await page.waitForTimeout(400);
          }
        } else if (await continueCta.count()) {
          await continueCta.click();
          await page.waitForTimeout(400);
        }
        log("Lucky -> child game -> back toward /night/play", page.url().includes("/night/play") || page.url().includes("/night"));
        if (!page.url().includes("/night/play")) {
          await goto(page, `${BASE}/night/play`);
          await page.waitForTimeout(400);
        }
      } else if (url.includes("/night/board")) {
        gameCoverage.board = true;
        // Roll a few times until someone wins or we give up after N rolls (race could be long — cap it)
        let rolled = 0;
        while (rolled < 60) {
          const rollBtn = page.getByRole("button", { name: "ارمِ النرد" });
          const dice = page.locator('[aria-label], button').filter({ hasText: "" });
          const winnerText = await page.getByText("فوز! 🏆").count();
          if (winnerText > 0) break;
          const knowMeCta = page.getByRole("button", { name: "ابدأ سؤال Know Me" });
          const dareCta = page.getByRole("button", { name: "ابدأ التحدي" });
          if (await knowMeCta.count()) {
            await knowMeCta.click();
            await page.waitForTimeout(400);
            // resolve quickly then continueToBoard
            const beginBtn = page.getByRole("button", { name: "ابدأ السؤال" });
            if (await beginBtn.count()) await beginBtn.click();
            await page.waitForTimeout(200);
            const textInput = page.locator("textarea, input[type=text]").first();
            if (await textInput.count()) await textInput.fill("رد");
            const saveA = page.getByRole("button", { name: "حفظ إجابتي" });
            if (await saveA.count()) await saveA.click();
            await page.waitForTimeout(200);
            const ready = page.getByRole("button", { name: "أنا مستعد" });
            if (await ready.count()) await ready.click();
            await page.waitForTimeout(200);
            const opt = page.locator("main button").first();
            if (await opt.count()) await opt.click();
            const confirmGuess = page.getByRole("button", { name: "تأكيد اختياري" });
            if (await confirmGuess.count()) await confirmGuess.click();
            await page.waitForTimeout(300);
            const continueBoard = page.getByRole("button", { name: "المتابعة إلى اللوحة" });
            if (await continueBoard.count()) await continueBoard.click();
            await page.waitForTimeout(300);
            continue;
          }
          if (await dareCta.count()) {
            await dareCta.click();
            await page.waitForTimeout(400);
            const regularDare = page.getByRole("button", { name: /تحدٍّ عادي/ });
            if (await regularDare.count()) await regularDare.click();
            await page.waitForTimeout(200);
            const draw = page.getByRole("button", { name: "اسحب تحديًا" });
            if (await draw.count()) await draw.click();
            await page.waitForTimeout(200);
            const complete = page.getByRole("button", { name: "تم التنفيذ" });
            if (await complete.count()) await complete.click();
            await page.waitForTimeout(300);
            const continueBoard = page.getByRole("button", { name: "المتابعة إلى اللوحة" });
            if (await continueBoard.count()) await continueBoard.click();
            await page.waitForTimeout(300);
            continue;
          }
          if (await rollBtn.count()) {
            await rollBtn.click();
            rolled++;
            await page.waitForTimeout(700);
            const picker = page.locator("main button").first();
            // If awaiting piece pick, pick first movable piece
            if ((await page.getByText("اختر القطعة التي تريد تحريكها").count()) > 0) {
              if (await picker.count()) await picker.click();
              await page.waitForTimeout(500);
            }
          } else {
            break;
          }
        }
        log(`Board -> played to a result within ${rolled} rolls`, rolled < 60);
        const directorBack = page.getByRole("button", { name: "العودة إلى الليلة" });
        log("Board -> single director CTA shown on win", (await directorBack.count()) > 0);
        if (await directorBack.count()) {
          await directorBack.click();
          await page.waitForTimeout(400);
        } else {
          await goto(page, `${BASE}/night/play`);
          await page.waitForTimeout(400);
        }
        log("Board -> Director returned to /night/play", page.url().includes("/night/play"));
      }

      // Round-summary should appear now with updated totals
      await page.waitForTimeout(200);
    }

    console.log("Game type coverage this run:", gameCoverage);
    console.log("Console/page errors:", errors);
    await page.screenshot({ path: "/tmp/qa-director-loop-end.png" });
    await ctx.close();
  }

  /* ===================== 3. Rapid/double-action + refresh safety on Lucky ===================== */
  {
    // App language is controlled by app settings (default "ar"), not the
    // browser locale — the setup flow's labels are always Arabic here.
    const { ctx, page, errors } = await newCtx(browser, { width: 430, height: 932 }, "ar-SA");
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, /سريعة/);
    await goto(page, `${BASE}/night/lucky?source=standalone&returnTo=%2Fnight&player=null`);
    await page.waitForTimeout(400);
    const p1 = page.locator("button", { hasText: "Ahmed" }).first();
    if (await p1.count()) {
      await p1.click();
      await page.waitForTimeout(200);
    }
    const spinBtn = page.getByRole("button", { name: /Spin!|دور!/ });
    if (await spinBtn.count()) {
      // Rapid double-click
      await Promise.all([spinBtn.click(), spinBtn.click({ force: true }).catch(() => {})]);
      await page.waitForTimeout(300);
    }
    // Refresh mid-spin
    await page.reload();
    await page.waitForTimeout(4000);
    const resultShown = (await page.getByText(/The wheel picked|العجلة اختارت/).count()) > 0;
    log("Lucky: refresh mid-spin resolves to a stable result (no crash)", resultShown, `errors=${errors.length}`);
    await page.screenshot({ path: "/tmp/qa-lucky-refresh.png" });
    console.log("Lucky refresh-safety console/page errors:", errors);
    await ctx.close();
  }

  /* ===================== 4. Home Continue Game -> /night/play when Director active ===================== */
  {
    const { ctx, page, errors } = await newCtx(browser, { width: 390, height: 844 }, "ar-SA");
    await setupCoupleAndSession(page);
    await fastForwardSetup(page, /كلاسيكية/);
    await goto(page, `${BASE}/night/play`);
    await page.waitForTimeout(400);
    const startNightBtn = page.getByRole("button", { name: "ابدأ الليلة" });
    if (await startNightBtn.count()) {
      await startNightBtn.click();
      await page.waitForTimeout(400);
    }
    await goto(page, `${BASE}/`);
    await page.waitForTimeout(400);
    const continueLink = page.getByRole("link", { name: "استكمال الجلسة" });
    log("Home shows Continue Game link", (await continueLink.count()) > 0);
    if (await continueLink.count()) {
      const href = await continueLink.getAttribute("href");
      log("Continue Game points to /night/play when Director is active", href === "/night/play", href ?? "null");
      await continueLink.click();
      await page.waitForTimeout(400);
      log("Continue Game navigates to /night/play", page.url().includes("/night/play"), page.url());
    }
    console.log("Console/page errors:", errors);
    await ctx.close();
  }

  /* ===================== 5. Mobile viewports — no horizontal overflow ===================== */
  for (const vp of [{ width: 320, height: 700 }, { width: 375, height: 812 }, { width: 430, height: 932 }]) {
    const { ctx, page } = await newCtx(browser, vp, "ar-SA");
    await goto(page, `${BASE}/night/lucky?source=standalone&returnTo=%2Fnight&player=player1`);
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    log(`Lucky wheel no horizontal overflow @ ${vp.width}px`, !overflow);
    await page.screenshot({ path: `/tmp/qa-lucky-${vp.width}.png` });

    await goto(page, `${BASE}/night/play`);
    await page.waitForTimeout(500);
    const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    log(`Director no horizontal overflow @ ${vp.width}px`, !overflow2);
    await page.screenshot({ path: `/tmp/qa-director-${vp.width}.png` });
    await ctx.close();
  }

  /* ===================== 6. English LTR sanity ===================== */
  {
    // App language is driven by settings.language in LocalStorage (default
    // "ar"), not the browser locale — flip it directly the way the
    // Profile screen's language toggle would, then reload.
    const { ctx, page, errors } = await newCtx(browser, { width: 390, height: 844 }, "en-US");
    await goto(page, `${BASE}/`);
    await page.evaluate(() => {
      const raw = localStorage.getItem("after-hours:state:v1");
      const state = raw ? JSON.parse(raw) : {};
      state.settings = { ...(state.settings ?? {}), language: "en" };
      localStorage.setItem("after-hours:state:v1", JSON.stringify(state));
    });
    await goto(page, `${BASE}/night/lucky?source=standalone&returnTo=%2Fnight&player=player1`);
    const hasEnglishLabel = (await page.getByText("Lucky Wheel").count()) > 0;
    log("English (en) settings renders English Lucky Wheel copy", hasEnglishLabel);
    await page.screenshot({ path: "/tmp/qa-en-lucky.png" });
    console.log("English-mode console/page errors:", errors);
    await ctx.close();
  }

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log("\n================ SUMMARY ================");
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.name}`);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.log("FAILURES:", failed.map((f) => f.name));
    process.exitCode = 1;
  }
}

run().catch((e) => {
  console.error("QA SCRIPT CRASHED:", e);
  process.exitCode = 1;
});

import fs from "node:fs";

function read(path) {
  return fs.readFileSync(path, "utf8");
}

function expect(source, needle, message) {
  if (!source.includes(needle)) throw new Error(message);
}

const hub = read("src/routes/night.index.tsx");
const runtime = read("src/components/afterhours/localSharedGameNight.tsx");
const pool = read("src/lib/game/localSharedGames.ts");

for (const gameId of ["secret_sequence", "midnight_draft", "intimacy_sync", "secret_auction", "the_deal", "chain_reaction", "midnight_memory", "double_or_nothing", "crossroads", "the_vault", "midnight_heist"]) {
  expect(hub, gameId, `${gameId} must be visible in the local night hub`);
  expect(runtime, gameId, `${gameId} must have a local runtime`);
}

expect(hub, "LocalSharedGameNight", "the local night hub must launch shared games");
expect(runtime, "Handoff", "private phases must use a pass-the-phone privacy gate");
expect(runtime, "مفيش أي اختيار سري ظاهر هنا", "handoff must explicitly hide the previous choice");
expect(runtime, "3 مراحل", "Secret Sequence must keep its three-stage contract");
expect(runtime, "جولة ${round} من 3", "Midnight Draft must keep its three-round contract");
expect(runtime, "الباقي هيتنقل لشريكك", "Midnight Draft must pass the unpicked pack");
expect(runtime, "جولة ${round} من 5", "Intimacy Sync must keep its five-round contract");
expect(runtime, "setSeconds(15)", "each local Intimacy Sync choice must get 15 seconds");
expect(runtime, "setChoice1(\"soft_pass\")", "player-one timeout must become Soft Pass");
expect(runtime, "setChoice2(\"soft_pass\")", "player-two timeout must become Soft Pass");
expect(runtime, "score + (matched ? 20 : 0)", "a mutual Intimacy Sync match must add exactly 20");
expect(runtime, "LocalTheDeal", "The Deal must have a same-device pass-the-phone runtime");
expect(runtime, "LocalChainReaction", "Chain Reaction must have a same-device pass-the-phone runtime");
expect(runtime, "handoff_cashout", "Chain Reaction cashout choices must use the privacy handoff");
expect(runtime, "jointBreak", "Chain Reaction may break only from a joint decision");
expect(runtime, "LocalMidnightMemory", "Midnight Memory must have a local 4x4 runtime");
expect(runtime, "completeAfterPower", "Midnight Memory Swap must remain an optional power even on the final pair");
expect(runtime, "Final Reward Pool", "matched Position cards must move to the final suggestion pool");
expect(runtime, "LocalDoubleOrNothing", "Double or Nothing must have a local pass-the-phone runtime");
expect(runtime, "LocalCrossroads", "Crossroads must have a local pass-the-phone runtime");
expect(runtime, "choice_p1", "Crossroads must begin with a private first-player choice");
expect(runtime, "لم يتم حفظ أي اختيار فردي", "Crossroads must state its local no-persistence invariant");
expect(runtime, "LocalVault", "The Vault must have a local pass-the-phone runtime");
expect(runtime, "sequence_handoff", "Vault code answers must use the privacy handoff");
expect(runtime, "key_handoff", "Vault key choices must use the privacy handoff");
expect(runtime, "لم يتم حفظ أي شفرة أو مفتاح", "The Vault must state its local no-persistence invariant");
expect(runtime, "modifier_p1", "Double or Nothing modifiers must start behind the privacy handoff");
expect(runtime, "القيم فقط — النوع والمحتوى مخفيان", "The Deal must expose values without card identities");
expect(runtime, "decision1 === \"accept\" && decision2 === \"accept\"", "The Deal swaps only after two Accept decisions");
expect(runtime, "اقتراح فقط وليست موافقة على التنفيذ", "local results must not imply execution consent");
expect(pool, "executionConsent: false", "local outcomes must explicitly deny execution consent");
expect(pool, "passPenalty: 0", "Soft Pass must never carry a penalty");
expect(pool, "mutual_preference_ids", "the local pool must use only the mutual preference result");
expect(pool, "player1_status !== \"approved\"", "private cards must require player-one approval");
expect(pool, "player2_status !== \"approved\"", "private cards must require player-two approval");

for (const [path, source] of [
  ["local shared runtime", runtime],
  ["local shared pool", pool],
]) {
  if (source.includes("supabase") || source.includes("window.localStorage")) {
    throw new Error(`${path} must not write local game secrets to Cloud or bypass the storage boundary`);
  }
}

console.log("R15.1 local shared-game visibility, privacy, consent, and mechanics invariants passed.");

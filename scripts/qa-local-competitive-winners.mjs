import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const expect = (source, needle, message) => {
  if (!source.includes(needle)) throw new Error(message);
};

const hub = read("src/routes/night.index.tsx");
const localGames = read("src/components/afterhours/localSharedGameNight.tsx");

if (!/completeSession[\s\S]{0,120}setWinner/.test(hub)) {
  throw new Error("Night Hub must expose the session winner action");
}
expect(hub, "lazy(() =>", "Night Hub should lazy-load the shared-game engine");
expect(
  hub,
  "onWinner={setWinner}",
  "Night Hub must receive winners from local shared games",
);
expect(
  localGames,
  "function useWinnerReporter",
  "local competitive games need a one-shot winner reporter",
);
expect(
  localGames,
  "reportedWinner.current === winner",
  "winner reporting must be idempotent",
);

for (const component of [
  "LocalTheDeal",
  "LocalMidnightMemory",
  "LocalDoubleOrNothing",
]) {
  const signature = new RegExp(`function ${component}\\([^)]*onWinner[^)]*\\)`);
  if (!signature.test(localGames)) {
    throw new Error(`${component} must accept the shared winner callback`);
  }
}

const reports =
  localGames.match(/useWinnerReporter\(finalWinner, onWinner\)/g) ?? [];
if (reports.length !== 3) {
  throw new Error(
    `expected exactly 3 competitive local winner reporters, found ${reports.length}`,
  );
}

for (const cooperative of [
  "LocalChainReaction",
  "LocalCrossroads",
  "LocalVault",
  "LocalMidnightHeist",
]) {
  const signature = new RegExp(
    `function ${cooperative}\\([^)]*onWinner[^)]*\\)`,
  );
  if (signature.test(localGames)) {
    throw new Error(
      `${cooperative} is cooperative and must not manufacture an individual winner`,
    );
  }
}

console.log("Local competitive winner reporting QA passed.");

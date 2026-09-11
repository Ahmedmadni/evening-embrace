import path from "node:path";
import { rolldown } from "rolldown";

const entry = path.resolve("scripts/logic-state-tests.ts");
const bundle = await rolldown({ input: entry, platform: "node" });
const generated = await bundle.generate({
  format: "esm",
  codeSplitting: false,
});
const chunk = generated.output.find((item) => item.type === "chunk");
if (!chunk) throw new Error("Logic test bundle was not generated");

const encoded = Buffer.from(chunk.code).toString("base64");
await import(`data:text/javascript;base64,${encoded}#${Date.now()}`);

await bundle.close();

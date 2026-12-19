import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const agentsEntry = fileURLToPath(import.meta.resolve("@livekit/agents"));
const warmupFile = join(dirname(agentsEntry), "inference", "_warmup.js");
const asWarmup = createRequire(warmupFile);   // exactly how @livekit/agents loads it
let before; try { before = typeof asWarmup("@livekit/local-inference"); } catch (e) { before = "throws (" + e.message.slice(0, 50) + ")"; }
const fromAgents = createRequire(import.meta.resolve("@livekit/agents"));
const p = fromAgents.resolve("@livekit/local-inference");
delete fromAgents.cache[p];
fromAgents.cache[p] = { id: p, filename: p, loaded: true, exports: undefined };
console.log("same path:", asWarmup.resolve("@livekit/local-inference") === p);
console.log("before:", before, "| after:", asWarmup("@livekit/local-inference"));

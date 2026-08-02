/**
 * Assembles the static plant log into www/, which Capacitor packages into the
 * APK.
 *
 * A whitelist, not a copy of the repo root: pointing Capacitor at the root would
 * ship .git, node_modules, the Vercel serverless function, and the entire
 * plantgrower Expo app (a separate 2 MB React Native project) into the APK.
 */
import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const www = path.join(root, "www");

const INCLUDE = ["index.html", "plants.json", "native-config.js"];

await rm(www, { recursive: true, force: true });
await mkdir(www, { recursive: true });
for (const entry of INCLUDE) {
  await cp(path.join(root, entry), path.join(www, entry), { recursive: true });
}
console.log(`www/ assembled — ${INCLUDE.length} entries`);

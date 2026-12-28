import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";

const root = process.cwd();

function checkJson(relPath) {
  const fullPath = resolve(root, relPath);
  const raw = readFileSync(fullPath, "utf8");
  const parsed = JSON.parse(raw);

  const requiredTopKeys = ["meta", "profile", "research", "projects", "news", "honors", "skills", "cv"];
  for (const key of requiredTopKeys) {
    if (!(key in parsed)) {
      throw new Error(`${relPath}: missing required top-level key "${key}"`);
    }
  }
  console.log(`[ok] ${relPath} valid JSON (${requiredTopKeys.length} top-level sections verified)`);
}

function checkInlineScripts(relPath) {
  const fullPath = resolve(root, relPath);
  const html = readFileSync(fullPath, "utf8");
  const scriptMatches = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  if (scriptMatches.length === 0) {
    throw new Error(`${relPath}: no <script> block found`);
  }
  scriptMatches.forEach((match, idx) => {
    const code = match[1];
    new vm.Script(code, { filename: `${relPath}#script-${idx + 1}` });
  });
  console.log(`[ok] ${relPath} inline script syntax valid (${scriptMatches.length} block)`);
}

async function checkWorkerModules() {
  const { handleApiRequest } = await import("../src/api.js");
  const workerMod = await import("../src/worker.js");
  const pagesMod = await import("../functions/api/[[path]].js");

  if (typeof handleApiRequest !== "function") {
    throw new Error("src/api.js must export handleApiRequest");
  }
  if (typeof workerMod.default?.fetch !== "function") {
    throw new Error("src/worker.js must export default { fetch }");
  }
  if (typeof pagesMod.onRequest !== "function") {
    throw new Error("functions/api/[[path]].js must export onRequest");
  }

  // Smoke-test /api/health and /api/profile with a mock ASSETS binding
  const dataRaw = readFileSync(resolve(root, "public/data.json"), "utf8");
  const mockEnv = {
    ASSETS: {
      async fetch(req) {
        const u = new URL(req.url);
        if (u.pathname === "/data.json") {
          return new Response(dataRaw, {
            status: 200,
            headers: { "content-type": "application/json; charset=utf-8" },
          });
        }
        return new Response("Not Found", { status: 404 });
      },
    },
  };

  const healthRes = await workerMod.default.fetch(new Request("https://qzq.ac/api/health"), mockEnv);
  if (healthRes.status !== 200) throw new Error(`/api/health returned ${healthRes.status}`);
  const healthJson = await healthRes.json();
  if (healthJson.status !== "ok" || healthJson.runtime !== "cloudflare-workers") {
    throw new Error(`Unexpected /api/health payload: ${JSON.stringify(healthJson)}`);
  }

  const profileRes = await pagesMod.onRequest({
    request: new Request("https://qzq.ac/api/profile"),
    env: mockEnv,
  });
  if (profileRes.status !== 200) throw new Error(`/api/profile returned ${profileRes.status}`);
  const profileJson = await profileRes.json();
  if (!profileJson.profile?.name?.en) {
    throw new Error("Unexpected /api/profile payload");
  }

  console.log("[ok] Workers entrypoint & Pages Functions smoke tests passed");
}

try {
  checkJson("public/data.json");
  checkInlineScripts("public/index.html");
  await checkWorkerModules();
  console.log("All checks passed.");
} catch (err) {
  console.error("[FAIL]", err);
  process.exit(1);
}

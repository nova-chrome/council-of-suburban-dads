import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

const port = Number(process.env.PORT) || 3210;
const devPort = Number(process.env.INNGEST_DEV_PORT) || 8288;
const appUrl = `http://127.0.0.1:${port}`;
const devUrl = `http://127.0.0.1:${devPort}`;
const children = [];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    try { process.kill(-child.pid, "SIGTERM"); } catch { /* Already stopped. */ }
  }
  setTimeout(() => {
    for (const child of children) {
      try { process.kill(-child.pid, "SIGKILL"); } catch { /* Already stopped. */ }
    }
    process.exit(code);
  }, 1500).unref();
}

function launch(command, args, env = {}, cwd = process.cwd()) {
  const child = spawn(command, args, { detached: true, stdio: "inherit", cwd, env: { ...process.env, ...env } });
  children.push(child);
  child.on("error", error => { console.error(error.message); stop(1); });
  child.on("exit", code => { if (!stopping) stop(code ?? 1); });
  return child;
}

async function waitFor(url, ms = 120_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (stopping) throw new Error("Startup stopped.");
    try { if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) return; } catch { /* Starting. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(`Could not reach ${url}. Check the startup output above.`);
}

async function available(port) {
  return new Promise(resolve => {
    const probe = createServer();
    probe.once("error", () => resolve(false));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(true)));
  });
}

process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
process.on("uncaughtException", error => { console.error(error); stop(1); });

try {
  if (!(await available(port))) throw new Error(`Port ${port} is in use. Stop the existing app, or choose another PORT.`);
  const reuseDev = !(await available(devPort));
  if (reuseDev) {
    await waitFor(`${devUrl}/dev`, 2000);
    console.log(`Reusing the Inngest Dev Server on ${devPort}; it will stay running when this app stops.`);
  }
  launch(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)], { INNGEST_DEV: devUrl, INNGEST_DEVSERVER_URL: devUrl, PORT: String(port), COUNCIL_DEV_ENGINE_ID: reuseDev ? "" : randomUUID() });
  await waitFor(`${appUrl}/api/health`);
  if (!reuseDev) {
    const stateDir = resolve(".data", `inngest-${devPort}`);
    mkdirSync(stateDir, { recursive: true });
    launch("npx", ["--yes", "--ignore-scripts=false", "inngest-cli@latest", "dev", "--persist", "--port", String(devPort), "--no-discovery", "-u", `${appUrl}/api/inngest`], {}, stateDir);
  }
  await waitFor(`${devUrl}/dev`);
  const sync = await fetch(`${appUrl}/api/inngest`, { method: "PUT" });
  if (!sync.ok) throw new Error(`Inngest registration returned ${sync.status}.`);
  console.log(`\nCouncil ready: http://localhost:${port}\nWorkflow runs: http://localhost:${devPort}\nCtrl+C stops this app and the Dev Server it started.\n`);
} catch (error) { console.error(error.message); stop(1); }

// The backend the e2e suite talks to: a second instance of the real FastAPI app on its own
// port, started by Playwright (see `webServer` in playwright.config.ts) with the OTP channel
// switched to `log` (OTP_BACKEND=log, no WhatsApp: the developer's own backend keeps
// whatever its .env says). The code of every verification is written to the log as
// "OTP (log backend) for <phone>: <code>"; this script copies those lines (and nothing else)
// to e2e/otp.log, where the tests read them (e2e/support/otp.ts).
// The OTP limits are raised only because the suite makes hundreds of accounts from one machine.
// Usage: node e2e/support/otp-backend.mjs [port] [log file]
import { spawn } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";

const port = process.argv[2] ?? "8001";
const logFile = resolve(process.argv[3] ?? join("e2e", "otp.log"));
const backendDir = resolve("..", "lamsa-backend");
const windows = join(backendDir, "venv", "Scripts", "python.exe");
const python = existsSync(windows)
  ? windows
  : join(backendDir, "venv", "bin", "python");

const out = createWriteStream(logFile, { flags: "w" });
const child = spawn(
  python,
  [
    "-m",
    "uvicorn",
    "app.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    port,
    "--no-proxy-headers",
  ],
  {
    cwd: backendDir,
    env: {
      ...process.env,
      OTP_BACKEND: "log",
      OTP_WHATSAPP_TOKEN: "",
      OTP_RESEND_COOLDOWN_SECONDS: "3",
      OTP_MAX_SENDS_PER_PHONE_PER_HOUR: "100000",
      OTP_MAX_SENDS_PER_PHONE_PER_DAY: "100000",
      OTP_MAX_SENDS_PER_IP_PER_HOUR: "100000",
      OTP_GLOBAL_MAX_SENDS_PER_HOUR: "100000",
      OTP_MAX_FAILED_VERIFICATIONS_PER_PHONE_PER_HOUR: "100000",
      TRUSTED_PROXY_IPS: "127.0.0.1,::1",
      LOG_LEVEL: "INFO",
      LOG_FORMAT: "text",
      PYTHONIOENCODING: "utf-8",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
for (const stream of [child.stdout, child.stderr]) {
  createInterface({ input: stream }).on("line", (line) => {
    if (line.includes("OTP (log backend)")) out.write(`${line}\n`);
  });
}
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

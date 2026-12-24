import { spawn } from "node:child_process";
import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

const secret = process.env.RECEIPT_OCR_TOKEN;
if (!secret || secret.length < 32) throw new Error("Configure RECEIPT_OCR_TOKEN (at least 32 characters).");
const token = Buffer.from("Bearer " + secret);
const port = Number(process.env.RECEIPT_OCR_PORT || 8115);
const maximum = 2 * 1024 * 1024;
let active = false;

function recognize(bytes) {
  return new Promise((resolve, reject) => {
    const child = spawn("tesseract", ["stdin", "stdout", "-l", "ind+eng", "--psm", "6"], {
      stdio: ["pipe", "pipe", "ignore"],
      timeout: 8000,
    });
    const chunks = [];
    let length = 0;
    child.stdout.on("data", (part) => {
      length += part.length;
      if (length > 48_000) child.kill();
      else chunks.push(part);
    });
    child.stdin.on("error", reject);
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0 || length > 48_000) reject(new Error("OCR failed"));
      else resolve(Buffer.concat(chunks).toString("utf8").trim().slice(0, 12_000));
    });
    child.stdin.end(bytes);
  });
}

const server = createServer({ requestTimeout: 10_000, headersTimeout: 5000 }, async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  const finish = (code) => response.writeHead(code).end();
  if (request.method !== "POST" || request.url !== "/recognize") return finish(404);
  const provided = Buffer.from(request.headers.authorization ?? "");
  if (provided.length !== token.length || !timingSafeEqual(provided, token)) return finish(401);
  if (!["image/jpeg", "image/png"].includes(request.headers["content-type"] ?? "")) return finish(415);
  if (active) return finish(429);
  active = true;
  try {
    const chunks = [];
    let length = 0;
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      length += chunk.length;
      if (length > maximum) return finish(413);
      chunks.push(chunk);
    }
    const text = await recognize(Buffer.concat(chunks));
    if (!text) return finish(422);
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ text }));
  } catch {
    finish(502);
  } finally {
    active = false;
  }
});
// Bind to loopback. An operator can expose only /recognize using a TLS proxy.
server.listen(port, "127.0.0.1");

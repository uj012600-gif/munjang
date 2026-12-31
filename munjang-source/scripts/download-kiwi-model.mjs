import { createWriteStream } from "node:fs";
import { access, cp, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import * as tar from "tar";

const MODEL_URL = "https://github.com/bab2min/Kiwi/releases/download/v0.24.0/kiwi_model_v0.24.0_base.tgz";
const projectRoot = process.cwd();
const publicDir = path.join(projectRoot, "public");
const modelDir = path.join(publicDir, "model");
const marker = path.join(modelDir, ".kiwi-model-ready");

async function exists(file) {
  try { await access(file); return true; } catch { return false; }
}

async function findModelDirectory(root) {
  const entries = await readdir(root, { withFileTypes: true });
  if (entries.some((entry) => entry.isFile() && entry.name === "sj.morph")) return root;
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const found = await findModelDirectory(path.join(root, entry.name));
    if (found) return found;
  }
  return null;
}

if (await exists(marker)) {
  console.log("[Kiwi] Model files already prepared; skipping download.");
} else {
  const tempDir = await mkdtemp(path.join(tmpdir(), "munjang-kiwi-"));
  try {
    console.log("[Kiwi] Downloading the Korean language model (first install only)...");
    const response = await fetch(MODEL_URL, { headers: { "User-Agent": "munjang-writing-app" } });
    if (!response.ok || !response.body) {
      throw new Error(`Model download failed: HTTP ${response.status}`);
    }
    const archivePath = path.join(tempDir, "kiwi-model.tgz");
    await pipeline(Readable.fromWeb(response.body), createWriteStream(archivePath));
    await tar.x({ file: archivePath, cwd: tempDir });

    const foundModelDir = await findModelDirectory(tempDir);
    if (!foundModelDir) throw new Error("The downloaded archive did not contain sj.morph.");

    await mkdir(publicDir, { recursive: true });
    await rm(modelDir, { recursive: true, force: true });
    await cp(foundModelDir, modelDir, { recursive: true });
    await writeFile(marker, "Kiwi 0.24.0 base model\n", "utf8");
    console.log("[Kiwi] Model files are ready in public/model.");
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

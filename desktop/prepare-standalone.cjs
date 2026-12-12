/**
 * Next standalone output omits static assets and the drizzle migration
 * folder the DB client reads from `process.cwd()/drizzle`. Copy both into
 * `.next/standalone` so Electron can spawn `server.js` from that directory
 * anywhere (dev checkout or packaged resources).
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const standalone = path.join(root, ".next", "standalone");

if (!fs.existsSync(path.join(standalone, "server.js"))) {
  console.error(
    "No standalone build found. Run `pnpm build` first (next.config sets output: 'standalone').",
  );
  process.exit(1);
}

fs.cpSync(path.join(root, ".next", "static"), path.join(standalone, ".next", "static"), {
  recursive: true,
  force: true,
});
fs.cpSync(path.join(root, "public"), path.join(standalone, "public"), {
  recursive: true,
  force: true,
});
fs.cpSync(path.join(root, "drizzle"), path.join(standalone, "drizzle"), {
  recursive: true,
  force: true,
});

console.log("Standalone server prepared in .next/standalone");

// Electron-builder does not follow pnpm's symlinked node_modules when
// copying extraResources, so snapshot a fully dereferenced copy (real
// files, no symlinks, no local .data) for packaging into desktop-build/.
const snapshot = path.join(root, "desktop-build", "server");
fs.rmSync(snapshot, { recursive: true, force: true });
fs.cpSync(standalone, snapshot, {
  recursive: true,
  dereference: true,
  filter: (src) => path.relative(standalone, src) !== ".data",
});

// Dereferencing pnpm's symlinks disconnects packages from their sibling
// dependencies (e.g. next/dist requires @swc/helpers, which only exists
// next to next inside its .pnpm instance). Flatten every .pnpm package to
// the top level so plain Node resolution works anywhere.
function flattenPackage(sourceDir, destDir) {
  if (fs.existsSync(destDir)) {
    return;
  }
  fs.cpSync(sourceDir, destDir, { recursive: true, dereference: true, force: true });
}

const pnpmDir = path.join(snapshot, "node_modules", ".pnpm");
if (fs.existsSync(pnpmDir)) {
  for (const instance of fs.readdirSync(pnpmDir)) {
    const inner = path.join(pnpmDir, instance, "node_modules");
    if (!fs.existsSync(inner)) {
      continue;
    }
    for (const entry of fs.readdirSync(inner)) {
      if (entry === ".bin") {
        continue;
      }
      if (entry.startsWith("@")) {
        const scopeDir = path.join(inner, entry);
        for (const name of fs.readdirSync(scopeDir)) {
          flattenPackage(
            path.join(scopeDir, name),
            path.join(snapshot, "node_modules", entry, name),
          );
        }
      } else {
        flattenPackage(path.join(inner, entry), path.join(snapshot, "node_modules", entry));
      }
    }
  }
}

// `@electric-sql/pglite` is a server-external package: standalone tracing
// leaves it only inside .pnpm with no top-level link, so a relocated server
// must carry a real copy at node_modules/@electric-sql/pglite to resolve it.
const pgliteSource = fs.realpathSync(path.join(root, "node_modules", "@electric-sql", "pglite"));
fs.cpSync(pgliteSource, path.join(snapshot, "node_modules", "@electric-sql", "pglite"), {
  recursive: true,
  dereference: true,
  force: true,
});

// `@huggingface/transformers` loads `onnxruntime-node` optionally at runtime,
// so Next's file tracing leaves the native backend out of the standalone
// output (the packaged server would fall back to slow WASM). Copy it in —
// current platform/arch binaries only — plus its `onnxruntime-common` dep.
function pnpmPackageDir(prefix) {
  const pnpmDir = path.join(root, "node_modules", ".pnpm");
  const instance = fs.readdirSync(pnpmDir).find((name) => name.startsWith(prefix));
  if (!instance) return null;
  return path.join(pnpmDir, instance, "node_modules", prefix.split("@")[0]);
}

try {
  const ortSource = pnpmPackageDir("onnxruntime-node@");
  if (ortSource && fs.existsSync(ortSource)) {
    fs.cpSync(ortSource, path.join(snapshot, "node_modules", "onnxruntime-node"), {
      recursive: true,
      dereference: true,
      filter: (src) => {
        const rel = path.relative(ortSource, src).split(path.sep);
        if (rel[0] === "bin" && rel[1] === "napi-v6") {
          if (rel[2] && rel[2] !== process.platform) return false;
          if (rel[3] && rel[3] !== process.arch) return false;
        }
        return true;
      },
    });
  }
  const ortCommonSource = pnpmPackageDir("onnxruntime-common@");
  if (ortCommonSource && fs.existsSync(ortCommonSource)) {
    fs.cpSync(ortCommonSource, path.join(snapshot, "node_modules", "onnxruntime-common"), {
      recursive: true,
      dereference: true,
    });
  }
} catch (error) {
  console.warn(`Could not bundle onnxruntime-node into the server snapshot: ${error.message}`);
}

// `@huggingface/transformers` eagerly loads `sharp`, whose native `.node`
// needs its sibling libvips DLLs at runtime — Next's tracing only copies the
// `.node` file itself, so add the platform package's native libs explicitly.
try {
  const sharpPrefix = `@img+sharp-${process.platform}-${process.arch}@`;
  const sharpInstance = fs
    .readdirSync(path.join(root, "node_modules", ".pnpm"))
    .find((name) => name.startsWith(sharpPrefix));
  if (sharpInstance) {
    const sharpLibSource = path.join(
      root,
      "node_modules",
      ".pnpm",
      sharpInstance,
      "node_modules",
      "@img",
      `sharp-${process.platform}-${process.arch}`,
      "lib",
    );
    const sharpLibDest = path.join(
      snapshot,
      "node_modules",
      "@img",
      `sharp-${process.platform}-${process.arch}`,
      "lib",
    );
    fs.mkdirSync(sharpLibDest, { recursive: true });
    for (const file of fs.readdirSync(sharpLibSource)) {
      if (/\.(dll|dylib|so|node)$/.test(file)) {
        fs.copyFileSync(path.join(sharpLibSource, file), path.join(sharpLibDest, file));
      }
    }
  }
} catch (error) {
  console.warn(`Could not bundle sharp native libs into the server snapshot: ${error.message}`);
}

console.log("Packaging snapshot prepared in desktop-build/server");

// Electron-builder refuses to copy node_modules as extraResources, so ship
// the snapshot as a single zip (stored uncompressed; the installer still
// compresses it) and extract it on first launch — see desktop/main.cjs.
const AdmZip = require("adm-zip");
const zipPath = path.join(root, "desktop-build", "server.zip");
fs.rmSync(zipPath, { force: true });
const zip = new AdmZip(null, { level: 0 });
zip.addLocalFolder(snapshot);
zip.writeZip(zipPath);
console.log(`Server bundle written to desktop-build/server.zip`);

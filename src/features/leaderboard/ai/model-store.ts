// Server-only by usage: imported solely from server actions/services, never
// from client components (settings reach it through server actions).
import fs from "node:fs";
import path from "node:path";
import { resolveDataDir } from "@/db/client";

/**
 * Local ONNX models via Transformers.js. Files download (once, opt-in) into
 * <data dir>/models/hf-cache on this drive — never the home-directory
 * caches. ONNX Runtime's Node binaries use the stable N-API ABI, so the
 * same build runs under system Node and Electron-as-Node in the packaged
 * exe. The pipeline singleton is shared between the download action and
 * generation so a download warms the exact session generation uses.
 */

export const BOT_AI_MODELS = {
  "qwen3.5-2b": {
    id: "qwen3.5-2b",
    label: "Qwen3.5-2B · ONNX q4",
    repo: "onnx-community/Qwen3.5-2B-ONNX",
    sizeHintBytes: 1_540_000_000,
  },
  "qwen3-1.7b": {
    id: "qwen3-1.7b",
    label: "Qwen3-1.7B · ONNX q4",
    repo: "onnx-community/Qwen3-1.7B-ONNX",
    sizeHintBytes: 1_200_000_000,
  },
} as const;

export type BotAiModelId = keyof typeof BOT_AI_MODELS;

export interface AiModelStatus {
  modelId: BotAiModelId;
  downloaded: boolean;
  downloading: boolean;
  progressBytes: number;
  totalBytes: number | null;
  sizeBytes: number;
  error: string | null;
  path: string;
}

interface DownloadState {
  downloading: boolean;
  progressBytes: number;
  totalBytes: number | null;
  error: string | null;
}

interface PipelineGlobal {
  __pomoAiDownload?: DownloadState;
  __pomoTextPipeline?: { modelId: BotAiModelId; promise: Promise<unknown> } | null;
}

const globalForAi = globalThis as unknown as PipelineGlobal;

function downloadState(): DownloadState {
  if (!globalForAi.__pomoAiDownload) {
    globalForAi.__pomoAiDownload = {
      downloading: false,
      progressBytes: 0,
      totalBytes: null,
      error: null,
    };
  }
  return globalForAi.__pomoAiDownload;
}

export function modelsDir(): string {
  // resolveDataDir() is .../.data/pglite for the web server, or
  // <userData>/data inside the desktop app — models sit beside it.
  return path.join(path.dirname(resolveDataDir()), "models");
}

export function hfCacheDir(): string {
  return path.join(modelsDir(), "hf-cache");
}

export function modelCacheDir(modelId: BotAiModelId): string {
  return path.join(hfCacheDir(), ...BOT_AI_MODELS[modelId].repo.split("/"));
}

/** Back-compat helper: directory the model's files live in. */
export function modelPath(modelId: BotAiModelId): string {
  return modelCacheDir(modelId);
}

function dirSizeBytes(dir: string): number {
  let total = 0;
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
      if (entry.isFile()) {
        try {
          total += fs.statSync(path.join(entry.parentPath, entry.name)).size;
        } catch {
          // raced deletion — ignore
        }
      }
    }
  } catch {
    return 0;
  }
  return total;
}

export function getModelStatus(modelId: BotAiModelId): AiModelStatus {
  const dir = modelCacheDir(modelId);
  const state = downloadState();
  const sizeBytes = dirSizeBytes(dir);
  const downloaded = sizeBytes > 100_000_000;
  return {
    modelId,
    downloaded,
    downloading: state.downloading,
    progressBytes: state.downloading ? state.progressBytes : sizeBytes,
    totalBytes: state.downloading ? state.totalBytes : downloaded ? sizeBytes : null,
    sizeBytes,
    error: state.error,
    path: dir,
  };
}

export function isModelDownloaded(modelId: BotAiModelId): boolean {
  return getModelStatus(modelId).downloaded;
}

/**
 * Lazily create (and cache) the text-generation pipeline for a model. The
 * transformers import is dynamic on purpose: the package eagerly loads
 * optional native deps (sharp), and a failure there must never break page
 * loads that merely import this module chain — only AI generation awaits it.
 */
export function loadTextPipeline(modelId: BotAiModelId): Promise<unknown> {
  const cached = globalForAi.__pomoTextPipeline;
  if (cached && cached.modelId === modelId) {
    return cached.promise;
  }
  const state = downloadState();
  const repo = BOT_AI_MODELS[modelId].repo;
  const promise = (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tx: any = await import("@huggingface/transformers");
    tx.env.cacheDir = hfCacheDir();
    tx.env.allowLocalModels = false;
    return tx.pipeline("text-generation", repo, {
      // q4f16: same 4-bit decoder weights, fp16 embeddings — notably smaller
      // onnx-community repos (single-file models embed fp16 tables in q4).
      dtype: "q4f16",
      device: "cpu",
      progress_callback: (event: { status?: string; loaded?: number; total?: number }) => {
        if (event.status === "downloading") {
          state.downloading = true;
          state.progressBytes = event.loaded ?? state.progressBytes;
          state.totalBytes = event.total ?? state.totalBytes;
        } else if (event.status === "done" || event.status === "ready") {
          state.downloading = false;
        }
      },
    });
  })().then((loaded: unknown) => {
    state.downloading = false;
    return loaded;
  });
  globalForAi.__pomoTextPipeline = { modelId, promise };
  promise.catch(() => {
    if (globalForAi.__pomoTextPipeline?.promise === promise) {
      globalForAi.__pomoTextPipeline = null;
    }
  });
  return promise;
}

export async function unloadTextPipeline(modelId: BotAiModelId): Promise<void> {
  const cached = globalForAi.__pomoTextPipeline;
  if (!cached || cached.modelId !== modelId) return;
  globalForAi.__pomoTextPipeline = null;
  try {
    const loaded = (await cached.promise) as { dispose?: () => Promise<void> | void };
    await loaded.dispose?.();
  } catch {
    // already gone
  }
}

/** Start (or join) downloading a model. Idempotent while running. */
export function startModelDownload(modelId: BotAiModelId): AiModelStatus {
  const state = downloadState();
  if (state.downloading) {
    return getModelStatus(modelId);
  }
  state.downloading = true;
  state.error = null;
  state.progressBytes = 0;
  state.totalBytes = BOT_AI_MODELS[modelId].sizeHintBytes;
  fs.mkdirSync(hfCacheDir(), { recursive: true });
  void loadTextPipeline(modelId)
    .then(() => {
      state.downloading = false;
    })
    .catch((error: unknown) => {
      state.downloading = false;
      state.error = error instanceof Error ? error.message : String(error);
    });
  return getModelStatus(modelId);
}

export function deleteModelFile(modelId: BotAiModelId): void {
  try {
    fs.rmSync(modelCacheDir(modelId), { recursive: true, force: true });
  } catch {
    // already gone
  }
  downloadState().error = null;
}

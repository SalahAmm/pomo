import type { BotAiModelId } from "./model-store";
import { loadTextPipeline, unloadTextPipeline } from "./model-store";
import { buildSystemPrompt, buildUserPrompt, type BotBrainContext } from "./prompt";
import {
  renderEventTemplate,
  renderReplyTemplate,
  renderThreadReplyTemplate,
} from "../chat-templates";

export type { BotBrainContext };

export interface BotBrain {
  readonly id: string;
  generate(context: BotBrainContext): Promise<string | null>;
}

/** Deterministic template voices — always available, no model required. */
export class TemplateBrain implements BotBrain {
  readonly id = "template";

  async generate(context: BotBrainContext): Promise<string | null> {
    const { bot, kind, dedupeKey, eventContext } = context;
    if (kind === "reply") {
      return renderReplyTemplate(bot, context.userText ?? "", dedupeKey, {
        todaySeconds: context.todayLiveSeconds,
        targetSeconds: context.todayTargetSeconds,
        goal: bot.personality.goals[0] ?? "studying",
      });
    }
    if (kind === "thread") {
      const other =
        typeof eventContext["otherFirstName"] === "string"
          ? eventContext["otherFirstName"]
          : "friend";
      const topic = typeof eventContext["topic"] === "string" ? eventContext["topic"] : "studying";
      return renderThreadReplyTemplate(bot, dedupeKey, { otherFirstName: other, topic });
    }
    return renderEventTemplate(bot, kind, dedupeKey, eventContext);
  }
}

/**
 * Optional local LLM via Transformers.js (ONNX, q4). The pipeline loads
 * lazily through model-store (which also handles the download); every
 * failure path returns null and the caller falls back to TemplateBrain.
 * ONNX Runtime's Node binaries use the stable N-API ABI, so the same
 * bundle runs under system Node and Electron-as-Node in the exe.
 */
export class LocalLlmBrain implements BotBrain {
  readonly id: string;

  constructor(private readonly modelId: BotAiModelId) {
    this.id = `llm:${modelId}`;
  }

  async generate(context: BotBrainContext): Promise<string | null> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const generator: any = await loadTextPipeline(this.modelId);
      const messages = [
        { role: "system", content: buildSystemPrompt(context) },
        { role: "user", content: buildUserPrompt(context) },
      ];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const options: any = {
        max_new_tokens: 160,
        temperature: 0.7,
        top_p: 0.9,
        do_sample: true,
        return_full_text: false,
      };
      if (this.modelId === "qwen3-1.7b") {
        // Hard-disable Qwen3 thinking mode: the soft /no_think switch in the
        // prompt is what transformers.js's chat template honors (verified
        // empirically — chat_template_kwargs alone still emits <think>).
        options.chat_template_kwargs = { enable_thinking: false };
        const last = messages[messages.length - 1];
        if (last && typeof last.content === "string" && !last.content.includes("/no_think")) {
          last.content = `${last.content}\n/no_think`;
        }
      }
      const output = await generator(messages, options);
      const generated = output?.[0]?.generated_text;
      let text = "";
      if (typeof generated === "string") {
        text = generated;
      } else if (Array.isArray(generated)) {
        const last = generated[generated.length - 1] as { content?: unknown } | undefined;
        text = typeof last?.content === "string" ? last.content : "";
      }
      if (!text) return null;
      return sanitizeLlmOutput(text);
    } catch {
      return null;
    }
  }

  async unload(): Promise<void> {
    await unloadTextPipeline(this.modelId);
  }
}

export function sanitizeLlmOutput(text: string): string | null {
  // Truncated mid-thought: no usable answer yet — let the caller fall back.
  if (/<think>/i.test(text) && !/<\/think>/i.test(text)) {
    return null;
  }
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, " ");
  cleaned = cleaned.replace(/```[a-z]*\n?/gi, " ").replace(/`/g, "");
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  cleaned = cleaned.replace(/^["']|["']$/g, "").trim();
  if (!cleaned) return null;
  if (cleaned.length > 320) {
    const cut = cleaned.slice(0, 320);
    const lastStop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
    cleaned = (lastStop > 120 ? cut.slice(0, lastStop + 1) : cut).trim();
  }
  return cleaned.length > 0 ? cleaned : null;
}

const globalBrains = globalThis as unknown as { __pomoLlmBrain?: LocalLlmBrain };

export function getLocalLlmBrain(modelId: BotAiModelId): LocalLlmBrain {
  if (!globalBrains.__pomoLlmBrain || globalBrains.__pomoLlmBrain.id !== `llm:${modelId}`) {
    globalBrains.__pomoLlmBrain = new LocalLlmBrain(modelId);
  }
  return globalBrains.__pomoLlmBrain;
}

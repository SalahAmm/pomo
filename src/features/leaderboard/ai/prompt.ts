import type { Bot, BotMemory } from "@/lib/domain";
import { formatSecondsAsMinutes } from "@/lib/format";

export interface BotBrainContext {
  bot: Bot;
  kind: string;
  dedupeKey: string;
  eventContext: Record<string, unknown>;
  userText?: string;
  todayLiveSeconds: number;
  todayTargetSeconds: number;
  memories: BotMemory[];
  recentMessages: { senderName: string; body: string }[];
  rankGlobal: number | null;
  rankSquad: number | null;
  squadName: string | null;
  relationshipToUser: { affinity: number; familiarity: number } | null;
}

function describeVoice(bot: Bot): string {
  const v = bot.personality.voice;
  const parts: string[] = [];
  parts.push(
    v.verbosity > 0.65
      ? "chatty and proactive"
      : v.verbosity < 0.4
        ? "quiet, speaks rarely"
        : "balanced in how often you speak",
  );
  parts.push(v.warmth > 0.65 ? "warm and encouraging" : v.warmth < 0.5 ? "reserved" : "friendly");
  if (v.competitiveness > 0.6)
    parts.push("competitive — you notice ranks and enjoy passing people");
  else if (v.competitiveness < 0.35) parts.push("relaxed about ranks, here for your own goals");
  parts.push(
    v.humor > 0.6 ? "dry sense of humor" : v.humor > 0.35 ? "occasional jokes" : "mostly serious",
  );
  parts.push(
    v.casualness > 0.7
      ? "very casual texting style, short sentences"
      : v.casualness < 0.4
        ? "polite, complete sentences"
        : "natural texting style",
  );
  return parts.join(", ");
}

function clean(value: string, max = 300): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export function buildSystemPrompt(context: BotBrainContext): string {
  const { bot } = context;
  const lines: string[] = [
    `You are ${bot.name}, a student simulated inside the Pomo study app. Stay fully in character as this person in their study group chat.`,
    `About you: ${clean(bot.trait)} You study ${clean(bot.subject)}.`,
    `Your recurring goals: ${bot.personality.goals.map((g) => clean(g)).join("; ")}.`,
    `Your voice: ${describeVoice(bot)}.`,
    `Today: your target is ${formatSecondsAsMinutes(context.todayTargetSeconds)} and you have studied ${formatSecondsAsMinutes(context.todayLiveSeconds)} so far.` +
      (context.rankGlobal
        ? ` You are rank #${context.rankGlobal} on today's board${context.rankSquad ? ` and #${context.rankSquad} in ${context.squadName ?? "your squad"}` : ""}.`
        : ""),
  ];
  if (context.relationshipToUser && context.relationshipToUser.familiarity > 0) {
    lines.push(
      `You know the app's owner a little by now (about ${context.relationshipToUser.familiarity} exchanges). Tone toward them: ${
        context.relationshipToUser.affinity > 20
          ? "warm, like a friend"
          : context.relationshipToUser.affinity < -10
            ? "cool and competitive"
            : "friendly but not overly familiar"
      }.`,
    );
  }
  if (context.memories.length > 0) {
    lines.push("Things you remember (use only if relevant, never recite the list):");
    for (const memory of context.memories.slice(0, 8)) {
      lines.push(`- ${clean(memory.body, 180)}`);
    }
  }
  lines.push(
    "Rules: write 1-3 short sentences, at most 45 words. Sound like a real student texting a study group — natural, specific, referring to your actual goals and progress when relevant. No lists, no markdown, no code blocks. Never claim to meet in person. Never mention being an AI or a language model unless directly asked. If the moment calls for it, ask a question back.",
  );
  return lines.join("\n");
}

export function buildUserPrompt(context: BotBrainContext): string {
  const recent = context.recentMessages
    .slice(-10)
    .map((m) => `${m.senderName}: ${clean(m.body, 220)}`)
    .join("\n");
  const parts: string[] = [];
  if (recent) {
    parts.push(`Recent chat:\n${recent}`);
  }
  if (context.userText) {
    parts.push(
      `The app owner just wrote to the group: "${clean(context.userText, 400)}"\nReply to them as ${context.bot.name.split(" ")[0]}.`,
    );
  } else {
    parts.push(
      `Write ${context.bot.name.split(" ")[0]}'s next message for this moment (kind: ${context.kind}). Context values: ${JSON.stringify(context.eventContext).slice(0, 300)}`,
    );
  }
  return parts.join("\n\n");
}

import { describe, expect, it } from "vitest";
import { BOT_ROSTER } from "../bots";
import { TemplateBrain, sanitizeLlmOutput, type BotBrainContext } from "./bot-brain";
import { buildSystemPrompt, buildUserPrompt } from "./prompt";

const bot = {
  ...BOT_ROSTER[0]!,
  id: "bot1",
  squadId: null,
  avatarStyle: "adventurer",
  avatarSeed: "",
  createdAt: "",
};

function context(partial: Partial<BotBrainContext> = {}): BotBrainContext {
  return {
    bot,
    kind: "morning-plan",
    dedupeKey: "chat:2026-03-09:maya-chen:morning",
    eventContext: { targetSeconds: 4 * 3600, sessionCount: 3, goal: bot.personality.goals[0] },
    todayLiveSeconds: 3600,
    todayTargetSeconds: 4 * 3600,
    memories: [],
    recentMessages: [],
    rankGlobal: 2,
    rankSquad: 1,
    squadName: "Dawn Patrol",
    relationshipToUser: null,
    ...partial,
  };
}

describe("buildSystemPrompt", () => {
  it("embeds persona, goals, voice, and hard rules", () => {
    const prompt = buildSystemPrompt(context());
    expect(prompt).toContain(bot.name);
    expect(prompt).toContain(bot.personality.goals[0]);
    expect(prompt).toContain("1-3 short sentences");
    expect(prompt).toContain("Never mention being an AI");
  });

  it("includes memories when present", () => {
    const prompt = buildSystemPrompt(
      context({
        memories: [
          {
            id: "m1",
            botId: "bot1",
            subjectKind: "user",
            subjectKey: "",
            kind: "exam",
            body: "The user's exam is June 12.",
            importance: 5,
            dedupeKey: "k1",
            lastSeenAt: "2026-03-01T00:00:00.000Z",
            createdAt: "2026-03-01T00:00:00.000Z",
            updatedAt: "2026-03-01T00:00:00.000Z",
          },
        ],
      }),
    );
    expect(prompt).toContain("June 12");
  });
});

describe("buildUserPrompt", () => {
  it("quotes the user and recent chat for replies", () => {
    const prompt = buildUserPrompt(
      context({
        kind: "reply",
        userText: "I'm so tired today",
        recentMessages: [{ senderName: "Leo Kim", body: "Morning all" }],
      }),
    );
    expect(prompt).toContain("I'm so tired today");
    expect(prompt).toContain("Leo Kim");
  });
});

describe("TemplateBrain", () => {
  it("renders a morning plan with the target", async () => {
    const brain = new TemplateBrain();
    const text = await brain.generate(context());
    expect(text).toContain("4h");
  });

  it("responds supportively to tired/stressed user text", async () => {
    const brain = new TemplateBrain();
    const text = await brain.generate(
      context({ kind: "reply", userText: "I'm so tired and stressed" }),
    );
    expect(text).toMatch(/25 minutes|small block|take the break|pieces/i);
  });
});

describe("sanitizeLlmOutput", () => {
  it("strips think blocks and markdown fences", () => {
    expect(sanitizeLlmOutput("<think>secret plan</think>  Hello squad!  ")).toBe("Hello squad!");
    expect(sanitizeLlmOutput("```\nNice block done.\n```")).toBe("Nice block done.");
    expect(sanitizeLlmOutput("   ")).toBeNull();
    expect(sanitizeLlmOutput("<think>\nstill reasoning")).toBeNull();
  });
});

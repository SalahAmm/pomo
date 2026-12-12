import type { Bot } from "@/lib/domain";
import { formatMinutes, formatSecondsAsMinutes } from "@/lib/format";
import { hashString } from "./simulate";

/**
 * Template voices: the deterministic fallback "brain". Every line is chosen
 * by a seeded pick from the event's dedupe key, so the same event always
 * renders the same words, on any machine, without a model.
 */

function pick(key: string, options: readonly string[]): string {
  const index = Math.abs(hashString(key)) % options.length;
  return options[index] ?? options[0] ?? "";
}

function numSeconds(context: Record<string, unknown>, key: string): number {
  const value = context[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function str(context: Record<string, unknown>, key: string): string {
  const value = context[key];
  return typeof value === "string" ? value : "";
}

export function renderEventTemplate(
  bot: Bot,
  kind: string,
  dedupeKey: string,
  context: Record<string, unknown>,
): string {
  const firstName = bot.name.split(" ")[0] ?? bot.name;
  switch (kind) {
    case "morning-plan": {
      const target = formatSecondsAsMinutes(numSeconds(context, "targetSeconds"));
      const sessions = numSeconds(context, "sessionCount");
      const goal = str(context, "goal") || bot.personality.goals[0] || "study";
      return pick(dedupeKey, [
        `Morning squad — ${target} today, ${sessions} blocks. First up: ${goal}.`,
        `Plan for today: ${target} total. Starting with: ${goal}.`,
        `Day's target is ${target}. ${goal} — that's the first block.`,
        `Morning! Aiming for ${target} today. First block: ${goal}.`,
      ]);
    }
    case "block-done": {
      const mins = numSeconds(context, "blockMinutes");
      const soFar = formatSecondsAsMinutes(numSeconds(context, "soFarSeconds"));
      return pick(dedupeKey, [
        `Block done (${mins}m). ${soFar} so far today.`,
        `One down, ${mins} more banked. At ${soFar} now.`,
        `${mins}m block finished — ${soFar} on the board.`,
      ]);
    }
    case "wrap": {
      const total = formatSecondsAsMinutes(numSeconds(context, "totalSeconds"));
      const target = formatSecondsAsMinutes(numSeconds(context, "targetSeconds"));
      const met = context["met"] === true;
      if (met) {
        return pick(dedupeKey, [
          `That's it for me today: ${total}, target was ${target}. Done and dusted.`,
          `Wrapped: ${total} against a ${target} target. Good day.`,
          `Calling it — ${total} today. Target beaten.`,
        ]);
      }
      return pick(dedupeKey, [
        `Done for today at ${total} (target ${target}). Not every day is a win.`,
        `That's my day: ${total}. Short of the ${target} target, moving on.`,
        `Wrapped at ${total}. Tomorrow's a fresh board.`,
      ]);
    }
    case "rest-day":
      return pick(dedupeKey, [
        `Rest day for me — desk stays empty today. Back tomorrow.`,
        `Taking today off. Even grinders recharge (allegedly).`,
        `No study today, squad. See you tomorrow.`,
      ]);
    case "overtake": {
      const passed = str(context, "passedName") || "someone";
      const rank = numSeconds(context, "rank");
      return pick(dedupeKey, [
        `Just slipped past ${passed} — up to #${rank}. No pressure.`,
        `${passed}, I see you at #${rank + 1}… lovely weather up here.`,
        `Passed ${passed} a minute ago. #${rank} now.`,
      ]);
    }
    case "smalltalk": {
      const topic = str(context, "topic") || "studying";
      return pick(dedupeKey, [
        `Quick break thought: anyone else's ${topic} is absolutely wrecking them today?`,
        `On a break — ${topic} is still on my mind, send help.`,
        `Short break check-in. How's everyone's ${topic} going?`,
        `Thinking about ${topic} again. It never ends.`,
      ]);
    }
    case "nudge": {
      return pick(dedupeKey, [
        `Quiet day so far on the board — even 25 minutes counts, ${firstName}-approved.`,
        `No study logged yet today. One small block turns it around.`,
        `The board misses you today. Tiny block? Tiny block.`,
      ]);
    }
    default:
      return pick(dedupeKey, [
        `Checking in — ${formatMinutes(bot.personality.baseMeanMinutes)} is my usual day, let's see today.`,
        `Still here. Still studying.`,
      ]);
  }
}

const REPLY_INTROS = ["Ha, I get that. ", "Honestly? ", "Same here. ", "", "Look — "];

export function renderReplyTemplate(
  bot: Bot,
  userText: string,
  dedupeKey: string,
  context: { todaySeconds: number; targetSeconds: number; goal: string },
): string {
  const text = userText.toLowerCase();
  const mySoFar = formatSecondsAsMinutes(context.todaySeconds);
  const myTarget = formatSecondsAsMinutes(context.targetSeconds);
  const intro = pick(`${dedupeKey}:intro`, REPLY_INTROS);

  if (/(tired|exhausted|stressed|burned|burnt|overwhelmed|anxious)/.test(text)) {
    return pick(dedupeKey, [
      `${intro}rough days happen to all of us. I'm at ${mySoFar} today myself — small block, then rest.`,
      `${intro}take the break. I'm pacing my own ${context.goal.toLowerCase()} in pieces today, ${mySoFar} so far.`,
      `${intro}I've had days like that this week too. 25 minutes, then stop — that's still a day on the board.`,
    ]);
  }
  if (/(exam|test|deadline|final)/.test(text)) {
    return pick(dedupeKey, [
      `${intro}exam weeks are exactly when the plan matters. Mine today: ${context.goal.toLowerCase()}, aiming for ${myTarget}.`,
      `${intro}we've all got a countdown somewhere. I'm at ${mySoFar} toward my ${myTarget} — one block at a time.`,
    ]);
  }
  if (/(how much|how many|hours|target|goal|studying today|done today)/.test(text)) {
    return pick(dedupeKey, [
      `${intro}I'm at ${mySoFar} today against a ${myTarget} target. Today's focus: ${context.goal.toLowerCase()}.`,
      `${intro}so far ${mySoFar} here. Target ${myTarget} — we'll see how the evening goes.`,
    ]);
  }
  if (/\b(hi|hey|hello|morning|evening)\b/.test(text)) {
    return pick(dedupeKey, [
      `Hey! I'm at ${mySoFar} today. ${context.goal} — that's the plan.`,
      `Morning! Checking in at ${mySoFar} so far. How's your day shaping up?`,
    ]);
  }
  if (/(thank)/.test(text)) {
    return pick(dedupeKey, [
      `Anytime. That's what the squad's for.`,
      `Of course — now go get one block done.`,
    ]);
  }
  return pick(dedupeKey, [
    `${intro}${context.goal} is my focus today — ${mySoFar} in so far. How's yours going?`,
    `${intro}same energy here. I'm pacing toward ${myTarget} today, currently at ${mySoFar}.`,
    `${intro}noted. My day's ${mySoFar} of ${myTarget} so far — steady as it goes.`,
  ]);
}

export function renderThreadReplyTemplate(
  bot: Bot,
  dedupeKey: string,
  context: { otherFirstName: string; topic: string },
): string {
  return pick(dedupeKey, [
    `${context.otherFirstName}, same here. ${context.topic} is taking over my whole week.`,
    `Ha — ${context.otherFirstName} gets it. I'm on ${context.topic} right now myself.`,
    `This. ${context.otherFirstName} said it better than I could.`,
    `Counting me in too. ${context.topic} all afternoon here.`,
  ]);
}

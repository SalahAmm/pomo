import type {
  BotArchetype,
  BotDefinition,
  BotPersonality,
  BotVoice,
  SquadDefinition,
} from "@/lib/domain";

/**
 * The 30 simulated study partners. Archetypes supply the behavioural defaults;
 * each entry overrides identity plus wake/sleep window, block style, and mean
 * so no two bots share an exact rhythm. Days are generated from these
 * personalities by simulate.ts — the roster itself never changes day to day.
 */

const ARCHETYPE_DEFAULTS: Record<
  BotArchetype,
  Omit<BotPersonality, "archetype" | "goals" | "voice">
> = {
  grinder: {
    baseMeanMinutes: 555,
    sigma: 0.18,
    wakeHour: 6,
    sleepHour: 23,
    blockMinutes: [50, 90],
    breakMinutes: [10, 20],
    consistency: 0.95,
    restChance: 0.03,
    weekendFactor: 0.92,
    surgeWeekChance: 0.07,
    slumpWeekChance: 0.04,
    lunchBreakChance: 0.5,
    cramChance: 0,
  },
  strong: {
    baseMeanMinutes: 400,
    sigma: 0.24,
    wakeHour: 7,
    sleepHour: 23,
    blockMinutes: [25, 50],
    breakMinutes: [5, 15],
    consistency: 0.88,
    restChance: 0.06,
    weekendFactor: 0.9,
    surgeWeekChance: 0.08,
    slumpWeekChance: 0.07,
    lunchBreakChance: 0.6,
    cramChance: 0,
  },
  solid: {
    baseMeanMinutes: 250,
    sigma: 0.3,
    wakeHour: 8,
    sleepHour: 23,
    blockMinutes: [25, 50],
    breakMinutes: [5, 15],
    consistency: 0.78,
    restChance: 0.09,
    weekendFactor: 0.85,
    surgeWeekChance: 0.07,
    slumpWeekChance: 0.1,
    lunchBreakChance: 0.65,
    cramChance: 0,
  },
  casual: {
    baseMeanMinutes: 130,
    sigma: 0.36,
    wakeHour: 9,
    sleepHour: 23,
    blockMinutes: [25, 50],
    breakMinutes: [10, 20],
    consistency: 0.62,
    restChance: 0.14,
    weekendFactor: 1.05,
    surgeWeekChance: 0.06,
    slumpWeekChance: 0.12,
    lunchBreakChance: 0.5,
    cramChance: 0,
  },
  light: {
    baseMeanMinutes: 55,
    sigma: 0.42,
    wakeHour: 9,
    sleepHour: 22,
    blockMinutes: [25, 25],
    breakMinutes: [10, 15],
    consistency: 0.5,
    restChance: 0.18,
    weekendFactor: 1.0,
    surgeWeekChance: 0.05,
    slumpWeekChance: 0.12,
    lunchBreakChance: 0.3,
    cramChance: 0,
  },
  erratic: {
    baseMeanMinutes: 165,
    sigma: 0.55,
    wakeHour: 12,
    sleepHour: 24,
    blockMinutes: [25, 50],
    breakMinutes: [5, 10],
    consistency: 0.4,
    restChance: 0.3,
    weekendFactor: 1.1,
    surgeWeekChance: 0.04,
    slumpWeekChance: 0.08,
    lunchBreakChance: 0.3,
    cramChance: 0.14,
  },
};

// Dark enough that white initials on them pass WCAG AA (4.5:1) at 11px.
export const BOT_COLORS = [
  "#B42318",
  "#256B45",
  "#8A5A12",
  "#234E73",
  "#5B3F75",
  "#1F5F58",
  "#73491F",
  "#335F7A",
  "#6E2F42",
  "#435E27",
  "#7A5410",
  "#4B3D7A",
] as const;

interface RosterEntry {
  slug: string;
  name: string;
  subject: string;
  trait: string;
  archetype: BotArchetype;
  meanMinutes?: number;
  wakeHour?: number;
  sleepHour?: number;
  blockMinutes?: [number, number];
  cramChance?: number;
}

const ROSTER: RosterEntry[] = [
  // Grinders — the ones at the top you are chasing.
  {
    slug: "maya-chen",
    name: "Maya Chen",
    subject: "Medicine · anatomy finals",
    trait: "First in the library, last to leave.",
    archetype: "grinder",
    meanMinutes: 600,
    wakeHour: 5,
    blockMinutes: [50, 90],
  },
  {
    slug: "arjun-patel",
    name: "Arjun Patel",
    subject: "Computer science · thesis",
    trait: "Pomodoro purist. 25 on, 5 off, no exceptions.",
    archetype: "grinder",
    meanMinutes: 540,
    wakeHour: 5.5,
    sleepHour: 23,
    blockMinutes: [25, 25],
  },
  {
    slug: "sofia-rossi",
    name: "Sofia Rossi",
    subject: "Law · bar prep",
    trait: "Deep-block learner; phone lives in another room.",
    archetype: "grinder",
    meanMinutes: 570,
    wakeHour: 6,
    blockMinutes: [90, 90],
  },
  // Strong students.
  {
    slug: "leo-kim",
    name: "Leo Kim",
    subject: "Electrical engineering",
    trait: "Problem sets before breakfast.",
    archetype: "strong",
    meanMinutes: 420,
    wakeHour: 6,
  },
  {
    slug: "amara-okafor",
    name: "Amara Okafor",
    subject: "Nursing · clinicals",
    trait: "Early shift, evening study block.",
    archetype: "strong",
    meanMinutes: 390,
    wakeHour: 5,
    sleepHour: 22,
    blockMinutes: [50, 90],
  },
  {
    slug: "jonas-fischer",
    name: "Jonas Fischer",
    subject: "Mathematics · olympiad training",
    trait: "Two-hour proofs, then a long walk.",
    archetype: "strong",
    meanMinutes: 450,
    wakeHour: 7,
    blockMinutes: [90, 120],
  },
  {
    slug: "priya-nair",
    name: "Priya Nair",
    subject: "Data science · research",
    trait: "Tracks everything in a spreadsheet.",
    archetype: "strong",
    meanMinutes: 360,
    wakeHour: 6,
    sleepHour: 22,
  },
  {
    slug: "diego-torres",
    name: "Diego Torres",
    subject: "Architecture · studio work",
    trait: "Works in long evening stretches.",
    archetype: "strong",
    meanMinutes: 405,
    wakeHour: 8,
    sleepHour: 24,
    blockMinutes: [50, 90],
  },
  // Solid average students.
  {
    slug: "emma-wilson",
    name: "Emma Wilson",
    subject: "Psychology · statistics",
    trait: "Steady weekday routine, quiet weekends.",
    archetype: "solid",
    meanMinutes: 270,
    wakeHour: 7,
  },
  {
    slug: "liam-obrien",
    name: "Liam O'Brien",
    subject: "History · dissertation",
    trait: "Reading-heavy blocks with tea breaks.",
    archetype: "solid",
    meanMinutes: 240,
    wakeHour: 8,
    blockMinutes: [25, 25],
  },
  {
    slug: "yuki-tanaka",
    name: "Yuki Tanaka",
    subject: "Japanese linguistics",
    trait: "Morning pages before classes.",
    archetype: "solid",
    meanMinutes: 300,
    wakeHour: 6,
    sleepHour: 22,
    blockMinutes: [50, 50],
  },
  {
    slug: "fatima-al-sayed",
    name: "Fatima Al-Sayed",
    subject: "Pharmacy · pharmacology",
    trait: "Flashcards in the gaps of the day.",
    archetype: "solid",
    meanMinutes: 225,
    wakeHour: 7,
    sleepHour: 22,
  },
  {
    slug: "noah-smith",
    name: "Noah Smith",
    subject: "Economics · econometrics",
    trait: "Evening person; starts after lunch.",
    archetype: "solid",
    meanMinutes: 255,
    wakeHour: 9,
    sleepHour: 24,
    blockMinutes: [25, 90],
  },
  {
    slug: "zara-ahmed",
    name: "Zara Ahmed",
    subject: "Biology · genetics",
    trait: "Library regular, same desk daily.",
    archetype: "solid",
    meanMinutes: 240,
    wakeHour: 7,
  },
  {
    slug: "ethan-brown",
    name: "Ethan Brown",
    subject: "Mechanical engineering",
    trait: "Works in 50-minute bursts between lectures.",
    archetype: "solid",
    meanMinutes: 285,
    wakeHour: 8,
    sleepHour: 22,
    blockMinutes: [50, 50],
  },
  {
    slug: "inez-garcia",
    name: "Inez Garcia",
    subject: "Spanish literature",
    trait: "Night reader with a bottomless coffee.",
    archetype: "solid",
    meanMinutes: 210,
    wakeHour: 10,
    sleepHour: 24,
    blockMinutes: [90, 90],
  },
  // Casual students.
  {
    slug: "lucas-muller",
    name: "Lucas Müller",
    subject: "Design · portfolio",
    trait: "Studies after training, phone on silent.",
    archetype: "casual",
    meanMinutes: 150,
    wakeHour: 9,
  },
  {
    slug: "hana-kovac",
    name: "Hana Kovač",
    subject: "Dentistry · anatomy",
    trait: "Short and sharp: two pomodoros most days.",
    archetype: "casual",
    meanMinutes: 120,
    wakeHour: 8,
    sleepHour: 22,
    blockMinutes: [25, 25],
  },
  {
    slug: "omar-haddad",
    name: "Omar Haddad",
    subject: "Business · finance",
    trait: "Prefers a late session over an early one.",
    archetype: "casual",
    meanMinutes: 135,
    wakeHour: 10,
    sleepHour: 24,
    blockMinutes: [50, 50],
  },
  {
    slug: "grace-murphy",
    name: "Grace Murphy",
    subject: "Primary teaching · placement",
    trait: "Gets it done before the evening winds down.",
    archetype: "casual",
    meanMinutes: 105,
    wakeHour: 7,
    sleepHour: 22,
  },
  {
    slug: "kenji-watanabe",
    name: "Kenji Watanabe",
    subject: "Physics · quantum mechanics",
    trait: "One problem set, done properly.",
    archetype: "casual",
    meanMinutes: 165,
    wakeHour: 9,
    blockMinutes: [25, 25],
  },
  {
    slug: "ayla-yilmaz",
    name: "Ayla Yılmaz",
    subject: "Translation · conference interpreting",
    trait: "Practice tracks mostly happen after noon.",
    archetype: "casual",
    meanMinutes: 90,
    wakeHour: 11,
    sleepHour: 24,
  },
  {
    slug: "ben-carter",
    name: "Ben Carter",
    subject: "Film studies · essays",
    trait: "Weekend essay sprints carry the week.",
    archetype: "casual",
    meanMinutes: 135,
    wakeHour: 12,
    sleepHour: 24,
    blockMinutes: [50, 90],
  },
  {
    slug: "mei-lin",
    name: "Mei Lin",
    subject: "Chemistry · organic synthesis",
    trait: "Steady small doses, spreads across the day.",
    archetype: "casual",
    meanMinutes: 120,
    wakeHour: 8,
    sleepHour: 22,
    blockMinutes: [25, 25],
  },
  // Light — the 30-minute-a-day crowd.
  {
    slug: "tom-baker",
    name: "Tom Baker",
    subject: "Sports science",
    trait: "One honest pomodoro before dinner.",
    archetype: "light",
    meanMinutes: 60,
    wakeHour: 9,
    sleepHour: 22,
  },
  {
    slug: "nadia-rahman",
    name: "Nadia Rahman",
    subject: "Sociology · methods",
    trait: "Tries for 30 minutes; some days it happens.",
    archetype: "light",
    meanMinutes: 45,
    wakeHour: 10,
    sleepHour: 23,
  },
  {
    slug: "felix-wagner",
    name: "Felix Wagner",
    subject: "Geography · GIS",
    trait: "Early-evening revision, then sport.",
    archetype: "light",
    meanMinutes: 75,
    wakeHour: 8,
    sleepHour: 21,
  },
  {
    slug: "rosa-moreau",
    name: "Rosa Moreau",
    subject: "Art history",
    trait: "A museum visit counts as half a block.",
    archetype: "light",
    meanMinutes: 30,
    wakeHour: 11,
    sleepHour: 23,
  },
  // Erratic — usually quiet, occasionally alarming.
  {
    slug: "samir-khalil",
    name: "Samir Khalil",
    subject: "Computer science · algorithms",
    trait: "Disappears for days, then crams all night.",
    archetype: "erratic",
    meanMinutes: 180,
    wakeHour: 14,
    sleepHour: 24,
    blockMinutes: [50, 90],
    cramChance: 0.18,
  },
  {
    slug: "ivy-zhang",
    name: "Ivy Zhang",
    subject: "Actuarial exams · statistics",
    trait: "Night owl; deadline weeks change everything.",
    archetype: "erratic",
    meanMinutes: 150,
    wakeHour: 16,
    sleepHour: 24,
    cramChance: 0.15,
  },
];

const ARCHETYPE_VOICE: Record<BotArchetype, BotVoice> = {
  grinder: { verbosity: 0.35, warmth: 0.55, competitiveness: 0.8, humor: 0.3, casualness: 0.35 },
  strong: { verbosity: 0.5, warmth: 0.7, competitiveness: 0.65, humor: 0.45, casualness: 0.5 },
  solid: { verbosity: 0.6, warmth: 0.75, competitiveness: 0.45, humor: 0.5, casualness: 0.55 },
  casual: { verbosity: 0.75, warmth: 0.8, competitiveness: 0.3, humor: 0.7, casualness: 0.75 },
  light: { verbosity: 0.45, warmth: 0.7, competitiveness: 0.2, humor: 0.5, casualness: 0.6 },
  erratic: { verbosity: 0.85, warmth: 0.5, competitiveness: 0.55, humor: 0.8, casualness: 0.9 },
};

/** Lifetime focused hours before this install — places each bot in its tier. */
const LIFETIME_HOURS: Record<string, number> = {
  // Legend Club (300h+)
  "maya-chen": 850,
  "sofia-rossi": 720,
  "arjun-patel": 640,
  "jonas-fischer": 380,
  "leo-kim": 325,
  // Diamond (180h+)
  "amara-okafor": 260,
  "priya-nair": 230,
  "diego-torres": 210,
  "emma-wilson": 205,
  "yuki-tanaka": 190,
  // Platinum (100h+)
  "liam-obrien": 165,
  "fatima-al-sayed": 150,
  "noah-smith": 140,
  "zara-ahmed": 125,
  "samir-khalil": 115,
  // Gold (50h+)
  "ethan-brown": 95,
  "inez-garcia": 85,
  "lucas-muller": 75,
  "hana-kovac": 65,
  "omar-haddad": 58,
  // Silver (20h+)
  "grace-murphy": 48,
  "kenji-watanabe": 42,
  "ayla-yilmaz": 35,
  "ben-carter": 28,
  "ivy-zhang": 22,
  // Bronze (0h+)
  "mei-lin": 18,
  "tom-baker": 12,
  "nadia-rahman": 9,
  "felix-wagner": 6,
  "rosa-moreau": 3,
};

function goalsFor(entry: RosterEntry): string[] {
  const topic = (entry.subject.split("·")[0] ?? entry.subject).trim().toLowerCase();
  switch (entry.archetype) {
    case "grinder":
      return [
        `Two deep blocks on ${topic} before lunch`,
        `Timed past-paper session: ${topic}`,
        `Teach-back — explain ${topic} out loud for 10 minutes`,
      ];
    case "strong":
      return [
        `Focused problem set on ${topic}`,
        `Review yesterday's ${topic} notes, then new material`,
        `One short timed quiz on ${topic}`,
      ];
    case "solid":
      return [
        `Steady ${topic} session after classes`,
        `Flashcards and notes for ${topic}`,
        `Finish the reading for ${topic}`,
      ];
    case "casual":
      return [
        `One focused block on ${topic}`,
        `Light review of ${topic} notes`,
        `Jot down the key ${topic} takeaways`,
      ];
    case "light":
      return [`Just 25 minutes on ${topic}`, `One small ${topic} task, done properly`];
    case "erratic":
      return [
        `Catch up on ${topic} backlog (again)`,
        `${topic} cram session — the deadline rules everything`,
        `Start the ${topic} work I keep postponing`,
      ];
  }
}

function resolve(entry: RosterEntry, index: number): BotDefinition {
  const defaults = ARCHETYPE_DEFAULTS[entry.archetype];
  const personality: BotPersonality = {
    ...defaults,
    archetype: entry.archetype,
    goals: goalsFor(entry),
    voice: ARCHETYPE_VOICE[entry.archetype],
    baseMeanMinutes: entry.meanMinutes ?? defaults.baseMeanMinutes,
    wakeHour: entry.wakeHour ?? defaults.wakeHour,
    sleepHour: entry.sleepHour ?? defaults.sleepHour,
    blockMinutes: entry.blockMinutes ?? defaults.blockMinutes,
    cramChance: entry.cramChance ?? defaults.cramChance,
  };
  return {
    slug: entry.slug,
    name: entry.name,
    subject: entry.subject,
    trait: entry.trait,
    color: BOT_COLORS[index % BOT_COLORS.length] ?? BOT_COLORS[0],
    lifetimeHours: LIFETIME_HOURS[entry.slug] ?? 0,
    personality,
  };
}

/**
 * Tier groups, highest first. A bot (or the user) belongs to the highest
 * tier whose lifetime-hours requirement they meet. Five bots per tier.
 */
export const SQUAD_DEFINITIONS: SquadDefinition[] = [
  {
    slug: "legend-club",
    name: "Legend Club",
    motto: "300+ hours and counting. This is the final boss group.",
    color: "#8A5A12",
    requiredHours: 300,
  },
  {
    slug: "diamond",
    name: "Diamond",
    motto: "180+ hours. Serious people only.",
    color: "#234E73",
    requiredHours: 180,
  },
  {
    slug: "platinum",
    name: "Platinum",
    motto: "100+ hours. The grind is becoming a habit.",
    color: "#5B3F75",
    requiredHours: 100,
  },
  {
    slug: "gold",
    name: "Gold",
    motto: "50+ hours. No longer a beginner.",
    color: "#B7791F",
    requiredHours: 50,
  },
  {
    slug: "silver",
    name: "Silver",
    motto: "20+ hours. The routine is sticking.",
    color: "#335F7A",
    requiredHours: 20,
  },
  {
    slug: "bronze",
    name: "Bronze",
    motto: "Everyone starts somewhere. Day one energy.",
    color: "#435E27",
    requiredHours: 0,
  },
];

/** Highest tier a lifetime-hours total qualifies for. */
export function tierForLifetimeHours(hours: number): SquadDefinition {
  return (
    SQUAD_DEFINITIONS.find((tier) => hours >= tier.requiredHours) ??
    SQUAD_DEFINITIONS[SQUAD_DEFINITIONS.length - 1]!
  );
}

function assignTierSquads(bots: BotDefinition[]): Map<string, string> {
  const assignments = new Map<string, string>();
  for (const bot of bots) {
    assignments.set(bot.slug, tierForLifetimeHours(bot.lifetimeHours).slug);
  }
  return assignments;
}

const resolvedRoster = ROSTER.map(resolve);

export const SQUAD_BY_BOT_SLUG: Map<string, string> = assignTierSquads(resolvedRoster);

export const BOT_ROSTER: BotDefinition[] = resolvedRoster.map((bot) => ({
  ...bot,
  squadSlug: SQUAD_BY_BOT_SLUG.get(bot.slug),
}));

export const ARCHETYPE_LABELS: Record<BotArchetype, string> = {
  grinder: "Grinder",
  strong: "Strong student",
  solid: "Steady student",
  casual: "Casual student",
  light: "Light student",
  erratic: "Erratic crammer",
};

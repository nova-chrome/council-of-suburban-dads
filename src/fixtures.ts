export const dadIds = ["hank", "dale", "bill"] as const;
export type DadId = (typeof dadIds)[number];

export type Joke = {
  dadId: DadId;
  setup: string;
  punchline: string;
};

export const jokes: Record<DadId, Joke> = {
  hank: {
    dadId: "hank",
    setup: "What do you call a lawnmower that takes its job seriously?",
    punchline: "A cut above the rest.",
  },
  dale: {
    dadId: "dale",
    setup: "Why do I mow my lawn at night?",
    punchline: "So the grass can't report my movements.",
  },
  bill: {
    dadId: "bill",
    setup: "Why did I buy a self-propelled lawnmower?",
    punchline: "I wanted something in my life to move forward.",
  },
};

export const fixedVerdict = {
  winner: "bill" as DadId,
  text: "Bill wins. I asked for a lawn joke, and he gave us character development.",
};

export const topics = ["lawnmowers", "grilling", "thermostats"] as const;
export type Topic = typeof topics[number];
export const topicJokes: Record<Topic, Record<DadId, Joke>> = {
  lawnmowers: jokes,
  grilling: {
    hank: { dadId: "hank", setup: "Why did the grill apply for a promotion?", punchline: "It had outstanding grate potential." },
    dale: { dadId: "dale", setup: "Why do I cover my grill in foil?", punchline: "The satellites can't read my medium-rare intentions." },
    bill: { dadId: "bill", setup: "Why did I invite my grill to dinner?", punchline: "It's the only one who still gets fired up to see me." },
  },
  thermostats: {
    hank: { dadId: "hank", setup: "Why did the thermostat get a medal?", punchline: "It kept its cool under pressure." },
    dale: { dadId: "dale", setup: "Why is my thermostat set to 73?", punchline: "Seventy-two is exactly what they expect." },
    bill: { dadId: "bill", setup: "Why do I keep talking to my thermostat?", punchline: "It says I'm getting warmer. Nobody else does." },
  },
};
export type JudgingStyle = "craft" | "heart";
export function scriptedVerdict(topic: string, style: JudgingStyle) {
  if (style === "craft") return { winner: "hank" as DadId, text: `Hank wins. A proper ${topic} pun. No conspiracy required.` };
  return topic === "lawnmowers" ? fixedVerdict : { winner: "bill" as DadId, text: `Bill wins. I asked for a ${topic} joke, and he gave us character development.` };
}

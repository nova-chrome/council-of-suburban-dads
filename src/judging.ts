import { dadIds, type DadId, type Joke, type JudgingStyle } from "./fixtures";

export type JokeScore = {
  dadId: DadId;
  score: number;
  brevity: number;
  wordplay: number;
  surprise: number;
  heart: number;
};

// A deliberately small, inspectable lexical rubric for the scripted joke library.
// Scores follow the submitted text, never a character name or a topic-to-winner map.
export function scoreJoke(joke: Joke, style: JudgingStyle): JokeScore {
  const line = joke.punchline.toLowerCase();
  const words = line.match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/g) ?? [];
  const brevity = Math.max(0, 12 - words.length);
  const wordplay = /\b(cut above|grate|fired up|cool|warmer|forward|medium-rare)\b/.test(line) ? 8 : 0;
  const surprise = /\b(satellites|report my movements|what they expect)\b/.test(line) ? 8 : 0;
  const personal = Math.min(3, (line.match(/\b(i|my|me)\b/g) ?? []).length) * 2;
  const heart = personal + (/\b(life|only one|nobody else)\b/.test(line) ? 10 : 0);
  const score = style === "craft"
    ? brevity + wordplay + surprise
    : heart + Math.floor(wordplay / 4) + Math.floor(surprise / 4);
  return { dadId: joke.dadId, score, brevity, wordplay, surprise, heart };
}

export function judgeSubmissions(candidates: Joke[], style: JudgingStyle) {
  if (candidates.length !== 3 || dadIds.some(id => !candidates.some(joke => joke.dadId === id))) {
    throw new Error("Bobby needs one submission from each dad.");
  }
  const scores = candidates.map(joke => scoreJoke(joke, style)).sort((a, b) =>
    b.score - a.score || dadIds.indexOf(a.dadId) - dadIds.indexOf(b.dadId),
  );
  const winner = scores[0].dadId;
  const name = winner[0].toUpperCase() + winner.slice(1);
  return {
    winner,
    text: style === "craft"
      ? `${name} wins on craft: ${scores[0].score} points for brevity, wordplay, and surprise. I did the math. Regrettably.`
      : `${name} wins on heart: ${scores[0].score} points for making this personal. Someone should check on these dads.`,
    scores,
  };
}

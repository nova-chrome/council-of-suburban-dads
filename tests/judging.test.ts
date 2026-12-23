import assert from "node:assert/strict";
import { test } from "node:test";
import { dadIds, topicJokes, topics, type Joke } from "../src/fixtures";
import { judgeSubmissions } from "../src/judging";

test("every dad can win and both policies score all submitted texts", () => {
  const winners = new Set<string>();
  for (const topic of topics) {
    for (const style of ["craft", "heart"] as const) {
      const verdict = judgeSubmissions(Object.values(topicJokes[topic]), style);
      winners.add(verdict.winner);
      assert.equal(verdict.scores.length, 3);
      assert.equal(verdict.winner, verdict.scores[0].dadId);
      assert.ok(verdict.scores.every(score => Number.isFinite(score.score)));
    }
  }
  assert.deepEqual([...winners].sort(), [...dadIds].sort());
  assert.equal(judgeSubmissions(Object.values(topicJokes.grilling), "craft").winner, "dale");
});

test("changing the submitted text changes the winner independently of identity", () => {
  const candidates = Object.values(topicJokes.lawnmowers);
  const swapped = candidates.map(joke => ({ ...joke, punchline: joke.dadId === "hank" ? candidates[1].punchline : joke.dadId === "dale" ? candidates[0].punchline : joke.punchline }));
  assert.equal(judgeSubmissions(candidates, "craft").winner, "hank");
  assert.equal(judgeSubmissions(swapped, "craft").winner, "dale");
  const allPersonal = candidates.map(joke => ({ ...joke, punchline: joke.dadId === "dale" ? "Nobody else in my life sees me." : "An ordinary sentence." }));
  assert.equal(judgeSubmissions(allPersonal, "heart").winner, "dale");
});

test("tie breaking is stable across asynchronous submission order", () => {
  const candidates: Joke[] = dadIds.map(dadId => ({ dadId, setup: "Why?", punchline: "A short line." }));
  assert.deepEqual(judgeSubmissions(candidates, "craft"), judgeSubmissions([...candidates].reverse(), "craft"));
  assert.equal(judgeSubmissions(candidates, "craft").winner, "hank");
});

test("the score receipt contains no setup or punchline and rejects incomplete councils", () => {
  const candidates = Object.values(topicJokes.grilling);
  const receipt = JSON.stringify(judgeSubmissions(candidates, "craft"));
  for (const joke of candidates) {
    assert.ok(!receipt.includes(joke.setup));
    assert.ok(!receipt.includes(joke.punchline));
  }
  assert.throws(() => judgeSubmissions(candidates.slice(1), "craft"), /each dad/);
  assert.throws(() => judgeSubmissions([candidates[0], candidates[0], candidates[2]], "craft"), /each dad/);
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyHostAction, BUZZ_WINDOW_MS, newGameState, publicState, resolveBuzzes, type GameState } from "./jeopardy.ts";

const act = (s: GameState, a: Parameters<typeof applyHostAction>[1]) => {
  const next = applyHostAction(s, a);
  assert.equal(typeof next, "object", String(next));
  return next as GameState;
};
const players = [
  { id: "a", name: "Ann", teamId: "t1" },
  { id: "b", name: "Bob", teamId: "t2" },
];
const openOn = (cat: number, clue: number) =>
  act(act(newGameState(), { type: "start" }), { type: "pick", cat, clue });

describe("jeopardy buzz resolution", () => {
  it("waits for the window, then the fastest reaction wins even if it arrived later", () => {
    const s = openOn(0, 0);
    const buzzes = [
      { playerId: "a", reactionMs: 500, receivedAt: 1000 },
      { playerId: "b", reactionMs: 300, receivedAt: 1300 },
    ];
    assert.equal(resolveBuzzes(s, buzzes, players, 1000 + BUZZ_WINDOW_MS - 1), null);
    assert.equal(resolveBuzzes(s, buzzes, players, 1000 + BUZZ_WINDOW_MS)?.winner?.name, "Bob");
  });

  it("ignores locked-out teams after a wrong answer", () => {
    let s = openOn(0, 0);
    s = resolveBuzzes(s, [{ playerId: "b", reactionMs: 1, receivedAt: 0 }], players, 10_000)!;
    s = act(s, { type: "judge", correct: false });
    assert.equal(s.teams[1].score, -100);
    assert.equal(s.phase, "open"); // buzzers reopen on their own for the other team
    assert.equal(s.round, 2);
    assert.equal(resolveBuzzes(s, [{ playerId: "b", reactionMs: 1, receivedAt: 0 }], players, 10_000), null);
    s = resolveBuzzes(s, [{ playerId: "a", reactionMs: 1, receivedAt: 0 }], players, 10_000)!;
    assert.equal(act(s, { type: "judge", correct: false }).phase, "answer"); // every team missed → reveal
  });
});

describe("jeopardy scoring", () => {
  it("applies the multiplier on the special clues", () => {
    let s = openOn(5, 4); // quadruple, $500
    s = resolveBuzzes(s, [{ playerId: "a", reactionMs: 1, receivedAt: 0 }], players, 10_000)!;
    s = act(s, { type: "judge", correct: true });
    assert.equal(s.teams[0].score, 2000);
    assert.equal(s.phase, "answer");
    assert.deepEqual(s.used, ["5-4"]);
  });

  it("host can award a clue to anyone without a buzz, and it records the score event", () => {
    let s = act(act(newGameState(), { type: "start" }), { type: "pick", cat: 1, clue: 2 }); // double, $300
    s = act(s, { type: "award", teamId: "t2", playerId: "b" });
    assert.equal(s.phase, "answer");
    assert.deepEqual(s.lastScore, { seq: 1, teamId: "t2", playerId: "b", from: 0, to: 600 });
    assert.equal(typeof applyHostAction(s, { type: "award", teamId: "t2", playerId: "b" }), "string"); // no double award
  });

  it("public state pulls the question as soon as anyone buzzes, and shows it again with the answer", () => {
    const open = openOn(0, 0);
    assert.ok(publicState(open).board[0].clues[0].question);
    assert.equal(publicState(open, true).board[0].clues[0].question, "");
    const judging = resolveBuzzes(open, [{ playerId: "a", reactionMs: 1, receivedAt: 0 }], players, 10_000)!;
    assert.equal(publicState(judging).board[0].clues[0].question, "");
    assert.ok(publicState(act(judging, { type: "judge", correct: true })).board[0].clues[0].question);
  });

  it("public state hides answers and special-clue locations", () => {
    const pub = publicState(act(newGameState(), { type: "start" }));
    assert.ok(pub.board.every((c) => c.clues.every((q) => !q.answer && !q.question && !q.multiplier)));
  });
});

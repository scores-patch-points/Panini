// door-dead-lines.test.mjs: a question to the dictionary's door is answered though every line the reader still holds open has gone dead (a door closes an idle line; the reader, at work, has not seen it).
import test from "node:test"; import assert from "node:assert/strict"; import http from "node:http";
test("many held lines all dead: the question is still answered", async () => {
  // NOTHING HERE WAITS ON THE CLOCK (2026-12-26: it failed or passed by how busy the machine was, "no line was dead", when the asks went out before the reader had its lines back in hand).
  // The lines are known to be back in the reader's hands when an ask of its own goes out on one of them, and that is waited for by asking. Then every line it has used is dead, and it asks.
  // A round in which no ask met a dead line proves nothing and is made again; the answer must come in every round.
  // TYPED GAP: this does not tell asking until a live line is met from the older rule of three tries. How many dead lines one question meets is the HTTP library's own order of
  // picking lines (measured here: one, however many are held), which this test does not set; a test that sets it needs the reader's ask to take the lines it is handed.
  const used = new WeakSet(); let dead = 0, dying = false, again = 0;
  const door = http.createServer((q, r) => { if (used.has(q.socket)) { if (dying) { dead++; q.socket.destroy(); return; } again++; } used.add(q.socket); q.resume(); q.on("end", () => setTimeout(() => { r.setHeader("content-type", "application/json"); r.end('{"answers":[]}'); }, 50)); });
  await new Promise((ok) => door.listen(0, "127.0.0.1", ok)); process.env.HL_DOOR = `http://127.0.0.1:${door.address().port}`;
  const { doorAsk } = await import("../reading.js"), ask = () => doorAsk({ asks: [] }), got = [];
  for (let round = 0; round < 8 && dead === 0; round++) { dying = false; dead = 0; again = 0;
    await Promise.all(Array.from({ length: 12 }, ask)); for (let i = 0; i < 100 && again === 0; i++) await ask();
    assert.ok(again > 0, "the reader reused no line: nothing is held that could go dead"); dying = true;
    got.push(...(await Promise.allSettled(Array.from({ length: 2 }, ask))).map((x) => x.status)); }
  door.closeAllConnections(); door.close();
  assert.ok(got.every((s) => s === "fulfilled"), `a question went unanswered: ${got.join(", ")}`); assert.ok(dead > 0, "no line was dead in eight rounds: the test tried nothing");
});
test("a door that is down is said to be down", async () => { process.env.HL_DOOR = "http://127.0.0.1:1"; const { doorAsk } = await import("../reading.js"); await assert.rejects(doorAsk({ asks: [] })); });

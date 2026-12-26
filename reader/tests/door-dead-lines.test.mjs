// door-dead-lines.test.mjs: a question to the dictionary's door is answered though every line the reader still holds open has gone dead (a door closes an idle line; the reader, at work, has not seen it).
import test from "node:test"; import assert from "node:assert/strict"; import http from "node:http";
test("many held lines all dead: the question is still answered", async () => {
  const used = new WeakSet(); let dead = 0, dying = false;
  const door = http.createServer((q, r) => { if (dying && used.has(q.socket)) { dead++; q.socket.destroy(); return; } used.add(q.socket); q.resume(); q.on("end", () => setTimeout(() => { r.setHeader("content-type", "application/json"); r.end('{"answers":[]}'); }, 50)); });
  await new Promise((ok) => door.listen(0, "127.0.0.1", ok)); process.env.HL_DOOR = `http://127.0.0.1:${door.address().port}`;
  const { doorAsk } = await import("../reading.js"), ask = () => doorAsk({ asks: [] });
  await Promise.all(Array.from({ length: 12 }, ask)); dying = true;
  const got = await Promise.allSettled(Array.from({ length: 2 }, ask)); door.closeAllConnections(); door.close();
  assert.ok(dead > 0, "no line was dead: the test tried nothing"); assert.deepEqual(got.map((x) => x.status), ["fulfilled", "fulfilled"]);
});
test("a door that is down is said to be down", async () => { process.env.HL_DOOR = "http://127.0.0.1:1"; const { doorAsk } = await import("../reading.js"); await assert.rejects(doorAsk({ asks: [] })); });

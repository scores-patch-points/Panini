// A read refused because the dictionary did not answer says what broke, and an answer that breaks off half read is asked again (2026-12-26).
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { makeHyperlexicon } from "../organs/lexicon.js";
import { doorAsk } from "../reading.js";

test("the gap names what broke the ask", async () => {
  const ask = async () => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } }); };
  const lex = makeHyperlexicon({ ask, door: "http://door" });
  await lex.want(["old"]);
  await lex.context(["old"]);
  assert.deepEqual(lex.log.map((x) => x.gap), ["the hyperlexicon's door (http://door) did not answer (ECONNRESET)", "the hyperlexicon's door (http://door) did not answer (ECONNRESET)"]);
});

test("an answer cut off half way is asked again", async () => {
  let asked = 0;
  const server = http.createServer((q, res) => {
    q.resume();
    q.on("end", () => {
      if (++asked === 1) { res.writeHead(200, { "content-length": "100" }); res.write("{"); setTimeout(() => res.destroy(), 20); return; }
      res.end('{"answers":[]}');
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const was = process.env.HL_DOOR;
  process.env.HL_DOOR = `http://127.0.0.1:${server.address().port}`;
  try { assert.deepEqual(await doorAsk({ asks: [] }), { answers: [] }); assert.equal(asked, 2); }
  finally { if (was === undefined) delete process.env.HL_DOOR; else process.env.HL_DOOR = was; server.closeAllConnections(); server.close(); }
});

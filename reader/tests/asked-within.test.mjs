// What is asked inside "tell me ..." (organs/asked-within.mjs). The rows are written by hand as the reader gives them, so no priors are needed.
import test from "node:test"; import assert from "node:assert/strict"; import { questionWithin } from "../organs/asked-within.mjs";
const rows = (s) => s.split(" ").map((x, i) => { const [form, upos, deprel, head, feats = ""] = x.split("/"); return { id: i + 1, form, upos, deprel, head: +head, feats }; }), q = (text, s) => questionWithin(text, rows(s)), me = "me/PRON/iobj/1/Person=1";
test("an order to tell the speaker is taken for the question that hangs on it", () => {
  assert.equal(q("tell me who painted the fence.", `tell/VERB/root/0/Mood=Imp ${me} who/PRON/nsubj/4/PronType=Int painted/VERB/ccomp/1 the/DET/det/6 fence/NOUN/obj/4 ./PUNCT/punct/1`), "who painted the fence?");
  assert.equal(q("Can you tell me what a bridge is?", "Can/AUX/aux/3 you/PRON/nsubj/3/Person=2 tell/VERB/root/0 me/PRON/iobj/3/Person=1 what/PRON/dep/3/PronType=Int a/DET/det/7 bridge/NOUN/nsubj/5 is/AUX/cop/5 ?/PUNCT/punct/3"), "what a bridge is?");
});
test("nothing else is cut open: a telling, an order with no question, somebody else told, the speaker's own matters, a lone asking word", () => {
  assert.equal(q("She told me what a bridge is.", "She/PRON/nsubj/2/Person=3 told/VERB/root/0/Mood=Ind me/PRON/iobj/2/Person=1 what/PRON/dep/2/PronType=Int a/DET/det/6 bridge/NOUN/nsubj/4 is/AUX/cop/4 ./PUNCT/punct/2"), null);
  assert.equal(q("You can tell me what a bridge is.", "You/PRON/nsubj/3/Person=2 can/AUX/aux/3 tell/VERB/root/0 me/PRON/iobj/3/Person=1 what/PRON/dep/3/PronType=Int a/DET/det/7 bridge/NOUN/nsubj/5 is/AUX/cop/5 ./PUNCT/punct/3"), null);
  assert.equal(q("tell me a story", `tell/VERB/root/0/Mood=Imp ${me} a/DET/det/4 story/NOUN/obj/1`), null);
  assert.equal(q("tell him what happened", "tell/VERB/root/0/Mood=Imp him/PRON/iobj/1/Person=3 what/PRON/nsubj/4/PronType=Int happened/VERB/ccomp/1"), null);
  assert.equal(q("tell me what my cat ate", `tell/VERB/root/0/Mood=Imp ${me} what/PRON/obj/6/PronType=Int my/PRON/nmod:poss/5/Person=1 cat/NOUN/nsubj/6 ate/VERB/ccomp/1`), null);
  assert.equal(q("tell me why", `tell/VERB/root/0/Mood=Imp ${me} why/ADV/advmod/1/PronType=Int`), null);
  assert.equal(q("who painted it?", "who/PRON/nsubj/2/PronType=Int painted/VERB/root/0 it/PRON/obj/2 ?/PUNCT/punct/2"), null);
});

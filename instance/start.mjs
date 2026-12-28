#!/usr/bin/env node
// the one reader's start step: what it did with the start's one sentence, read off the log, and its dictionary for denials opens
const told = (o) => { console.log(JSON.stringify(o)); process.exit(0); }, must = (ok, why) => { if (!ok) throw new Error(why); };
const P = await import(process.env.PHAROS_LIB), dir = process.env.STARTED_CHAIN, saying = process.env.STARTED_SAYING, source = process.env.STARTED_SOURCE, stopped = process.env.STARTED_STOPPED || null;
const h = P.open("khora", { dir, writer: "start", members: false }), entries = P.entries(h); must(saying, "no sentence was said");
const e = entries.find((x) => x.kind === "panini.saying_read" && x.body.saying === saying), got = e && JSON.parse(P.getBlob(h, e.body.records).toString("utf8"))[0]; must(got, stopped ?? "no record of the sentence");
const word = new Map(got.surface.lines.map((l) => l.split("\t")).map((c) => [got.surface.keyOfId[c[0]], c[1]])), doer = got.meaning.arcs.find((a) => a.karaka === "kartṛ"); must(doer && word.get(doer.to) === "Buck", "it does not find Buck as the doer");
const { readyLexicon } = await import("../reader/adapters/text/wiktionary-pack.js"), own = await readyLexicon("en"); must(own, "its dictionary for denials did not open"); must(own.get("whined")?.length, "its dictionary for denials does not know whined");
told({ said: "Buck is the doer of whined" });

// entry-of.js: WHAT A TABLE HOLDS UNDER A WORD, and nothing it inherits. A text may say "constructor" or "__proto__": `table[word]` then hands back a function or Object.prototype, which `??` lets through (2026-12-27:
// predicateWitness died on it, and kinds, kārakas and counts came back as functions). Every lookup in a plain object by a word of the text goes through this.
export const entryOf = (table, word) => (table != null && Object.hasOwn(table, word) ? table[word] : undefined);

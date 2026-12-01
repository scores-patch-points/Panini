// the-fold/eot-codecs.mjs — THE CODECS THIS PROCESS HAS LOADED, so that the one reader can turn every read into EOT (THE-ISTHMUS.md clause 1: material reaches
// reasoning only as EOT, decoded by its own codec). A loader (reading.js) registers a language's parser here; read-core.mjs asks here when a caller handed it none.
// Nothing is loaded or guessed in this module, so it stays page-safe. A language with no registered codec is a typed gap on the read, never another language's codec.
const loaded = new Map();
export const registerCodec = (stem, rowsOf) => { if (stem && typeof rowsOf === "function") loaded.set(stem, rowsOf); };
export const codecLoaded = (stem) => loaded.get(stem) ?? null;

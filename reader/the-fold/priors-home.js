// the-fold/priors-home.js — THE ONE HOME FOR THE PRIORS (janus).
//
// The rules of reading are Relate's, so every prior (pos · frame · role-config · morph-cues · morphology · case-marking · …) is janus's. This repository holds
// none of janus and looks for none (nexus rule 15): the folder of priors is handed in as KHORA_PRIORS_DIR and read as DATA. An absent file leaves the leg
// null, never a guessed table; no folder makes every language a typed gap, not English.
// The directory is resolved by prior-source.mjs, the one door every reading module reads a prior through (2026-10-24): under Node it
// is this path; in a page there is no directory (null) and the door fetches the vendored copy instead.
import { PRIORS_HOME } from "./prior-source.mjs";

export const PRIORS_DIR = PRIORS_HOME.dir;
export default PRIORS_DIR;

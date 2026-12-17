# Preregistration: is it demotion, or just touching the clause?

Written 17 Dec 2026, after `RESULT-CUBE-TURKISH-AGAIN.json` (all seven predictions held, the bare conditional suffix strongest). Nothing below has been computed.

## The objection

The deleted texts are the unmarked clauses. **Any** change to a clause makes the joined sentence less like that clause alone, which moves weight away from it, which is the direction called demotion. If that is all there is, a marker that does not subordinate will do the same.

## Design

The pairs of the previous run's material (`cube-turkish-pairs.py`, REUSED), leaving out pairs where either verb already ends in *-mIş*, up to 400, fixed seed. bge-m3, weight as before.

Shrinkage of a marked clause = how much weight it loses against the same sentence with nothing marked (`a, b` for a marked first clause, `b, a` for a marked second clause at the front), **averaged over the two positions.**

| Condition | Marked clause | Subordinates? |
|---|---|---|
| suffix *-(y)sA* "if" | `a-sA` | yes |
| suffix *-(y)mIş* "apparently" | `a-mIş` | **no**, same verb, same slot |
| word + suffix | `eğer a-sA` | yes |
| word + suffix | `belki a-mIş` "maybe, apparently" | **no**, same number of changes |
| word only | `belki a`, `galiba a`, `herhalde a` "maybe, probably, presumably" | no |

## Predictions that can fail

Paired over pairs, 95% interval, 5,000 draws, each required wholly above 0.

- C1. shrinkage(*-sA*) - shrinkage(*-mIş*) > 0.
- C2. shrinkage(*eğer -sA*) - shrinkage(*belki -mIş*) > 0.

## Verdict

- C1 and C2 hold: *it is not just touching the clause.* The size of the controls' own shrinkage is reported as the part of the earlier numbers that the objection does account for.
- Neither holds: *the demotion result is not supported.* The same hole is in the English, Indonesian, Persian and Chinese runs, and those claims come down with it.
- One holds: *partial*, naming which.

## Limit

*-mIş* and *belki* weaken a claim without subordinating it. A pass separates subordination from being changed and from these hedges; it does not separate subordination from "the clause is no longer asserted", because *if* also does that.

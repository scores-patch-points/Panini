# Theory: where grammar goes in the 36 slots

2026-12-29. **A theory made from meaning. Nothing in it has been measured, and nothing in the code reads it.** The placements the code uses are in `reader/kernel/universal-grammar.js` and `reader/kernel/cube.js`; where they differ from this page is listed in section 12. The marks are those of Universal Dependencies (UD), UniMorph, Pāṇini's roles, WALS and Grambank as listed in `tables/marker-translation.json`. That table holds no gloss for the marks only UniMorph has, so their meanings here are from memory.

Given by the owner: the 36 slots and what each cube is (ground, figure, pattern), that they repeat at every level, that **Void is not there**, that **NUL is non-transformation**, and the questions of the eight. The meanings of the 27 are from the public wiki (experientialontology.org, "The 27 Phase Posts" and "The Three Faces"). Where each piece of grammar goes is a reading.

## 1. The idea

Three cubes, three jobs, at every level (inside a word, word, phrase, clause, saying):

- **The 1, ground: what is held.** What the hearer and teller already have when the piece arrives.
- **The 8, figure: how a thing stands.** Three questions: is it possible, actual or both; what is it part of; is it partial or whole, one or many. Left unsaid is its own answer and never means both.
- **The 27, pattern: what happens.** Nine operators, each on a ground, a figure or a pattern.

**Words are places and grammar is movement.** A content word starts you in a slot. A mark (an ending, a particle, an order, a silence) moves you, or says how the thing stands. A phrase is wherever you end up. That is why no part of speech fixes one slot.

**The levels weigh each other.** A lower piece offers what is possible; the piece around it makes one reading probable. A settled pattern becomes the ground of the next level up.

So a grammatical concept is one of five things, and this page says which:

| written | what it is |
|---|---|
| `OP·Terrain` | a move, one of the 27 |
| `8:` | how a thing stands |
| `telling` | also on the 8, "part of what", where the "what" is the act of telling |
| `track` | keeps clear which one is meant; moves nothing |
| `form` | about the written or spoken shape, not the meaning |

The 27, for reference:

| | on a ground | on a figure | on a pattern |
|---|---|---|---|
| **Is it there?** | Void | Entity | Kind |
| NUL, SIG, INS | nothing changes; it is noticed; it is brought about | | |
| **How is it joined?** | Field | Link | Network |
| SEG, CON, SYN | cut; tied; made into one | | |
| **What does it mean?** | Atmosphere | Lens | Paradigm |
| DEF, EVA, REC | told apart; weighed; turned on itself | | |

## 2. Word classes

A home is where the word starts, not a fence.

| class | home | why |
|---|---|---|
| noun `NOUN` `N` | SIG·Kind | names a sort of thing; other marks bring it to one |
| name `PROPN` | SIG·Entity | picks out one |
| pronoun `PRON` `PRO` | SIG·Entity, and `track` | points at one already held |
| verb `VERB` `V` | CON·Link | ties its participants; its own sense then moves it anywhere |
| adjective `ADJ` | DEF·Lens | says this one is like this and not like that |
| adverb `ADV` | by kind: manner EVA·Atmosphere; place and time CON·Field; degree EVA·Lens; cause SYN·Field; attitude EVA·Lens | one label over several jobs (`AdvType` = `Man` `Loc` `Tim` `Deg` `Cau` `Mod`) |
| auxiliary `AUX` | none of its own | carries tense, aspect, mood or voice; see those |
| copula | see section 9 | five jobs in one word |
| determiner, article `DET` `ART` | SIG·Entity (the), INS·Entity (a) | held already, or brought in |
| numeral `NUM` | 8: number, by SEG·Link | cuts out so many |
| classifier `CLF` | SEG·Link | cuts a sort into countable ones |
| adposition `ADP` | CON·Field | ties a thing to a setting; its sense decides further |
| coordinator `CCONJ` `CONJ` | CON·Link | |
| subordinator, complementizer `SCONJ` `COMP` | 8: part of the clause around it; its sense in section 9 | |
| particle `PART` | none of its own | a mixed class: negation, question, focus, attitude |
| interjection `INTJ` | EVA·Atmosphere | the mood of the moment, let out |
| ideophone | EVA·Atmosphere | a feel shown, not described. Strained |
| participle `V.PTCP` | DEF·Lens | a doing used as a quality |
| converb `V.CVB` | CON·Field | a doing used as a setting |
| verbal noun, masdar `V.MSDR` | SIG·Kind | a doing named as a thing |
| punctuation, symbol, other `PUNCT` `SYM` `X` | `form` | |

## 3. Roles

Pāṇini's nine first, then the finer names other schemes use. A role is a tie to the doing, so each sits on a Link or a Field unless it is about whom something matters to.

| role | home | also called |
|---|---|---|
| kartṛ, the independent one | 8: stands on its own in the doing; the verb says what it does | agent, knower, mover |
| the one who makes another do it | INS·Entity | causer (Pāṇini's hetu in the causative) |
| karman, what it is done to | SEG·Link | patient, theme, affected, topic of telling |
| karaṇa, means | CON·Link | instrument, material used |
| sampradāna, receiver | SYN·Link | recipient |
| apādāna, what it leaves | SEG·Field | source, origin, initial place |
| adhikaraṇa, where | CON·Field | locus, path, trajectory |
| kāla, when | CON·Field | time, duration, frequency |
| hetu, because of | SYN·Field | cause, reason, condition |
| prayojana, for | EVA·Lens | purpose |
| *beyond the nine* | | |
| goal, destination | CON·Field | a new tie to a place, where source is a cut one |
| result, product | INS·Entity | what is there afterwards |
| beneficiary, maleficiary | EVA·Lens | for whom it is good or bad |
| experiencer | EVA·Lens | through whom it is felt |
| stimulus | SIG·Entity | what is noticed |
| companion | SYN·Link | co-agent, comitative |
| possessor | CON·Link; a body part or kin: 8, part of | |
| manner | EVA·Atmosphere | |
| extent, value, price | EVA·Lens | measured against something |
| attribute, predicate | DEF·Lens | |
| addressee | SIG·Entity, `telling` | vocative |

**The four causes on the 8** line up loosely with roles: made of what (material), in what form (attribute), by whom (doer, means), for what (purpose, beneficiary). One small earlier test did not support the material one.

**The kartṛ is not the one who causes.** Pāṇini defines it as the independent participant (P. 1.4.54). "Omar cancelled the visit" brings something about; "Maria knows" and "the parts arrived" do not, and all three have one. Causing comes from the verb. An earlier version of this page put every doer at INS·Entity, which was wrong.

**Doer and done-to are not opposite ends of one scale.** Which of them is the figure is a separate matter: see voice.

## 4. Case

A case is a role or a place said by an ending. The same case does several jobs in most languages, so this is its plainest job.

| cases | home |
|---|---|
| `Nom` `Abs` `NOMS` | the figure of the clause; no role by itself |
| `Erg` | the independent participant, where there is also a done-to |
| `Acc` | SEG·Link, what it is done to |
| `Dat` | SYN·Link, receiver |
| `Gen` `REL` | CON·Link |
| `Par` | 8: partial |
| `Ins` | CON·Link |
| `Com` `PROPR` | SYN·Link, with |
| `Abe` `PRIV` | SIG·Void, without |
| `Ben` | EVA·Lens |
| `PRP` | EVA·Lens, purpose |
| `AVR` | EVA·Lens, for fear of |
| `Cau` | SYN·Field |
| `Cns` | EVA·Lens, in exchange for |
| `Voc` | SIG·Entity, `telling` |
| `Ess` `FRML` | DEF·Lens, as |
| `Tra` | INS·Entity, becoming |
| `Equ` `Cmp` `COMPV` | EVA·Lens |
| `Dis` | SEG·Network, one each |
| `Tem` | CON·Field, when |
| at rest: `Loc` `Ine` `Ade` `Sup` `Sub` `AT` `IN` `ON` `ONHR` `ONVR` `INTER` `POST` `ANTE` `APUD` `CIRC` `SUB` | CON·Field |
| toward: `All` `ALL` `Ill` `Lat` `Add` `Sbl` `Spl` `Ter` `VERS` `APPRX` | CON·Field, a tie being made |
| away: `Abl` `Ela` `Del` `Sbe` | SEG·Field |
| through: `Per` `PROL` `TRANS` `BYWAY` | CON·Field, along it |
| near or far: `PRX` `REM` | `telling` |

Which side of a thing (in, on, under, behind) is not separated by the slots. The case keeps that itself.

## 5. The nominal marks

| concept | home |
|---|---|
| **Number** `Sing` `Dual` `Tri` `Pauc` `Plur` `Grpa` `Grpl` `GRPL` `GPAUC` `Count` | 8: one, two, three, few, many |
| collective `Coll`, singulative | 8: holistic; one taken out of it |
| inverse number `Inv` `INVN`, plural only `Ptan` | `form` over number: the mark, not the count |
| associative plural ("Anna and hers") | 8: one, with what she is part of |
| **Numerals** `Card` | 8: number |
| ordinal `Ord` | SEG·Network, a place in an order |
| times `Mult` | aspect: many times |
| fraction `Frac` | 8: partial |
| sets, one each, range `Sets` `Dist` `Range` | 8: holistic; SEG·Network; 8: both ends |
| **Definite** `Def` | SIG·Entity |
| specific `Spec`, not specific `NSPEC` | INS·Entity actual; INS·Entity possible |
| indefinite `Ind` | INS·Entity |
| construct `Cons`, `Definite=Com` | CON·Link, waiting for its owner |
| generic | SIG·Kind |
| mass noun | 8: no number asked; ground |
| **Quantifiers**: all `Tot`; some; none `Neg`; each | 8: holistic; partial; SIG·Void; SEG·Network |
| **Pronoun kinds**: personal `Prs` | SIG·Entity, `telling` |
| demonstrative `Dem`, article `Art` | SIG·Entity |
| asking `Int` | INS·Void |
| relative `Rel` | `track`, across a clause edge |
| indefinite `PronType=Ind` | INS·Entity, possible |
| emphatic `Emp`, exclaiming `Exc` | 8: this one of the possible; EVA·Atmosphere |
| each other `Rcp`, `Con` | CON·Link both ways; section 7 |
| **Reflexive** `Reflex` | REC·Lens. Strained: the tie comes back to its start, and REC has no Link |
| **Possession** `Poss` `PSSD` | CON·Link |
| can be parted `ALN`, cannot `NALN` | CON·Link; 8: part of |
| **Gender, noun class, animacy** `Gender` `NounClass` `Animacy` `Masc` `Fem` `Neut` `Com` `Anim` `Inan` `Hum` `Nhum`, Bantu, Wolof and Nakh classes | `track`. A class that adds meaning (a small one, a long one): DEF·Lens |
| **Comparison** `Pos` `Equ` `Cmp` `Sup` `RL` | EVA·Lens; the most of all, over a whole set |
| absolute `Abs`, intensive | EVA·Lens, against no named other |
| diminutive, augmentative `Dim` `Aug` | EVA·Lens: size, and often fondness or scorn |

## 6. The act of telling

Person, tense, near and far, witnessed or heard, and politeness look like five departments of grammar. Here they are one question: **how what is told stands to the telling.** On the 8 this is "part of what", where the "what" is the telling itself. Jakobson called this family shifters.

| concept | how it stands to the telling |
|---|---|
| **Person** `1` `2` | in it: the one telling, the one told |
| `3`, nearer and further third `4` `PROXI` `OBVI` | outside it; the split is `track` |
| no person `0` | SIG·Void: no one there to name |
| **We**: with you `In` `INCL`, without you `Ex` `EXCL` | many, and whether the hearer is part of it |
| speaker of a report `LOG` | `track`, to the one quoted |
| **Tense** `Past` | actual, and the two times differ |
| `Pres` | actual, and they do not |
| `Fut` | possible, weighed probable |
| how long ago `IMMED` `HOD` `1DAY` `RCT` `RMT` | past, with distance |
| past before a past `Pqp`, past-in-progress `Tense=Imp` | two steps; past plus aspect |
| timeless | SIG·Kind |
| **Near and far** `Prox` `Med` `Remt` `Nvis` `NVIS` `VIS` `PROX` `MED` `REMT` | in the teller's surroundings, or not |
| above, level, below `Abv` `Even` `Bel` `ABV` `EVEN` `BEL` | CON·Field, from the teller |
| from whom `DeixisRef` `REF1` `REF2` `NOREF` | whose surroundings |
| already mentioned `PHOR` | `track` |
| **How it is known**: `Fh` `DRCT` `SEN` `VISU` `NVSEN` `AUD` | the teller was part of it |
| heard `Nfh` `QUOT` `RPHT` `HRSY` | part of someone else's telling |
| worked out `INFER` `ASSUM` | EVA·Lens, by the teller |
| **Politeness** `Infm` `Form` `Elev` `Humb` `POL` `MPOL` `LOW` `HIGH` `STELV` `STSUPR` `COL` | EVA·Lens for the hearer; often made by borrowing number or person |
| avoidance and literary styles `AVOID` `LIT` `FOREG` | choice of register: EVA·Atmosphere |

This would explain why these marks fuse with one another. `FALSIFY-PLACEMENTS.md` found evidentials entangled with tense, and mood with person. That was known before this was written, so it is no support; it is a reason to test it.

## 7. The verbal marks

| concept | home |
|---|---|
| **Aspect** is how the doing sits: ground, figure or pattern | |
| whole `Perf` `PFV` | figure |
| from inside `Imp` `Prog` `IPFV` | ground; 8: partial |
| habit, repeating `Hab` `Iter` | pattern: SIG·Kind; 8: many |
| about to `Prosp` | possible, near |
| perfect `PRF` ("has gone") | figure then, ground now |
| in sequence `Aspect=Cons` | `track`: next in the line |
| **Kind of doing**: state `STAT` | NUL·Entity: goes on, unchanged |
| dynamic, activity, lasting `DYN` `ACTY` `DUR` | goes on as change, no end given |
| reaching an end `TEL` `ACCMP`, not `ATEL` | 8: whole; partial |
| at a point `ACH` `PCT`, once `SEMEL` | figure |
| begin, stop | INS·Entity; SEG·Link |
| still; again; no longer | NUL·Entity; 8: many; a staying denied |
| **Voice** changes which end is the figure, not the slot | |
| active, direct `Act` `Dir` | doer as figure |
| passive `Pass`, `PFOC` | done-to as figure, doer to the ground |
| antipassive `Antip` | done-to to the ground |
| inverse `Voice=Inv` | the lesser acts on the greater, as ranked by `telling` |
| middle `Mid` | REC·Lens, as reflexive; often only `form` |
| focus voices `Lfoc` `Bfoc` `AGFOC` `ACFOC` `IFOC` `CFOC` | place, beneficiary, doer, companion, means, moved thing as figure |
| reciprocal `Rcp` `RECP` | CON·Link, both ways |
| **How many places a verb opens** `IMPRS` `INTR` `TR` `DITR` `Subcat` | 8: none, one, two, three that could be filled |
| causative `Cau` `CAUS` | INS·Entity, laid around another doing |
| applicative `APPL` | CON·Link, one more tie brought in |
| reflexive verb `REFL` | REC·Lens |
| **Verb forms**: finite `Fin` | stands alone as a clause |
| infinitive `Inf` | possible, part of another clause |
| supine `VerbForm=Sup` | EVA·Lens, purpose |
| participle `Part`, gerundive `Gdv` | DEF·Lens; with possible |
| converb `Conv` | CON·Field |
| gerund, verbal noun `Ger` `Vnoun` | SIG·Kind |
| not finite `NFIN` | part of another clause |
| serial verbs, light verbs | SYN·Link, several words in one doing |
| noun taken into the verb | SYN·Link, one level down |
| motion to or from the teller | `telling` |

## 8. Mood, negation, question

Mood is possible or actual, plus who weighs it.

| concept | home |
|---|---|
| indicative, real `Mood=Ind` `REAL` `DECL` | 8: actual |
| irrealis, subjunctive `Irr` `Mood=Sub` | 8: possible |
| can: able to `Pot` | 8: possible, for this one |
| can, may: allowed to `PERM` | possible, weighed by a rule: EVA·Paradigm |
| may be, likely `LKLY` | possible, weighed by the teller: EVA·Lens |
| conditional `Cnd`, simulative `SIM` | possible, on a ground: SYN·Field; as if: EVA·Lens |
| command, let him, let us `Mood=Imp` `Jus` | possible, wanted by the teller: EVA·Lens |
| wish, desire, intend `Opt` `Des` `INTEN` | EVA·Lens, of teller or doer |
| purpose `Prp` `AUPRP` `AUNPRP` `PURP` | EVA·Lens |
| must, a rule ("he must pay") `Nec` `OBLIG` `DEB` | possible, weighed by a rule: EVA·Paradigm |
| must, a conclusion ("he must be home") `DED` | taken as actual by working it out: EVA·Lens |
| quoted `Qot` | `telling`, someone else's |
| surprise `Adm` | actual, where the ground did not hold it possible |
| **yes or no?** `Mood=Int` `INT` | 8: both offered, one wanted |
| **who, what, where?** | INS·Void: a gap opened, with the shape of the answer |
| **Negation** `Polarity=Neg` | no home: see below |
| affirmation `Polarity=Pos` | 8: actual, where it could have been denied |

**"Not" denies the move on offer. The slot is where that leaves you.**

| said | denies | leaves |
|---|---|---|
| she didn't go | a change | NUL·Entity |
| she didn't stay | a staying | some change, which one unsaid |
| there is no key | that there is one | SIG·Void |
| nobody writes now | that a custom holds | a kind lost: INS·Void at the level of the custom |
| not a doctor | what she is | DEF·Lens |
| not Anna but Ben | which one | SEG·Link |
| she can't | a possible | the 8 |
| don't | a wanted doing | EVA·Lens |

**Losing is one event at two levels.** From the thing: a tie is cut, SEG·Link. From what held it: an absence is made, INS·Void, and then noticed, SIG·Void. Destroyed is the same cut one level down. Still findable or not is possible or not, on the 8. The ground still holding it is what separates lost from never there.

## 9. Joining clauses, and "is"

| concept | home |
|---|---|
| **is**: the same one ("the morning star is Venus") | NUL·Entity: nothing changes between the two |
| is a kind of | SIG·Kind |
| is like this | DEF·Lens |
| is somewhere | CON·Field |
| there is | SIG·Entity |
| apposition | as "the same one" |
| **and** | CON·Link |
| **or** | 8: several possible |
| **but** | DEF·Atmosphere: not what the ground led to |
| **nor** | "not", over each |
| because, if, so | SYN·Field |
| although | SYN·Field, denied |
| when, while, before `SIMMA` `SEQMA` | CON·Field |
| so that | EVA·Lens |
| than, as `ConjType=Comp` | EVA·Lens |
| a clause as a thing said, thought or wanted | 8: part of; its teller is whoever holds it |
| relative clause, picking out; adding | DEF·Lens; CON·Link |
| chained clauses, same or other subject `SS` `SSADV` `DS` `DSADV` `OR` | `track` |
| loosely set beside | CON·Field, unsaid |
| something left out | the ground holds it |

## 10. What the saying does

| concept | home |
|---|---|
| **topic** `TOP` | the ground of the clause |
| **focus** `FOC` | 8: this one actual, of several possible |
| contrast | DEF·Lens |
| given; new | SIG·Entity; INS·Entity |
| cleft ("it was Ben who") | focus, given its own clause |
| pointing back (anaphora), agreement, `Argument Marking` | `track` |
| calling | SIG·Entity |
| hesitation, repair | `form`; the repair itself, SEG·Link one level down |
| quoting | `telling` inside a telling |
| irony; talking about the words | REC·Lens |
| proverb | SIG·Kind; as a guide for living, EVA·Paradigm |
| naming a new word; a rule about rules | INS·Kind; REC·Paradigm |

**Inside a word**, the same slots one level down. Making a new word: INS·Kind. Compounding: SYN·Link. Doubling: 8, many, or EVA·Lens for force. Whether it is an ending, a prefix, a tone or an order is `form`: how a step is made, not which step. The same holds for word order between languages.

## 11. The relations of a parse

UD's relations say how a word hangs, which offers a role but does not settle it.

| relations | reading |
|---|---|
| `nsubj` `csubj` | the figure of the clause; role by voice |
| `obj` `ccomp` `xcomp` | SEG·Link; the clauses also 8: part of |
| `iobj` | SYN·Link |
| `obl` | CON·Field until its marker says more |
| `nmod` | CON·Link |
| `amod` `acl` | DEF·Lens |
| `nummod` `clf` `det` | as numeral, classifier, determiner |
| `appos` | NUL·Entity |
| `advmod` `advcl` | as adverb; as clause joining |
| `conj` `cc` | CON·Link |
| `compound` `flat` `fixed` | SYN·Link, one level down |
| `case` `mark` `aux` `cop` | the step itself, not a place |
| `vocative` | SIG·Entity |
| `discourse` | EVA·Atmosphere |
| `expl` | SIG·Void: a seat with no one in it |
| `dislocated` | topic: the ground |
| `parataxis` `list` | CON·Field, unsaid |
| `orphan` | the ground holds the missing head |
| `root` | what the clause ends up as |
| `reparandum` `goeswith` `punct` `dep` | `form`, or not known |

## 12. Where this differs from the code

The code's table came first. Its `measured` entries were tallied from Ancient Greek endings; its `declared` ones, like these, were placed by rule. The code is unchanged.

- **NUL.** The code uses NUL for absence and for telling kinds apart (gender, noun class, adjectives; person 0; existentials). Under the owner's ruling NUL is non-transformation, so these move: gender to `track`, adjectives to DEF·Lens, person 0 to SIG·Void.
- **Tense** is REC·Paradigm, EVA·Lens and SYN·Network there; here a comparison with the telling. **Person** is SIG and INS there; here the same comparison.
- **Number** is SIG by grain there; here on the 8.
- **Polarity** is DEF·Atmosphere there; here it has no home.
- **Mood** is mostly EVA there; here possible or actual, with EVA only where someone weighs or wants.
- **Voice** is REC and EVA there; here it changes the figure.
- **Doer and done-to** are both SEG·Link there as relations; here the independent participant (the 8) and SEG·Link.
- **Nouns** are SIG·Entity there; here SIG·Kind. **Conjunctions** are SEG·Link there; here CON·Link and by sense. **Numerals** are DEF·Lens there; here the 8.
- **"Will", "can" and "must"** are possible here. The reader's English pack (`grammar-packs.js`) holds a clause back only for "may", "might", "could" and "would", so "the invoice will be paid on Friday" counts as stated. Unresolved.
- **The same in both:** names and pronouns SIG·Entity, verbs CON·Link, adpositions CON·Field, interjections EVA·Atmosphere, comparison EVA·Lens, politeness EVA·Lens, transformative case INS·Entity, ablative SEG·Field.

The 8 is placed separately in `tables/marker-translation.json`. This page agrees with it on number, on possible and actual, and on "we" being about the hearer, and shares its weak spots: `FALSIFY-PLACEMENTS.md` found against placing person and evidentials on inside or outside as independent marks.

## 13. What is left over

**Slots no mark reaches** (six): NUL·Void, NUL·Kind, CON·Network, SYN·Network, DEF·Paradigm, REC·Atmosphere. They look like the work of whole passages: still nothing there, a custom that holds, rules compared, habits making a system, one worldview told from another, a mood feeding itself. DEF·Atmosphere ("but") and REC·Paradigm are reached by one concept each, INS·Kind and EVA·Paradigm by two or three.

**Strained:** reflexives and the middle at REC·Lens; ideophones; "because" and "if" at SYN·Field, a slot the wiki says has almost no verbs; which side of a thing (in, under, behind), which nothing here separates.

**Crowded:** EVA·Lens holds wanting, purpose, for whom, comparison, price and politeness. CON·Field holds every place and time. A slot this full tells little by itself. The mark must always be kept beside the slot.

**Too easy.** Almost everything found a place. A scheme that takes everything has not been tested by that.

## 14. What would show it wrong

- Two marks placed in one slot that languages never express alike, while marks in different slots often share a form. Semantic maps (which jobs one marker covers, across languages) are the outside witness, and were not consulted.
- A mark that is no move, no answer on the 8, not about the telling, not tracking and not form.
- The family in section 6 fusing into one ending no more than random families of the same size do. Mood with person and evidence with tense were known beforehand and cannot count. A likely failure is known too: person fuses with number in very many languages, and number is not in the family.
- What "not" leaves behind not following from the move it denies.
- "Not" with one steady result whatever it is put on.

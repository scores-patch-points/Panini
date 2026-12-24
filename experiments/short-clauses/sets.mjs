// fresh sets, written 2026-12-24 before any change to the reader. q: [sentence, predicate word, subject word]; v: [sentence, verb, subject]
export const questions = [
  ["Is the soup hot?", "hot", "soup"], ["Is the river deep?", "deep", "river"], ["Is the window clean?", "clean", "window"], ["Is the road dry?", "dry", "road"],
  ["Is the lamp bright?", "bright", "lamp"], ["Is some bird blue?", "blue", "bird"], ["Is some metal soft?", "soft", "metal"], ["Is every circle round?", "round", "circle"],
  ["Is every bird warm?", "warm", "bird"], ["Is the knife sharp?", "sharp", "knife"], ["Is the box empty?", "empty", "box"], ["Is the water cold?", "cold", "water"],
  ["Is the sky dark?", "dark", "sky"], ["Was the bread stale?", "stale", "bread"], ["Are the roads safe?", "safe", "roads"], ["Is every triangle a shape?", "shape", "triangle"],
  ["Is every whale a mammal?", "mammal", "whale"], ["Is some fish a shark?", "shark", "fish"], ["Is the teacher a poet?", "poet", "teacher"], ["Is every oak a tree?", "tree", "oak"],
  ["Is the floor flat?", "flat", "floor"], ["Is the tea sweet?", "sweet", "tea"], ["Was the night calm?", "calm", "night"], ["Is every prime odd?", "odd", "prime"],
];
export const clauses = [
  ["Fido growls.", "growls", "Fido"], ["Anna sings.", "sings", "Anna"], ["Felix purrs.", "purrs", "Felix"], ["Maria swims.", "swims", "Maria"],
  ["Bruno sleeps.", "sleeps", "Bruno"], ["Polly squawks.", "squawks", "Polly"], ["Otto snores.", "snores", "Otto"], ["Lena dances.", "dances", "Lena"],
  ["Hugo coughs.", "coughs", "Hugo"], ["Nora laughs.", "laughs", "Nora"], ["Sam jumps.", "jumps", "Sam"], ["Ivan walks.", "walks", "Ivan"],
  ["Clara smiles.", "smiles", "Clara"], ["Boris yawns.", "yawns", "Boris"], ["Emma cries.", "cries", "Emma"], ["Peter waits.", "waits", "Peter"],
  ["Luna howls.", "howls", "Luna"], ["Max limps.", "limps", "Max"], ["Greta whistles.", "whistles", "Greta"], ["Oscar falls.", "falls", "Oscar"],
  ["If Fido growls, Anna sings.", "sings", "Anna", ["growls", "Fido"]], ["If Otto snores, Lena wakes.", "wakes", "Lena", ["snores", "Otto"]],
  ["When Polly squawks, Hugo laughs.", "laughs", "Hugo", ["squawks", "Polly"]], ["If Max limps, Clara waits.", "waits", "Clara", ["limps", "Max"]],
];
// ordinary statements and others that must stay as they are (their parse is recorded before the change and compared after)
export const keep = [
  "The cat sat on the mat.", "Socrates is a man.", "All men are mortal.", "The ground is wet.", "If it rains, the ground is wet.", "Is Socrates mortal?", "Is the door open?",
  "Mary gave the book to John.", "The dog chased the cat.", "John loves Mary.", "She opened the window.", "The farmer sold the horse.", "Tom runs.", "Birds fly.",
  "The old man walked slowly to the river.", "Anna works at Acme.", "The king did not come.", "Every square is a polygon.", "Some animals are black.", "No bird is a fish.",
  "The price of oil rose sharply last week.", "He said that the bridge was closed.", "The children are playing in the garden.", "Water boils at 100 degrees.",
  "Apple stock.", "Enron employees.", "Kind regards.", "Great service!", "Stone walls.", "Summer nights.", "The city council.", "Tax returns.",
  "Does Tweety fly?", "Did the king come?", "Who wrote the letter?", "Where is the station?", "Is it raining?", "Are you happy?", "Was he a doctor?", "Is this the end?",
];
// fresh, written 2026-12-24: a name the dictionary also (or only) holds as a common word, where a subject stands. [sentence, predicate, name]
export const names = [["Does Rusty bark?", "bark", "Rusty"], ["Did Sunny leave?", "leave", "Sunny"], ["Does Misty sing?", "sing", "Misty"], ["Will Sandy swim?", "swim", "Sandy"], ["Can Hardy come?", "come", "Hardy"], ["Does Dusty sleep?", "sleep", "Dusty"],
  ["Is Stormy asleep?", "asleep", "Stormy"], ["Did Lucky win?", "win", "Lucky"], ["Does Fluffy purr?", "purr", "Fluffy"], ["Is Happy a dwarf?", "dwarf", "Happy"], ["Does Smoky growl?", "growl", "Smoky"], ["Did Curly laugh?", "laugh", "Curly"],
  ["Rusty does not bark.", "bark", "Rusty"], ["Sunny did not leave.", "leave", "Sunny"], ["Fluffy does not purr.", "purr", "Fluffy"], ["Lucky did not win.", "win", "Lucky"]];
// SEEN, never fresh: the faults as they were reported (the coordinator's battery and the first report). They show a fault and prove nothing.
export const seen = ["Rex barks.", "Birds rarely sing.", "Is Alice taller than Carol?", "If 17 times 3 is 51, Tom wins.", "Is every square a polygon?", "Tweety is a penguin.", "How many apples do Tom and Mary have?", "Does Tweety fly?", "Is the ground wet?",
  "If Rex barks, Tom runs.", "Tweety does not fly.", "What is 17 times 24?", "Unless 10 is prime, Kim stays.", "The old dog barks at the cat every night."];
// fresh, written 2026-12-24 before the own-lemma reading was run on any of them: a present-tense verb that is its own lemma and ends as an inflected form does. [sentence, verb]
export const lemmas = [["Bees sting.", "sting"], ["Vines cling to the wall.", "cling"], ["Doors swing.", "swing"], ["Bells ring.", "ring"], ["Farmers shed tears.", "shed"], ["Priests bless the crowd.", "bless"], ["Children kiss their mothers.", "kiss"], ["Couples wed in June.", "wed"],
  ["Engineers embed sensors.", "embed"], ["Wolves heed the call.", "heed"], ["Snakes hiss.", "hiss"], ["Players toss the ball.", "toss"], ["Clouds amass.", "amass"], ["Storms bring rain.", "bring"], ["Nettles sting.", "sting"], ["Boys fling stones.", "fling"],
  ["Mothers wring their hands.", "wring"], ["Rivers recede.", "recede"], ["Plants need water.", "need"], ["Rumours spread.", "spread"]];
// SEEN, reported 2026-12-24 from the install (after its codec was changed at 08:34): the same family in English and in three more languages. [language, sentence]
export const seenAcross = [["eng", "Socrates is a man."], ["eng", "Tweety is a bird."], ["eng", "Rex is a dog."], ["eng", "Dogs chase cats."], ["fra", "Les professeurs lisent des livres."], ["fra", "Les baleines sont des mammifères."],
  ["hin", "पक्षी उड़ते हैं।"], ["rus", "Сократ — человек."], ["rus", "Дети не едят хлеб."], ["fra", "Paul dort."], ["spa", "Moby nada."], ["eng", "Is Ann taller than Cy?"], ["eng", "Ann is taller than Cy."], ["rus", "Каждая собака любит мясо."], ["eng", "When the bell rings, the dogs bark."], ["eng", "Do the dogs bark?"], ["rus", "Если идёт дождь, улица мокрая."], ["rus", "Улица мокрая?"], ["eng", "Is the key in the drawer?"], ["eng", "The key is not in the box."], ["hin", "क्या सड़क गीली होती है?"]];

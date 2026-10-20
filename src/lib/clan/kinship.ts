import type { Gender, PublicPerson } from "./types";

export type KinKind = "self" | "blood" | "affine" | "hadam" | "none";

export type KinSlot =
  | "self"
  | "parent"
  | "ancestor"
  | "sibling"
  | "uncle"
  | "cousin"
  | "child"
  | "descendant"
  | "nibling"
  | "spouse"
  | "inlaw"
  | "hadam"
  | "distant"
  | "none";

export type KinGroup = "up" | "uncle" | "side" | "cousin" | "down" | "home" | "far" | "none";

export type KinStep = { personId: number; relation: string };

export type Kinship = {
  kind: KinKind;
  slot: KinSlot;
  term: string;
  detail: string;
  steps: KinStep[];
  closeness: number;
};

type Side = "father" | "mother";

type Anc = {
  depth: number;
  links: Side[];
  path: number[];
};

const POSS: Record<string, string> = {
  аав: "аавын",
  ээж: "ээжийн",
  ах: "ахын",
  эгч: "эгчийн",
  "эр дүү": "эр дүүгийн",
  "эм дүү": "эм дүүгийн",
  дүү: "дүүгийн",
  "ах, дүү": "ах дүүгийн",
  "эгч, дүү": "эгч дүүгийн",
  хүү: "хүүгийн",
  охин: "охины",
  хүүхэд: "хүүхдийн",
  өвөө: "өвөөгийн",
  эмээ: "эмээгийн",
  "нагац өвөө": "нагац өвөөгийн",
  "нагац эмээ": "нагац эмэгийн",
  "элэнц өвөө": "элэнц өвөөгийн",
  "элэнц эмээ": "элэнц эмэгийн",
  "нагац элэнц өвөө": "нагац элэнц өвөөгийн",
  "нагац элэнц эмээ": "нагац элэнц эмэгийн",
  "хуланц өвөө": "хуланц өвөөгийн",
  "хуланц эмээ": "хуланц эмэгийн",
  "нагац хуланц өвөө": "нагац хуланц өвөөгийн",
  "нагац хуланц эмээ": "нагац хуланц эмэгийн",
};

export function kinGroup(kin: Kinship): KinGroup {
  switch (kin.slot) {
    case "parent":
    case "ancestor":
      return "up";
    case "uncle":
      return "uncle";
    case "sibling":
      return "side";
    case "cousin":
      return "cousin";
    case "child":
    case "descendant":
    case "nibling":
      return "down";
    case "spouse":
    case "inlaw":
    case "hadam":
      return "home";
    case "distant":
      return "far";
    default:
      return "none";
  }
}

export const KIN_GROUPS: { id: KinGroup; title: string }[] = [
  { id: "up", title: "Эцэг эх, өвөг" },
  { id: "uncle", title: "Авга, нагац" },
  { id: "side", title: "Ах, эгч, дүү" },
  { id: "cousin", title: "Үеэл" },
  { id: "down", title: "Хүүхэд, ач, зээ" },
  { id: "home", title: "Хань, хадам" },
  { id: "far", title: "Хол хамаатан" },
  { id: "none", title: "Холбоос олдсонгүй" },
];

export function relate(ego: PublicPerson, other: PublicPerson, people: PublicPerson[]): Kinship {
  if (ego.id === other.id) {
    return { kind: "self", slot: "self", term: "Өөрөө", detail: "Нэг хүн.", steps: [], closeness: 0 };
  }
  const byId = indexPeople(people);
  const blood = bloodKin(ego, other, byId);
  if (blood) return blood;

  const otherPartner = partnerOf(other, byId, people);
  const egoPartner = partnerOf(ego, byId, people);

  if (otherPartner?.id === ego.id) {
    const term = spouseTerm(other.gender);
    return {
      kind: "affine",
      slot: "spouse",
      term,
      detail: "Хань ижил.",
      steps: [
        { personId: ego.id, relation: "эхлэл" },
        { personId: other.id, relation: term },
      ],
      closeness: 1,
    };
  }

  const throughOtherSpouse = otherPartner ? bloodKin(ego, otherPartner, byId) : null;
  const throughEgoSpouse = egoPartner ? bloodKin(egoPartner, other, byId) : null;

  if (throughOtherSpouse && (!throughEgoSpouse || throughOtherSpouse.closeness <= throughEgoSpouse.closeness)) {
    const term = inlawTerm(throughOtherSpouse, other.gender);
    return {
      kind: "affine",
      slot: "inlaw",
      term,
      detail: `${nameOf(otherPartner!)} бол ${throughOtherSpouse.term}. Түүний ${other.gender === "female" ? "гэргий" : "нөхөр"}.`,
      steps: [...throughOtherSpouse.steps, { personId: other.id, relation: term }],
      closeness: throughOtherSpouse.closeness + 1,
    };
  }

  if (throughEgoSpouse && egoPartner) {
    const term = hadamTerm(throughEgoSpouse.term);
    return {
      kind: "hadam",
      slot: "hadam",
      term,
      detail: `Ханьгийн тал: ${throughEgoSpouse.detail}`,
      steps: [
        { personId: ego.id, relation: "эхлэл" },
        { personId: egoPartner.id, relation: spouseTerm(egoPartner.gender) },
        ...throughEgoSpouse.steps.slice(1),
      ],
      closeness: throughEgoSpouse.closeness + 1,
    };
  }

  return {
    kind: "none",
    slot: "none",
    term: "Шууд холбоосгүй",
    detail: "Эцэг, эх, ханьгаар холбосон мөр алга.",
    steps: [
      { personId: ego.id, relation: "эхлэл" },
      { personId: other.id, relation: "холбоосгүй" },
    ],
    closeness: 100,
  };
}

export function relationsOf(ego: PublicPerson, people: PublicPerson[]) {
  return people
    .filter((person) => person.id !== ego.id)
    .map((person) => ({ person, kin: relate(ego, person, people) }))
    .sort((a, b) => a.kin.closeness - b.kin.closeness || a.person.givenName.localeCompare(b.person.givenName, "mn"));
}

function bloodKin(ego: PublicPerson, other: PublicPerson, byId: Map<number, PublicPerson>): Kinship | null {
  const fromEgo = ancestors(ego, byId);
  const fromOther = ancestors(other, byId);
  let best: { id: number; ego: Anc; other: Anc } | null = null;
  for (const [id, egoAnc] of fromEgo) {
    const otherAnc = fromOther.get(id);
    if (!otherAnc) continue;
    if (!best || betterCa(egoAnc, otherAnc, best.ego, best.other, id, best.id)) {
      best = { id, ego: egoAnc, other: otherAnc };
    }
  }
  if (!best) return null;

  const dEgo = best.ego.depth;
  const dOther = best.other.depth;
  const closeness = dEgo + dOther;
  const stepsOf = (extra?: KinStep[]) => extra ?? buildSteps(ego, other, best.ego, best.other, byId);

  if (dOther === 0) {
    const term = ancestorTerm(best.ego.links, other.gender);
    return pack("blood", dEgo === 1 ? "parent" : "ancestor", term, ancestorDetail(best.ego.links), stepsOf(), closeness);
  }

  if (dEgo === 0) {
    const downs = descend(best.other, other.id, byId);
    const term = descendantTerm(downs);
    return pack("blood", downs.length === 1 ? "child" : "descendant", term, descendantDetail(downs), stepsOf(), closeness);
  }

  if (dEgo === 1 && dOther === 1) {
    const term = siblingTerm(ego, other);
    return pack("blood", "sibling", term, capPhrase(siblingPhrase(ego, other)), stepsOf(), closeness);
  }

  if (dOther === 1 && dEgo >= 2) {
    const owner = byId.get(best.ego.path[dEgo - 2]);
    const ancLinks = best.ego.links.slice(0, -1);
    const side = best.ego.links[0];
    if (!owner || !side) return null;
    const word = siblingWord(other, owner);
    const term =
      ancLinks.length === 1 ? uncleTerm(side, other, owner) : `${possesive(ancestorTerm(ancLinks, owner.gender))} ${word}`;
    return pack("blood", "uncle", term, collateralDetail(best.ego, best.other, other, byId, ego), stepsOf(), closeness);
  }

  if (dEgo === 1 && dOther >= 2) {
    const downs = descend(best.other, other.id, byId);
    const term = niblingTerm(downs);
    return pack("blood", "nibling", term, collateralDetail(best.ego, best.other, other, byId, ego), stepsOf(), closeness);
  }

  const degree = Math.min(dEgo, dOther) - 1;
  const removal = Math.abs(dEgo - dOther);
  const olderGen = dOther < dEgo;
  const side = best.ego.links[0] ?? "father";
  const detail = collateralDetail(best.ego, best.other, other, byId, ego);

  if (degree === 1 && removal === 0) {
    return pack("blood", "cousin", cousinTerm(ego, other), detail, stepsOf(), closeness);
  }
  if (degree === 1 && removal === 1 && olderGen) {
    const term = side === "mother" ? "ээжийн үеэл" : "аавын үеэл";
    return pack("blood", "cousin", term, detail, stepsOf(), closeness);
  }
  if (degree === 1 && removal === 1 && !olderGen) {
    return pack("blood", "cousin", `үеэлийн ${childNoun(other.gender)}`, detail, stepsOf(), closeness);
  }
  if (removal === 0) {
    return pack("blood", "distant", distantSameGen(degree, ego, other), detail, stepsOf(), closeness);
  }
  return pack(
    "blood",
    "distant",
    `${degree}-р үеэл, ${removal} үе ${olderGen ? "ахмад" : "дүү"}`,
    detail,
    stepsOf(),
    closeness,
  );
}

function pack(kind: KinKind, slot: KinSlot, term: string, detail: string, steps: KinStep[], closeness: number): Kinship {
  return { kind, slot, term, detail, steps, closeness };
}

function betterCa(aEgo: Anc, aOther: Anc, bEgo: Anc, bOther: Anc, aId: number, bId: number) {
  const aSum = aEgo.depth + aOther.depth;
  const bSum = bEgo.depth + bOther.depth;
  if (aSum !== bSum) return aSum < bSum;
  const aFather = aEgo.links[0] === "father" ? 0 : 1;
  const bFather = bEgo.links[0] === "father" ? 0 : 1;
  if (aFather !== bFather) return aFather < bFather;
  return aId < bId;
}

function ancestors(start: PublicPerson, byId: Map<number, PublicPerson>) {
  const map = new Map<number, Anc>();
  map.set(start.id, { depth: 0, links: [], path: [] });
  const queue = [start.id];
  while (queue.length) {
    const id = queue.shift();
    if (id == null) break;
    const node = byId.get(id);
    const anc = map.get(id);
    if (!node || !anc) continue;
    const next: [Side, number | null][] = [
      ["father", node.fatherId],
      ["mother", node.motherId],
    ];
    for (const [link, parentId] of next) {
      if (!parentId || map.has(parentId) || !byId.has(parentId)) continue;
      map.set(parentId, { depth: anc.depth + 1, links: [...anc.links, link], path: [...anc.path, parentId] });
      queue.push(parentId);
    }
  }
  return map;
}

function descend(anc: Anc, personId: number, byId: Map<number, PublicPerson>) {
  const ids = [...anc.path.slice(0, -1)].reverse().concat(personId);
  return ids.map((id) => byId.get(id)).filter((person): person is PublicPerson => Boolean(person));
}

function buildSteps(ego: PublicPerson, other: PublicPerson, egoAnc: Anc, otherAnc: Anc, byId: Map<number, PublicPerson>): KinStep[] {
  const steps: KinStep[] = [{ personId: ego.id, relation: "эхлэл" }];
  if (otherAnc.depth === 0) {
    egoAnc.path.forEach((id, index) => {
      steps.push({ personId: id, relation: egoAnc.links[index] === "father" ? "аав" : "ээж" });
    });
    return steps;
  }
  if (egoAnc.depth === 0) {
    for (const person of descend(otherAnc, other.id, byId)) {
      steps.push({ personId: person.id, relation: childNoun(person.gender) });
    }
    return steps;
  }
  const branch = egoAnc.path.slice(0, -1);
  branch.forEach((id, index) => {
    steps.push({ personId: id, relation: egoAnc.links[index] === "father" ? "аав" : "ээж" });
  });
  const owner = branch.length ? byId.get(branch[branch.length - 1]) ?? ego : ego;
  const downs = descend(otherAnc, other.id, byId);
  downs.forEach((person, index) => {
    steps.push({
      personId: person.id,
      relation: index === 0 ? siblingWord(person, owner) : childNoun(person.gender),
    });
  });
  return steps;
}

function ancestorTerm(links: Side[], gender: Gender) {
  const n = links.length;
  const maternal = links[0] === "mother";
  if (n === 1) return links[0] === "father" ? "аав" : "ээж";
  if (n === 2) {
    if (maternal) return gender === "male" ? "нагац өвөө" : "нагац эмээ";
    return gender === "male" ? "өвөө" : "эмээ";
  }
  const rank = n === 3 ? "элэнц" : n === 4 ? "хуланц" : "";
  const noun = gender === "male" ? "өвөө" : "эмээ";
  if (rank) return maternal ? `нагац ${rank} ${noun}` : `${rank} ${noun}`;
  const far = `${n}-р үеийн ${gender === "male" ? "өвөг" : "эмэг"}`;
  return maternal ? `нагац ${far}` : far;
}

function ancestorDetail(links: Side[]) {
  const parts = links.map((link, index) => {
    const last = index === links.length - 1;
    if (link === "father") return last ? "аав" : "аавын";
    return last ? "ээж" : "ээжийн";
  });
  return capPhrase(parts.join(" "));
}

function descendantTerm(downs: PublicPerson[]) {
  const n = downs.length;
  const child = childNoun(downs[n - 1]?.gender ?? "other");
  if (n <= 1) return child;
  if (n === 2) {
    const stem = downs[0]?.gender === "female" ? "зээ" : "ач";
    return `${stem} ${child}`;
  }
  if (n === 3) return `жич ${child}`;
  if (n === 4) return `гуч ${child}`;
  return `${n}-р үеийн ач`;
}

function descendantDetail(downs: PublicPerson[]) {
  const words = downs.map((person, index) => {
    const word = childNoun(person.gender);
    return index === downs.length - 1 ? word : possesive(word);
  });
  return capPhrase(words.join(" "));
}

function niblingTerm(downs: PublicPerson[]) {
  const via = downs[0]?.gender;
  const rest = downs.slice(1);
  const n = rest.length;
  const child = childNoun(rest[n - 1]?.gender ?? "other");
  if (n <= 1) return `${via === "female" ? "зээ" : "ач"} ${child}`;
  if (via === "female") {
    if (n === 2) return `зээгийн ${child}`;
    return `зээгийн ${n}-р үеийн ач`;
  }
  if (n === 2) return `жич ${child}`;
  if (n === 3) return `гуч ${child}`;
  return `${n + 1}-р үеийн ач`;
}

function siblingTerm(ego: PublicPerson, other: PublicPerson) {
  const word = siblingWord(other, ego);
  const shareF = ego.fatherId != null && ego.fatherId === other.fatherId;
  const shareM = ego.motherId != null && ego.motherId === other.motherId;
  if (shareF && shareM) return word;
  if (shareF) return `нэг эцэгтэй ${word}`;
  if (shareM) return `нэг эхтэй ${word}`;
  return word;
}

function siblingPhrase(ego: PublicPerson, other: PublicPerson) {
  return siblingTerm(ego, other);
}

function siblingWord(person: PublicPerson, reference: PublicPerson) {
  const older = compareAge(person, reference);
  if (person.gender === "female") {
    if (older > 0) return "эгч";
    if (older < 0) return "эм дүү";
    return "эгч, дүү";
  }
  if (person.gender === "male") {
    if (older > 0) return "ах";
    if (older < 0) return "эр дүү";
    return "ах, дүү";
  }
  if (older > 0) return "ах, эгч";
  if (older < 0) return "дүү";
  return "ах, дүү";
}

function uncleTerm(side: Side, other: PublicPerson, parent: PublicPerson) {
  const older = compareAge(other, parent);
  if (side === "father") {
    if (other.gender === "female") return "авга эгч";
    if (other.gender === "male") return older > 0 ? "авга ах" : "авга";
    return "авга";
  }
  if (other.gender === "female") return "нагац эгч";
  if (other.gender === "male") return older > 0 ? "нагац ах" : "нагац";
  return "нагац";
}

function cousinTerm(ego: PublicPerson, other: PublicPerson) {
  const older = compareAge(other, ego);
  if (older > 0) return other.gender === "female" ? "үеэл эгч" : "үеэл ах";
  if (older < 0) return "үеэл дүү";
  return "үеэл";
}

function distantSameGen(degree: number, ego: PublicPerson, other: PublicPerson) {
  const stem = `${degree}-р үеэл`;
  const older = compareAge(other, ego);
  if (older > 0) return other.gender === "female" ? `${stem} эгч` : `${stem} ах`;
  if (older < 0) return `${stem} дүү`;
  return stem;
}

function collateralDetail(egoAnc: Anc, otherAnc: Anc, other: PublicPerson, byId: Map<number, PublicPerson>, ego: PublicPerson) {
  const branchLinks = egoAnc.links.slice(0, -1);
  const prefix = branchLinks.map((link) => (link === "father" ? "аавын" : "ээжийн")).join(" ");
  const branchIds = egoAnc.path.slice(0, -1);
  const owner = branchIds.length ? byId.get(branchIds[branchIds.length - 1]) ?? ego : ego;
  const downs = descend(otherAnc, other.id, byId);
  const first = downs[0];
  if (!first) return "Хамаатан.";
  const sib = siblingWord(first, owner);
  const rest = downs.slice(1);
  const sibWord = rest.length ? possesive(sib) : sib;
  const tail = rest
    .map((person, index) => {
      const word = childNoun(person.gender);
      return index === rest.length - 1 ? word : possesive(word);
    })
    .join(" ");
  return capPhrase([prefix, sibWord, tail].filter(Boolean).join(" "));
}

function inlawTerm(blood: Kinship, spouseGender: Gender) {
  if (blood.slot === "parent") return spouseGender === "female" ? "хойт эх" : "хойт эцэг";
  if (blood.slot === "child") return spouseGender === "female" ? "бэр" : "хүргэн";
  if (blood.slot === "sibling") {
    const olderFemale = blood.term.includes("эгч") && !blood.term.includes("дүү");
    const younger = blood.term.includes("дүү");
    if (blood.term.includes("эгч") || blood.term.includes("эм")) {
      if (spouseGender === "female") return "бэр";
      return olderFemale && !younger ? "хүргэн ах" : "хүргэн дүү";
    }
    if (spouseGender === "male") return "хүргэн";
    return younger && !blood.term.startsWith("ах") && !blood.term.includes(" ах") ? "бэр дүү" : blood.term.includes("ах") && !younger ? "бэргэн эгч" : "бэр дүү";
  }
  if (blood.slot === "uncle") {
    const maternal = blood.term.startsWith("нагац") || blood.term.includes("ээжийн") || blood.term.startsWith("эмээ") || blood.term.startsWith("нагац");
    const femaleBlood = /эгч|эмээ|эм дүү/.test(blood.term);
    if (femaleBlood) return maternal && blood.term.startsWith("нагац") ? "нагац хүргэн" : blood.term.startsWith("авга") ? "авга хүргэн" : `${blood.term}гийн нөхөр`;
    if (blood.term.startsWith("нагац")) return "нагац бэр";
    if (blood.term.startsWith("авга") || blood.term === "авга") return "авга бэр";
    return `${possesive(blood.term)} ${spouseGender === "female" ? "гэргий" : "нөхөр"}`;
  }
  if (blood.slot === "cousin") return spouseGender === "female" ? "үеэл бэр" : "үеэл хүргэн";
  return `${possesive(blood.term)} ${spouseGender === "female" ? "гэргий" : "нөхөр"}`;
}

function hadamTerm(term: string) {
  const known: Record<string, string> = {
    аав: "хадам аав",
    ээж: "хадам ээж",
    ах: "хадам ах",
    эгч: "хадам эгч",
    "эр дүү": "хадам дүү",
    "эм дүү": "хадам дүү",
    дүү: "хадам дүү",
    "ах, дүү": "хадам ах, дүү",
    "эгч, дүү": "хадам эгч, дүү",
    өвөө: "хадам өвөө",
    эмээ: "хадам эмээ",
    "нагац өвөө": "хадам нагац өвөө",
    "нагац эмээ": "хадам нагац эмээ",
    "элэнц өвөө": "хадам элэнц",
    хүү: "хадам хүү",
    охин: "хадам охин",
  };
  return known[term] ?? `хадам ${term}`;
}

function spouseTerm(gender: Gender) {
  if (gender === "female") return "эхнэр";
  if (gender === "male") return "нөхөр";
  return "хань";
}

function childNoun(gender: Gender) {
  if (gender === "male") return "хүү";
  if (gender === "female") return "охин";
  return "хүүхэд";
}

function possesive(word: string) {
  return POSS[word] ?? `${word}гийн`;
}

function compareAge(a: PublicPerson, b: PublicPerson) {
  if (!a.birthDate || !b.birthDate || a.birthDate === b.birthDate) return 0;
  return a.birthDate < b.birthDate ? 1 : -1;
}

function capPhrase(value: string) {
  const text = value.trim();
  if (!text) return "";
  const sentence = text.charAt(0).toLocaleUpperCase("mn-MN") + text.slice(1);
  return sentence.endsWith(".") ? sentence : `${sentence}.`;
}

function partnerOf(person: PublicPerson, byId: Map<number, PublicPerson>, people: PublicPerson[]) {
  if (person.spouseId) {
    const spouse = byId.get(person.spouseId);
    if (spouse) return spouse;
  }
  return people.find((item) => item.spouseId === person.id) ?? null;
}

function indexPeople(people: PublicPerson[]) {
  return new Map(people.map((person) => [person.id, person]));
}

function nameOf(person: PublicPerson) {
  return person.givenName;
}

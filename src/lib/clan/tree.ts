import type { PublicPerson } from "./types";

export const CARD_H = 64;
export const CARD_W = 176;
export const SPOUSE_GAP = 28;
const SINGLE_W = CARD_W;
const COUPLE_W = CARD_W * 2 + SPOUSE_GAP;
const GAP = 24;
const GEN_GAP = 64;
const ROOT_GAP = 48;
const PAD = 32;

export type TreeNode = {
  personId: number;
  spouseId: number | null;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type TreeLink = {
  parentX: number;
  parentBottom: number;
  railY: number;
  childTop: number;
  childCenters: number[];
};

export type TreeLayout = {
  width: number;
  height: number;
  nodes: TreeNode[];
  links: TreeLink[];
};

function parentInTree(person: PublicPerson, byId: Map<number, PublicPerson>) {
  return (
    (person.fatherId != null && byId.has(person.fatherId)) ||
    (person.motherId != null && byId.has(person.motherId))
  );
}

function isPrimary(person: PublicPerson, byId: Map<number, PublicPerson>) {
  const spouse = person.spouseId != null ? byId.get(person.spouseId) : undefined;
  const selfParents = parentInTree(person, byId);
  const spouseParents = spouse ? parentInTree(spouse, byId) : false;
  if (selfParents && !spouseParents) return true;
  if (!selfParents && spouseParents) return false;
  if (selfParents && spouseParents) return person.id < (spouse?.id ?? Number.MAX_SAFE_INTEGER);
  if (!spouse) return true;
  return person.id < spouse.id;
}

export function layoutTree(people: PublicPerson[]): TreeLayout {
  const byId = new Map(people.map((person) => [person.id, person]));
  const widths = new Map<number, number>();

  function spouseOf(person: PublicPerson) {
    return person.spouseId != null ? byId.get(person.spouseId) : undefined;
  }

  function unitWidth(person: PublicPerson) {
    return spouseOf(person) ? COUPLE_W : SINGLE_W;
  }

  function childrenOf(person: PublicPerson) {
    const ids = new Set<number>([person.id]);
    if (person.spouseId != null) ids.add(person.spouseId);
    return people
      .filter((child) => {
        if (!isPrimary(child, byId)) return false;
        const father = child.fatherId != null && ids.has(child.fatherId);
        const mother = child.motherId != null && ids.has(child.motherId);
        return father || mother;
      })
      .sort((a, b) => (a.birthDate ?? "").localeCompare(b.birthDate ?? "") || a.id - b.id);
  }

  function subtreeWidth(id: number): number {
    const cached = widths.get(id);
    if (cached != null) return cached;
    const person = byId.get(id);
    if (!person) return SINGLE_W;
    const kids = childrenOf(person);
    const own = unitWidth(person);
    const width = kids.length
      ? Math.max(
          own,
          kids.reduce((sum, kid) => sum + subtreeWidth(kid.id), 0) + GAP * (kids.length - 1),
        )
      : own;
    widths.set(id, width);
    return width;
  }

  const nodes: TreeNode[] = [];
  const links: TreeLink[] = [];
  let maxBottom = PAD;

  function place(person: PublicPerson, left: number, depth: number) {
    const width = subtreeWidth(person.id);
    const unit = unitWidth(person);
    const x = left + (width - unit) / 2;
    const y = PAD + depth * (CARD_H + GEN_GAP);
    nodes.push({
      personId: person.id,
      spouseId: spouseOf(person)?.id ?? null,
      x,
      y,
      w: unit,
      h: CARD_H,
    });
    maxBottom = Math.max(maxBottom, y + CARD_H);
    const kids = childrenOf(person);
    if (!kids.length) return;
    const total = kids.reduce((sum, kid) => sum + subtreeWidth(kid.id), 0) + GAP * (kids.length - 1);
    let cursor = left + (width - total) / 2;
    const centers: number[] = [];
    for (const kid of kids) {
      const kidWidth = subtreeWidth(kid.id);
      place(kid, cursor, depth + 1);
      const kidUnit = unitWidth(kid);
      centers.push(cursor + (kidWidth - kidUnit) / 2 + kidUnit / 2);
      cursor += kidWidth + GAP;
    }
    const parentBottom = y + CARD_H;
    links.push({
      parentX: x + unit / 2,
      parentBottom,
      railY: parentBottom + GEN_GAP / 2,
      childTop: parentBottom + GEN_GAP,
      childCenters: centers,
    });
  }

  const roots = people
    .filter((person) => isPrimary(person, byId) && !parentInTree(person, byId))
    .sort((a, b) => (a.birthDate ?? "").localeCompare(b.birthDate ?? "") || a.id - b.id);

  let cursor = PAD;
  for (const root of roots) {
    place(root, cursor, 0);
    cursor += subtreeWidth(root.id) + ROOT_GAP;
  }
  const width = roots.length ? cursor - ROOT_GAP + PAD : 320;
  return { width, height: maxBottom + PAD, nodes, links };
}

export function linkPath(link: TreeLink) {
  const minX = Math.min(link.parentX, ...link.childCenters);
  const maxX = Math.max(link.parentX, ...link.childCenters);
  const drops = link.childCenters.map((x) => `M ${x} ${link.railY} V ${link.childTop}`).join(" ");
  return `M ${link.parentX} ${link.parentBottom} V ${link.railY} M ${minX} ${link.railY} H ${maxX} ${drops}`;
}

/** A person, their spouse and every descendant (with spouses) — one family branch. */
export function branchOf(rootId: number, people: PublicPerson[]) {
  const byId = new Map(people.map((person) => [person.id, person]));
  const keep = new Set<number>();
  const queue = [rootId];
  while (queue.length) {
    const id = queue.shift() as number;
    if (keep.has(id)) continue;
    const person = byId.get(id);
    if (!person) continue;
    keep.add(id);
    if (person.spouseId != null && byId.has(person.spouseId)) keep.add(person.spouseId);
    for (const child of people) {
      if (child.fatherId === id || child.motherId === id || (person.spouseId != null && (child.fatherId === person.spouseId || child.motherId === person.spouseId))) {
        queue.push(child.id);
      }
    }
  }
  // Branch roots must not drag in their own parents, so cut links that leave the branch.
  return people
    .filter((person) => keep.has(person.id))
    .map((person) => ({
      ...person,
      fatherId: person.fatherId != null && keep.has(person.fatherId) ? person.fatherId : null,
      motherId: person.motherId != null && keep.has(person.motherId) ? person.motherId : null,
    }));
}

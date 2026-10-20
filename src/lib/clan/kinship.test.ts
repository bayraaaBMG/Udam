import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { relate } from "./kinship.ts";
import type { PublicPerson } from "./types.ts";

function person(
  partial: Partial<PublicPerson> & Pick<PublicPerson, "id" | "givenName" | "gender">,
): PublicPerson {
  return {
    patronymic: null,
    birthDate: null,
    deathDate: null,
    birthPlace: null,
    residence: null,
    bio: null,
    fatherId: null,
    motherId: null,
    spouseId: null,
    ...partial,
  };
}

const people: PublicPerson[] = [
  person({ id: 1, givenName: "Дорж", gender: "male", birthDate: "1842-03-12", spouseId: 2 }),
  person({ id: 2, givenName: "Цэвэлмаа", gender: "female", birthDate: "1848-06-01", spouseId: 1 }),
  person({ id: 3, givenName: "Батмөнх", gender: "male", birthDate: "1868-04-09", fatherId: 1, motherId: 2, spouseId: 4 }),
  person({ id: 4, givenName: "Хандмаа", gender: "female", birthDate: "1872-02-17", spouseId: 3 }),
  person({ id: 7, givenName: "Ганбаатар", gender: "male", birthDate: "1896-01-15", fatherId: 3, motherId: 4, spouseId: 8 }),
  person({ id: 8, givenName: "Оюунчимэг", gender: "female", birthDate: "1901-11-02", spouseId: 7 }),
  person({ id: 14, givenName: "Батсүх", gender: "male", birthDate: "1928-02-02", fatherId: 7, motherId: 8, spouseId: 15 }),
  person({ id: 15, givenName: "Энхтуяа", gender: "female", birthDate: "1932-09-14", spouseId: 14 }),
  person({ id: 16, givenName: "Сарантуяа", gender: "female", birthDate: "1934-06-30", fatherId: 7, motherId: 8 }),
  person({ id: 19, givenName: "Эрдэнэбат", gender: "male", birthDate: "1958-07-07", fatherId: 14, motherId: 15, spouseId: 20 }),
  person({ id: 20, givenName: "Оюунаа", gender: "female", birthDate: "1962-03-18", fatherId: 30, motherId: 31, spouseId: 19 }),
  person({ id: 30, givenName: "Дамдин", gender: "male", birthDate: "1935-01-01", spouseId: 31 }),
  person({ id: 31, givenName: "Дулмаа", gender: "female", birthDate: "1938-01-01", spouseId: 30 }),
  person({ id: 32, givenName: "Галсан", gender: "male", birthDate: "1930-01-01", fatherId: 30, motherId: 31 }),
  person({ id: 33, givenName: "Сарнай", gender: "female", birthDate: "1940-01-01", fatherId: 30, motherId: 31 }),
  person({ id: 21, givenName: "Мөнхзул", gender: "female", birthDate: "1964-11-05", fatherId: 14, motherId: 15 }),
  person({ id: 34, givenName: "Болд", gender: "male", birthDate: "1955-01-01", fatherId: 14, motherId: 15, spouseId: 35 }),
  person({ id: 35, givenName: "Оюун", gender: "female", birthDate: "1957-01-01", spouseId: 34 }),
  person({ id: 36, givenName: "Төгс", gender: "male", birthDate: "1985-01-01", fatherId: 34, motherId: 35 }),
  person({ id: 22, givenName: "Тэмүүлэн", gender: "male", birthDate: "1988-04-22", fatherId: 19, motherId: 20, spouseId: 23 }),
  person({ id: 37, givenName: "Ганзориг", gender: "male", birthDate: "1986-01-01", fatherId: 19, motherId: 20, spouseId: 38 }),
  person({ id: 38, givenName: "Номинцэцэг", gender: "female", birthDate: "1987-01-01", spouseId: 37 }),
  person({ id: 23, givenName: "Солонго", gender: "female", birthDate: "1990-08-09", spouseId: 22 }),
  person({ id: 24, givenName: "Анударь", gender: "female", birthDate: "1992-12-01", fatherId: 19, motherId: 20, spouseId: 39 }),
  person({ id: 39, givenName: "Баатар", gender: "male", birthDate: "1990-01-01", spouseId: 24 }),
  person({ id: 25, givenName: "Номин", gender: "female", birthDate: "2016-05-14", fatherId: 22, motherId: 23 }),
  person({ id: 40, givenName: "Тэмүүлэнхүү", gender: "male", birthDate: "2018-01-01", fatherId: 24, motherId: 39 }),
  person({ id: 41, givenName: "Хагас", gender: "male", birthDate: "1994-01-01", fatherId: 19 }),
  person({ id: 99, givenName: "Зочин", gender: "male", birthDate: "2000-01-01" }),
];

function term(egoId: number, otherId: number) {
  const ego = people.find((item) => item.id === egoId);
  const other = people.find((item) => item.id === otherId);
  if (!ego || !other) throw new Error("missing");
  return relate(ego, other, people);
}

function expectTerm(egoId: number, otherId: number, expected: string, detail?: string) {
  const kin = term(egoId, otherId);
  assert.equal(kin.term, expected, `${egoId} → ${otherId}: ${kin.term} / ${kin.detail}`);
  if (detail) assert.equal(kin.detail, detail, kin.detail);
}

describe("relate", () => {
  it("names self, parents, grandparents and deeper ancestors", () => {
    expectTerm(22, 22, "Өөрөө");
    expectTerm(22, 19, "аав", "Аав.");
    expectTerm(22, 20, "ээж", "Ээж.");
    expectTerm(22, 14, "өвөө", "Аавын аав.");
    expectTerm(22, 15, "эмээ", "Аавын ээж.");
    expectTerm(22, 30, "нагац өвөө", "Ээжийн аав.");
    expectTerm(22, 31, "нагац эмээ", "Ээжийн ээж.");
    expectTerm(22, 7, "элэнц өвөө");
    expectTerm(22, 3, "хуланц өвөө");
    expectTerm(22, 1, "5-р үеийн өвөг");
  });

  it("names siblings, uncles and a grandfather's sister", () => {
    expectTerm(22, 37, "ах");
    expectTerm(22, 24, "эм дүү");
    expectTerm(22, 41, "нэг эцэгтэй эр дүү");
    expectTerm(22, 21, "авга эгч", "Аавын эм дүү.");
    expectTerm(22, 34, "авга ах", "Аавын ах.");
    expectTerm(22, 32, "нагац ах");
    expectTerm(22, 33, "нагац эгч");
    expectTerm(22, 16, "өвөөгийн эм дүү", "Аавын аавын эм дүү.");
  });

  it("names children, grandchildren and cousins", () => {
    expectTerm(22, 25, "охин", "Охин.");
    expectTerm(19, 22, "хүү");
    expectTerm(19, 25, "ач охин", "Хүүгийн охин.");
    expectTerm(19, 40, "зээ хүү");
    expectTerm(22, 36, "үеэл ах", "Аавын ахын хүү.");
    expectTerm(14, 25, "жич охин");
  });

  it("names spouses, in-laws and hadam", () => {
    expectTerm(22, 23, "эхнэр");
    expectTerm(23, 22, "нөхөр");
    expectTerm(19, 23, "бэр");
    expectTerm(19, 39, "хүргэн");
    expectTerm(22, 38, "бэргэн эгч");
    expectTerm(22, 39, "хүргэн дүү");
    expectTerm(23, 19, "хадам аав");
    expectTerm(23, 20, "хадам ээж");
    expectTerm(23, 24, "хадам дүү");
    expectTerm(23, 14, "хадам өвөө");
    expectTerm(22, 35, "авга бэр");
  });

  it("says when two people are not linked", () => {
    expectTerm(22, 99, "Шууд холбоосгүй");
  });

  it("keeps the chain pointing at the right people", () => {
    const kin = term(22, 16);
    assert.deepEqual(
      kin.steps.map((step) => step.personId),
      [22, 19, 14, 16],
    );
    assert.equal(kin.steps[3]?.relation, "эм дүү");
  });
});

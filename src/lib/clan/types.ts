export type Gender = "male" | "female" | "other";
export type Role = "pending" | "member" | "admin" | "rejected";
export type StoryKind = "origin" | "memory" | "notable";
export type PostKind = "news" | "announcement";
export type EventKind = "reunion" | "birthday" | "memorial" | "other";

export type PublicPerson = {
  id: number;
  givenName: string;
  patronymic: string | null;
  gender: Gender;
  birthDate: string | null;
  deathDate: string | null;
  birthPlace: string | null;
  residence: string | null;
  bio: string | null;
  fatherId: number | null;
  motherId: number | null;
  spouseId: number | null;
};

export type PrivatePerson = PublicPerson & {
  phone: string | null;
  email: string | null;
  address: string | null;
};

export type Story = {
  id: number;
  kind: StoryKind;
  title: string;
  body: string;
  era: string | null;
  personId: number | null;
};

export type Post = {
  id: number;
  kind: PostKind;
  title: string;
  body: string;
  createdAt: string;
};

export type ClanEvent = {
  id: number;
  title: string;
  kind: EventKind;
  eventDate: string;
  place: string | null;
  details: string | null;
  personId: number | null;
};

export type Photo = {
  id: number;
  album: string;
  caption: string;
  year: number | null;
  imagePath: string | null;
  imageData: string | null;
};

export type Portal = {
  today: string;
  people: PublicPerson[];
  stories: Story[];
  posts: Post[];
  events: ClanEvent[];
  photos: Photo[];
};

export type Membership = {
  status: Role;
  personId: number | null;
  note: string | null;
  email: string | null;
  name: string | null;
};

export type JoinRequest = {
  userId: string;
  status: Role;
  personId: number | null;
  note: string | null;
  email: string;
  name: string;
  requestedAt: string;
};

export type PersonInput = {
  id: number | null;
  givenName: string;
  patronymic: string;
  gender: Gender;
  birthDate: string;
  deathDate: string;
  birthPlace: string;
  residence: string;
  phone: string;
  email: string;
  address: string;
  bio: string;
  fatherId: number | null;
  motherId: number | null;
  spouseId: number | null;
};

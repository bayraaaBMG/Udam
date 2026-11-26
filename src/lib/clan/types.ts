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

export type MemoryKind = "photo" | "video" | "audio" | "text" | "document";
export type Visibility = "family" | "private" | "selected";
export type AiStatus = "off" | "requested" | "allowed";
export type AccessArea = "memories" | "documents" | "health";
export type Audience = "family" | "selected" | "owner";
export type Consent = "owner_edits" | "per_item" | "separate";

export type MemoryMedia = {
  url: string;
  contentType: string;
  name: string | null;
  sizeBytes: number;
  durationSec: number | null;
};

export type MemorySummary = {
  id: number;
  kind: MemoryKind;
  title: string;
  excerpt: string | null;
  happenedOn: string | null;
  happenedYear: number | null;
  place: string | null;
  album: string | null;
  visibility: Visibility;
  authorName: string | null;
  mine: boolean;
  saved: boolean;
  createdAt: string;
  peopleIds: number[];
  cover: MemoryMedia | null;
  media: MemoryMedia[];
  promptId: number | null;
};

export type MemoryDetail = MemorySummary & {
  body: string | null;
  transcript: string | null;
  aiStatus: AiStatus;
  aiRequestedByName: string | null;
  aiRequestedByMe: boolean;
  viewerIds: number[];
  canEdit: boolean;
};

export type Prompt = { id: number; question: string; answers: number; answerPeopleIds: number[] };

export type Library = {
  allowed: boolean;
  memories: MemorySummary[];
  prompt: Prompt | null;
  storageBytes: number;
  uploadsEnabled: boolean;
};

export type MemoryInput = {
  id: number | null;
  kind: MemoryKind;
  title: string;
  body: string;
  transcript: string;
  happenedOn: string;
  place: string;
  album: string;
  visibility: Visibility;
  aiAllowed: boolean;
  peopleIds: number[];
  viewerIds: number[];
  promptId: number | null;
  media: MemoryMedia[];
};

export type Stewardship = {
  custodianId: number | null;
  successorId: number | null;
  successorConfirmedAt: string | null;
  planNote: string | null;
  updatedAt: string;
};

export type AccessRule = { area: AccessArea; audience: Audience; consent: Consent };

export type Governance = {
  stewardship: Stewardship;
  rules: AccessRule[];
  memberCount: number;
  linked: { personId: number; status: Role }[];
};

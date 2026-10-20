import { createFileRoute, Link } from "@tanstack/react-router";
import { getPortal } from "@/lib/clan/api";
import { fullName, STORY_LABEL } from "@/lib/clan/format";

export const Route = createFileRoute("/heritage/$storyId")({
  loader: () => getPortal(),
  component: StoryPage,
});

function StoryPage() {
  const portal = Route.useLoaderData();
  const { storyId } = Route.useParams();
  const story = portal.stories.find((item) => item.id === Number(storyId));
  const person = story?.personId ? portal.people.find((item) => item.id === story.personId) : undefined;
  if (!story) return <h1 className="font-display text-4xl">Түүх олдсонгүй</h1>;
  return (
    <article className="grid max-w-3xl gap-6">
      <p className="text-sm font-medium text-accent">
        {STORY_LABEL[story.kind]}
        {story.era ? ` · ${story.era}` : ""}
      </p>
      <h1 className="font-display text-4xl leading-tight sm:text-5xl">{story.title}</h1>
      {person ? (
        <Link to="/people/$personId" params={{ personId: String(person.id) }} className="text-accent underline-offset-4 hover:underline">
          {fullName(person)}
        </Link>
      ) : null}
      <div className="grid gap-4 text-lg leading-relaxed">
        {story.body.split("\n").filter(Boolean).map((paragraph) => (
          <p key={paragraph.slice(0, 24)}>{paragraph}</p>
        ))}
      </div>
      <Link to="/heritage" className="text-accent underline-offset-4 hover:underline">
        Бүх түүх
      </Link>
    </article>
  );
}

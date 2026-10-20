import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui";
import { getPortal } from "@/lib/clan/api";
import { STORY_LABEL } from "@/lib/clan/format";

export const Route = createFileRoute("/heritage")({
  loader: () => getPortal(),
  component: HeritagePage,
});

function HeritagePage() {
  const { stories } = Route.useLoaderData();
  return (
    <div>
      <PageHeader
        kicker="Модуль 2"
        title="Түүх ба өв соёл"
        lede="Овгийн гарвал, алдарт хүмүүс, ахмадын дурсамж. Шинэ дурсамжийг баталгаажсан гишүүн нэмнэ."
      />
      <ul className="grid gap-4">
        {stories.map((story) => (
          <li key={story.id}>
            <Link to="/heritage/$storyId" params={{ storyId: String(story.id) }} className="panel grid gap-2">
              <span className="text-sm text-accent">{STORY_LABEL[story.kind]}{story.era ? ` · ${story.era}` : ""}</span>
              <span className="font-display text-2xl">{story.title}</span>
              <span className="line-clamp-3 text-muted">{story.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

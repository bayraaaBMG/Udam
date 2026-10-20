import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui";
import { getPortal } from "@/lib/clan/api";
import { formatMnDate, POST_LABEL } from "@/lib/clan/format";

export const Route = createFileRoute("/news")({
  loader: () => getPortal(),
  component: NewsPage,
});

function NewsPage() {
  const { posts } = Route.useLoaderData();
  return (
    <div>
      <PageHeader
        kicker="Модуль 3"
        title="Мэдээ ба зарлал"
        lede="Ургийн баяр, дурсгал, овгийнхоо анхаарах мэдээ. Хуанли дээр огноогоор нь харна."
      />
      <ul className="grid gap-4">
        {posts.map((post) => (
          <li key={post.id}>
            <Link to="/news/$postId" params={{ postId: String(post.id) }} className="panel grid gap-2">
              <span className="text-sm text-accent">
                {POST_LABEL[post.kind]} · <span className="tabular-nums">{formatMnDate(post.createdAt)}</span>
              </span>
              <span className="font-display text-2xl">{post.title}</span>
              <span className="line-clamp-3 text-muted">{post.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

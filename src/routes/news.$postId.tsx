import { createFileRoute, Link } from "@tanstack/react-router";
import { getPortal } from "@/lib/clan/api";
import { formatMnDate, POST_LABEL } from "@/lib/clan/format";

export const Route = createFileRoute("/news/$postId")({
  loader: () => getPortal(),
  component: PostPage,
});

function PostPage() {
  const { posts } = Route.useLoaderData();
  const { postId } = Route.useParams();
  const post = posts.find((item) => item.id === Number(postId));
  if (!post) return <h1 className="font-display text-4xl">Мэдээ олдсонгүй</h1>;
  return (
    <article className="grid max-w-3xl gap-6">
      <p className="text-sm font-medium text-accent">
        {POST_LABEL[post.kind]} · <span className="tabular-nums">{formatMnDate(post.createdAt)}</span>
      </p>
      <h1 className="font-display text-4xl leading-tight sm:text-5xl">{post.title}</h1>
      <div className="grid gap-4 text-lg leading-relaxed">
        {post.body.split("\n").filter(Boolean).map((paragraph) => (
          <p key={paragraph.slice(0, 24)}>{paragraph}</p>
        ))}
      </div>
      <Link to="/news" className="text-accent underline-offset-4 hover:underline">
        Бүх мэдээ
      </Link>
    </article>
  );
}

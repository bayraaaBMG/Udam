import { createFileRoute } from "@tanstack/react-router";
import { MembersOnly } from "@/components/members-only";
import { MemoryForm } from "@/components/memory-form";
import { useGovernance, useLibrary, usePortal } from "@/lib/clan/hooks";
import type { Visibility } from "@/lib/clan/types";

export const Route = createFileRoute("/memories/new")({
  validateSearch: (search: Record<string, unknown>): { album?: string; prompt?: string } => ({
    album: typeof search.album === "string" && search.album ? search.album : undefined,
    prompt: typeof search.prompt === "string" && search.prompt ? search.prompt : undefined,
  }),
  component: () => (
    <MembersOnly title="Дурсамж нэмэх">
      <NewMemory />
    </MembersOnly>
  ),
});

const AUDIENCE_DEFAULT: Record<string, Visibility> = { family: "family", selected: "selected", owner: "private" };

function NewMemory() {
  const search = Route.useSearch();
  const portal = usePortal();
  const library = useLibrary();
  const governance = useGovernance();
  if (portal.isPending || library.isPending || governance.isPending) return <div className="skeleton mx-auto h-96 max-w-2xl rounded-2xl" />;
  const rule = governance.data?.rules.find((item) => item.area === "memories");
  const prompt = library.data?.prompt && search.prompt && Number(search.prompt) === library.data.prompt.id ? library.data.prompt : null;
  return (
    <MemoryForm
      people={portal.data?.people ?? []}
      uploadsEnabled={library.data?.uploadsEnabled ?? false}
      familyCount={governance.data?.memberCount ?? 0}
      defaultVisibility={AUDIENCE_DEFAULT[rule?.audience ?? "family"] ?? "family"}
      album={search.album}
      prompt={prompt}
    />
  );
}

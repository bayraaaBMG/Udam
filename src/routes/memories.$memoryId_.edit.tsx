import { createFileRoute } from "@tanstack/react-router";
import { MembersOnly } from "@/components/members-only";
import { MemoryForm } from "@/components/memory-form";
import { Empty } from "@/components/ui";
import { useGovernance, useLibrary, useMemory, usePortal } from "@/lib/clan/hooks";

export const Route = createFileRoute("/memories/$memoryId_/edit")({
  component: () => (
    <MembersOnly title="Дурсамж засах">
      <EditMemory />
    </MembersOnly>
  ),
});

function EditMemory() {
  const { memoryId } = Route.useParams();
  const memory = useMemory(Number(memoryId));
  const portal = usePortal();
  const library = useLibrary();
  const governance = useGovernance();
  if (memory.isPending || portal.isPending || library.isPending) return <div className="skeleton mx-auto h-96 max-w-2xl rounded-2xl" />;
  if (!memory.data || !memory.data.canEdit) return <Empty title="Энэ дурсамжийг засах эрхгүй байна" />;
  return (
    <MemoryForm
      initial={memory.data}
      people={portal.data?.people ?? []}
      uploadsEnabled={library.data?.uploadsEnabled ?? false}
      familyCount={governance.data?.memberCount ?? 0}
      defaultVisibility={memory.data.visibility}
    />
  );
}

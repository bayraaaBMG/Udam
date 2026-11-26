import { createFileRoute } from "@tanstack/react-router";
import { Soon } from "@/components/ui";
import { useLibrary } from "@/lib/clan/hooks";
import { formatBytes } from "@/lib/clan/upload";

export const Route = createFileRoute("/storage")({
  component: StoragePage,
});

function StoragePage() {
  const library = useLibrary();
  const files = (library.data?.memories ?? []).reduce((sum, memory) => sum + memory.media.length, 0);
  return (
    <Soon
      title="Хадгалалтын төлөв"
      lede="Нөөц хуулбар, файлын бүрэн бүтэн байдлын шалгалт, формат шилжүүлэх төлөвлөгөө энд гарна."
    >
      {library.data?.allowed ? (
        <p className="text-sm">
          Одоогоор <strong>{files}</strong> файл · <strong>{formatBytes(library.data.storageBytes)}</strong> хадгалагдсан.
          {library.data.uploadsEnabled ? "" : " Vercel Blob сан тохируулаагүй байна."}
        </p>
      ) : null}
    </Soon>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui";
import { getPortal } from "@/lib/clan/api";
import type { Photo } from "@/lib/clan/types";

export const Route = createFileRoute("/gallery")({
  loader: () => getPortal(),
  component: GalleryPage,
});

function srcOf(photo: Photo) {
  if (photo.imageData?.startsWith("data:image/")) return photo.imageData;
  if (photo.imagePath?.startsWith("/media/")) return photo.imagePath;
  return null;
}

function GalleryPage() {
  const { photos } = Route.useLoaderData();
  const albums = useMemo(() => ["Бүгд", ...new Set(photos.map((photo) => photo.album))], [photos]);
  const [album, setAlbum] = useState("Бүгд");
  const [open, setOpen] = useState<Photo | null>(null);
  const visible = photos.filter((photo) => album === "Бүгд" || photo.album === album);
  const openSrc = open ? srcOf(open) : null;

  return (
    <div className="grid gap-6">
      <PageHeader
        kicker="Модуль 4"
        title="Цомог ба архив"
        lede="Хуучин нутаг, хуур, эсгий. Цомгоор шүүж, дарж томруулна. Шинэ зургийг гишүүн нэмнэ."
      />
      <div className="flex flex-wrap gap-2">
        {albums.map((name) => (
          <button key={name} type="button" className={`btn ${album === name ? "btn-primary" : "btn-secondary"}`} onClick={() => setAlbum(name)}>
            {name}
          </button>
        ))}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((photo) => {
          const src = srcOf(photo);
          return (
            <li key={photo.id}>
              <button type="button" className="panel grid w-full gap-3 text-left" onClick={() => setOpen(photo)}>
                {src ? <img src={src} alt="" className="frame-photo w-full rounded-lg object-cover" /> : <div className="frame-photo rounded-lg bg-paper-2" />}
                <span className="text-sm text-accent">
                  {photo.album}
                  {photo.year ? <span className="tabular-nums"> · {photo.year}</span> : null}
                </span>
                <span className="text-lg">{photo.caption}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && openSrc ? (
        <div className="fixed inset-0 z-40 grid place-items-center bg-ink/80 p-4" role="dialog" aria-modal="true" aria-label={open.caption}>
          <button type="button" className="btn btn-secondary absolute top-4 right-4" onClick={() => setOpen(null)}>
            Хаах
          </button>
          <figure className="grid max-w-4xl gap-3">
            <img src={openSrc} alt={open.caption} className="max-h-[75vh] w-full object-contain" />
            <figcaption className="text-accent-fg">
              {open.caption}
              {open.year ? <span className="tabular-nums"> · {open.year}</span> : ""}
            </figcaption>
          </figure>
        </div>
      ) : null}
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { auth } from "@/lib/auth/server";
import { getSql } from "@/lib/db";

const MAX_BYTES = 500 * 1024 * 1024;
const ALLOWED = ["image/*", "video/*", "audio/*", "application/pdf"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/**
 * Client-upload token endpoint for Vercel Blob. Files go straight from the
 * browser to Blob storage (no function body-size limit); this route only
 * checks the caller is an approved member before issuing a token.
 */
export const Route = createFileRoute("/api/upload")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
          return json({ error: "Файл хадгалах сан (Vercel Blob) тохируулаагүй байна." }, 503);
        }
        const body = (await request.json()) as HandleUploadBody;
        try {
          const result = await handleUpload({
            body,
            request,
            onBeforeGenerateToken: async () => {
              const session = await auth.api.getSession({ headers: request.headers });
              if (!session?.user) throw new Error("Нэвтэрнэ үү.");
              const sql = await getSql();
              const rows = await sql<{ status: string }>`
                select status from memberships where user_id = ${session.user.id} limit 1
              `;
              const status = rows[0]?.status;
              if (status !== "member" && status !== "admin") throw new Error("Зөвхөн баталгаажсан гишүүн файл нэмнэ.");
              return {
                allowedContentTypes: ALLOWED,
                maximumSizeInBytes: MAX_BYTES,
                addRandomSuffix: true,
                tokenPayload: JSON.stringify({ userId: session.user.id }),
              };
            },
          });
          return json(result);
        } catch (err) {
          return json({ error: err instanceof Error ? err.message : "Файл илгээж чадсангүй." }, 400);
        }
      },
    },
  },
});

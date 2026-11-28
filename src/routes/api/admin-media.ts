import { createFileRoute } from "@tanstack/react-router";
import { isAdmin } from "@/server/auth";
import { saveUpload } from "@/server/media";
import { PublicError } from "@/server/errors";
import { log } from "@/server/activity";

// POST /api/admin-media  (multipart: file, alt, folder, width, height) — owner only.
export const Route = createFileRoute("/api/admin-media")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const json = (body: unknown, status = 200) =>
          new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

        // Same-origin only, on top of the SameSite=Strict session cookie.
        const origin = request.headers.get("origin");
        if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: "forbidden" }, 403);
        if (!(await isAdmin())) return json({ ok: false, error: "not_signed_in" }, 401);

        let form: FormData;
        try {
          form = await request.formData();
        } catch {
          return json({ ok: false, error: "bad_request" }, 400);
        }
        const file = form.get("file");
        if (!(file instanceof File) || file.size === 0) return json({ ok: false, error: "no_file" }, 400);
        const dim = (k: string) => {
          const n = Number(form.get(k));
          return Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n) : undefined;
        };
        try {
          const item = await saveUpload(file, {
            alt: String(form.get("alt") ?? "").trim(),
            folder: String(form.get("folder") ?? "general").trim().replace(/[^\w -]/g, ""),
            width: dim("width"),
            height: dim("height"),
          });
          await log({ kind: "media.uploaded", actor: "owner", summary: `Uploaded ${item.name}` });
          return json({ ok: true, item });
        } catch (e) {
          if (e instanceof PublicError) return json({ ok: false, error: e.code }, 400);
          console.error("[ways] upload failed", e);
          return json({ ok: false, error: "server_error" }, 500);
        }
      },
    },
  },
});

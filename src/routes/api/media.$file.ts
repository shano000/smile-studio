import { createFileRoute } from "@tanstack/react-router";
import { readLocal } from "@/server/media";

// GET /api/media/<file> — files uploaded on a server that stores data locally.
// (With Supabase, files are served straight from Supabase Storage instead.)
export const Route = createFileRoute("/api/media/$file")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const headers: Record<string, string> = {
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          "Accept-Ranges": "bytes",
        };
        const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
        const range = m ? { start: Number(m[1]), end: m[2] ? Number(m[2]) : undefined } : undefined;
        const f = await readLocal(params.file, range);
        if (!f) return new Response("Not found", { status: 404 });
        headers["Content-Type"] = f.type;
        headers["Content-Length"] = String(f.body.byteLength);
        if (range) {
          if (range.start >= f.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${f.size}` } });
          headers["Content-Range"] = `bytes ${f.start}-${f.end}/${f.size}`;
          return new Response(f.body, { status: 206, headers });
        }
        return new Response(f.body, { status: 200, headers });
      },
    },
  },
});

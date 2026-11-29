import { useMemo, useRef, useState, type ReactNode } from "react";
import { adminAddMediaLink, adminDeleteMedia, adminUpdateMedia } from "@/lib/shop/api";
import { BUILT_IN_IMAGES, imageSrc, mediaUrl } from "@/lib/shop/images";
import type { MediaItem, MediaRef, SiteContent, Product } from "@/lib/shop/types";
import { Empty, L, Panel, fmtDay, useRefresh, type Data } from "./shared";

/* ---------------- upload helpers (browser) ---------------- */

const MAX_EDGE = 2400; // px — plenty for retina product zoom, keeps pages fast
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const ACCEPT = [...IMAGE_TYPES, ...VIDEO_TYPES].join(",");

const ERRORS: Record<string, string> = {
  unsupported_type: "That file type isn't supported. Use JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV.",
  too_large: "That file is too big (photos up to 15 MB, videos up to 50 MB).",
  storage_unavailable: "Uploads need saved storage. Connect a database first (see STORE-SETUP.md).",
  not_signed_in: "Your session ended. Reload and sign in again.",
  no_file: "No file was received.",
};

async function imageInfo(file: File): Promise<{ file: File; width: number; height: number }> {
  const bmp = await createImageBitmap(file);
  const { width, height } = bmp;
  // Downscale big JPEG/PNG/WebP photos before upload. GIF (animation) and AVIF are left as they are.
  const scalable = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  if (!scalable || (scale === 1 && file.size < 3_000_000)) {
    bmp.close();
    return { file, width, height };
  }
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const keepPng = file.type === "image/png" && file.size < 1_500_000; // logos / transparency
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, keepPng ? "image/png" : "image/webp", 0.86));
  if (!blob || blob.size >= file.size) return { file, width, height };
  const name = file.name.replace(/\.[^.]+$/, "") + (keepPng ? ".png" : ".webp");
  return { file: new File([blob], name, { type: blob.type }), width: w, height: h };
}

async function videoInfo(file: File): Promise<{ width: number; height: number; poster: File | null }> {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res();
      v.onerror = () => rej(new Error("video"));
      setTimeout(() => res(), 8000);
    });
    try {
      v.currentTime = Math.min(0.5, (v.duration || 1) / 4);
      await new Promise<void>((res) => {
        v.onseeked = () => res();
        setTimeout(res, 3000);
      });
    } catch {
      /* first frame is fine */
    }
    const width = v.videoWidth;
    const height = v.videoHeight;
    let poster: File | null = null;
    if (width && height) {
      const scale = Math.min(1, 1600 / Math.max(width, height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.82));
      if (blob && blob.size > 2000) poster = new File([blob], file.name.replace(/\.[^.]+$/, "") + "-poster.webp", { type: "image/webp" });
    }
    return { width, height, poster };
  } catch {
    return { width: 0, height: 0, poster: null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function send(file: File, fields: Record<string, string | number | undefined>, onProgress?: (p: number) => void): Promise<MediaItem> {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    fd.append("file", file);
    for (const [k, v] of Object.entries(fields)) if (v !== undefined) fd.append(k, String(v));
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin-media");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      try {
        const res = JSON.parse(xhr.responseText) as { ok: boolean; item?: MediaItem; error?: string };
        if (res.ok && res.item) resolve(res.item);
        else reject(new Error(ERRORS[res.error ?? ""] ?? "Upload failed. Try again."));
      } catch {
        reject(new Error(xhr.status === 413 ? ERRORS.too_large : "Upload failed. Try again."));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload."));
    xhr.send(fd);
  });
}

export async function uploadFile(file: File, opts: { folder: string; alt?: string }, onProgress?: (p: number) => void): Promise<MediaItem> {
  if (IMAGE_TYPES.includes(file.type)) {
    const info = await imageInfo(file).catch(() => ({ file, width: 0, height: 0 }));
    return send(info.file, { folder: opts.folder, alt: opts.alt ?? "", width: info.width || undefined, height: info.height || undefined }, onProgress);
  }
  if (VIDEO_TYPES.includes(file.type) || /\.(mp4|webm|mov)$/i.test(file.name)) {
    const info = await videoInfo(file);
    let posterSrc: string | undefined;
    if (info.poster) {
      try {
        posterSrc = (await send(info.poster, { folder: opts.folder, alt: `${opts.alt ?? file.name} (poster)` })).src;
      } catch {
        /* a video without a poster still works */
      }
    }
    const item = await send(file, { folder: opts.folder, alt: opts.alt ?? "", width: info.width || undefined, height: info.height || undefined }, onProgress);
    if (posterSrc) {
      await adminUpdateMedia({ data: { id: item.id, poster: posterSrc } });
      item.poster = posterSrc;
    }
    return item;
  }
  throw new Error(ERRORS.unsupported_type);
}

/* ---------------- shared bits ---------------- */

export function Thumb({ media, className = "" }: { media: MediaRef; className?: string }) {
  if (media.kind === "video") {
    return (
      <span className={`relative block overflow-hidden bg-black ${className}`}>
        {media.poster ? <img src={imageSrc(media.poster)} alt="" className="size-full object-cover" /> : <video src={mediaUrl(media.src)} muted preload="metadata" className="size-full object-cover" />}
        <span className="absolute inset-0 grid place-items-center text-lg text-white drop-shadow">▶</span>
      </span>
    );
  }
  return <img src={imageSrc(media.src)} alt={media.alt ?? ""} loading="lazy" className={`object-cover ${className}`} />;
}

type Job = { name: string; progress: number; error?: string };

/** Drag-and-drop / click-to-choose upload area with per-file progress. */
export function DropZone({ folder, onUploaded, compact }: { folder: string; onUploaded: (items: MediaItem[]) => void; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);

  async function handle(files: FileList | File[]) {
    const list = [...files].slice(0, 30);
    if (!list.length) return;
    setJobs(list.map((f) => ({ name: f.name, progress: 0 })));
    const done: MediaItem[] = [];
    // A few at a time: fast, without flooding a phone connection.
    let next = 0;
    const worker = async () => {
      while (next < list.length) {
        const i = next++;
        try {
          done[i] = await uploadFile(list[i], { folder }, (p) => setJobs((j) => j.map((x, n) => (n === i ? { ...x, progress: p } : x))));
          setJobs((j) => j.map((x, n) => (n === i ? { ...x, progress: 1 } : x)));
        } catch (e) {
          setJobs((j) => j.map((x, n) => (n === i ? { ...x, error: e instanceof Error ? e.message : "Failed" } : x)));
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    const ok = done.filter(Boolean);
    if (ok.length) onUploaded(ok);
    setTimeout(() => setJobs((j) => j.filter((x) => x.error)), 1500);
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void handle(e.dataTransfer.files);
        }}
        className={`flex w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed text-center transition-colors ${compact ? "p-4" : "p-8"} ${over ? "border-accent bg-accent/10" : "border-border hover:border-accent"}`}
      >
        <span className="text-2xl text-accent">⬆</span>
        <span className="text-sm font-semibold">Drop photos or videos here, or click to choose</span>
        <span className="text-xs text-neutral-500">JPG · PNG · WebP · GIF · AVIF up to 15 MB — MP4 · WebM · MOV up to 50 MB. Large photos are resized automatically.</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handle(e.target.files);
          e.target.value = "";
        }}
      />
      {jobs.length ? (
        <ul className="mt-3 space-y-2 text-xs">
          {jobs.map((j, i) => (
            <li key={i}>
              <div className="flex justify-between gap-2">
                <span className="truncate">{j.name}</span>
                <span className={j.error ? "text-red-300" : "text-neutral-500"}>{j.error ? "Failed" : j.progress >= 1 ? "Done" : `${Math.round(j.progress * 100)}%`}</span>
              </div>
              {j.error ? <p className="text-red-300">{j.error}</p> : <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-accent transition-all" style={{ width: `${j.progress * 100}%` }} /></div>}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ---------------- picker dialog ---------------- */

type PickerProps = {
  data: Data;
  multiple?: boolean;
  kinds?: ("image" | "video")[];
  folder: string;
  onPick: (items: MediaRef[]) => void;
  onClose: () => void;
};

export function MediaPicker({ data, multiple, kinds = ["image", "video"], folder, onPick, onClose }: PickerProps) {
  const refresh = useRefresh();
  const [tab, setTab] = useState<"library" | "builtin" | "link">("library");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<MediaRef[]>([]);
  const [extra, setExtra] = useState<MediaItem[]>([]); // just uploaded, before refetch
  const [link, setLink] = useState({ src: "https://", kind: "image" as "image" | "video", alt: "" });
  const [err, setErr] = useState("");

  const library = useMemo(() => {
    const seen = new Set<string>();
    return [...extra, ...data.media].filter((m) => !seen.has(m.id) && seen.add(m.id) && kinds.includes(m.kind) && !/\(poster\)$/.test(m.alt ?? ""));
  }, [extra, data.media, kinds]);
  const filtered = library.filter((m) => !q || `${m.name} ${m.alt} ${m.folder}`.toLowerCase().includes(q.toLowerCase()));

  const toggle = (m: MediaRef) => {
    const ref: MediaRef = { src: m.src, kind: m.kind, alt: m.alt, poster: m.poster };
    if (!multiple) return onPick([ref]);
    setSel((s) => (s.some((x) => x.src === m.src) ? s.filter((x) => x.src !== m.src) : [...s, ref]));
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal onClick={onClose}>
      <div className="surface flex max-h-[92svh] w-full max-w-4xl flex-col overflow-hidden !rounded-b-none sm:!rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-border p-4">
          <div className="flex gap-1">
            {(
              [
                ["library", "Library"],
                ["builtin", "Built-in photos"],
                ["link", "Link"],
              ] as const
            ).map(([k, label]) => (
              <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${tab === k ? "bg-accent text-accent-foreground" : "text-neutral-400 hover:text-foreground"}`}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="chip" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {tab === "library" ? (
            <div className="space-y-4">
              <DropZone
                compact
                folder={folder}
                onUploaded={async (items) => {
                  setExtra((x) => [...items, ...x]);
                  if (!multiple && items.length === 1) onPick([{ src: items[0].src, kind: items[0].kind, alt: items[0].alt, poster: items[0].poster }]);
                  else setSel((s) => [...s, ...items.map((m) => ({ src: m.src, kind: m.kind, alt: m.alt, poster: m.poster }))]);
                  await refresh();
                }}
              />
              <input className="field" placeholder="Search the library…" value={q} onChange={(e) => setQ(e.target.value)} />
              {filtered.length === 0 ? (
                <Empty>Nothing here yet — upload something above.</Empty>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {filtered.map((m) => {
                    const on = sel.some((x) => x.src === m.src);
                    return (
                      <button key={m.id} type="button" onClick={() => toggle(m)} className={`relative aspect-square overflow-hidden rounded-xl border-2 ${on ? "border-accent" : "border-transparent hover:border-white/30"}`} title={m.name}>
                        <Thumb media={m} className="size-full" />
                        {on ? <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-accent text-xs text-accent-foreground">{sel.findIndex((x) => x.src === m.src) + 1}</span> : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === "builtin" ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {Object.entries(BUILT_IN_IMAGES).map(([k, v]) => {
                const src = `asset:${k}`;
                const on = sel.some((x) => x.src === src);
                return (
                  <button key={k} type="button" onClick={() => toggle({ src, kind: "image", alt: v.label })} className={`overflow-hidden rounded-xl border-2 text-left ${on ? "border-accent" : "border-transparent"}`}>
                    <img src={v.src} alt="" className="aspect-square w-full object-cover" />
                    <span className="block truncate p-1.5 text-[11px] text-neutral-400">{v.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                setErr("");
                try {
                  const item = await adminAddMediaLink({ data: { src: link.src.trim(), kind: link.kind, alt: link.alt, folder } });
                  await refresh();
                  toggle(item);
                  setLink({ src: "https://", kind: "image", alt: "" });
                } catch {
                  setErr("Use a full https:// link to an image or video file.");
                }
              }}
            >
              <L label="Link (https://…)" className="sm:col-span-2">
                <input className="field" value={link.src} onChange={(e) => setLink({ ...link, src: e.target.value })} />
              </L>
              <L label="Type">
                <select className="field" value={link.kind} onChange={(e) => setLink({ ...link, kind: e.target.value as "image" | "video" })}>
                  {kinds.includes("image") ? <option value="image">Image</option> : null}
                  {kinds.includes("video") ? <option value="video">Video file (.mp4 / .webm)</option> : null}
                </select>
              </L>
              <L label="Description (for screen readers)">
                <input className="field" value={link.alt} onChange={(e) => setLink({ ...link, alt: e.target.value })} />
              </L>
              {err ? <p className="text-sm text-red-300 sm:col-span-2">{err}</p> : null}
              <button className="btn-gold !py-2.5 sm:col-span-2">Add link</button>
            </form>
          )}
        </div>

        {multiple ? (
          <div className="flex items-center justify-between gap-3 border-t border-border p-4">
            <span className="text-xs text-neutral-500">{sel.length} selected</span>
            <button type="button" className="btn-gold !py-2.5" disabled={!sel.length} onClick={() => onPick(sel)}>
              Add {sel.length || ""} to listing
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** A single media slot with "Choose" / "Remove" — for heroes, banners, block images. */
export function MediaField({
  data,
  label,
  value,
  onChange,
  folder,
  kinds,
  hint,
}: {
  data: Data;
  label: string;
  value: MediaRef | null | undefined;
  onChange: (v: MediaRef | null) => void;
  folder: string;
  kinds?: ("image" | "video")[];
  hint?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-400">{label}</span>
      <div className="flex items-center gap-3">
        {value ? <Thumb media={value} className="size-20 shrink-0 rounded-xl" /> : <span className="grid size-20 shrink-0 place-items-center rounded-xl border border-dashed border-border text-[10px] text-neutral-500">Default</span>}
        <div className="flex flex-col gap-1.5">
          <button type="button" className="chip hover:border-accent" onClick={() => setOpen(true)}>
            {value ? "Replace" : "Choose"}
          </button>
          {value ? (
            <button type="button" className="text-left text-xs text-neutral-500 hover:text-red-300" onClick={() => onChange(null)}>
              Remove
            </button>
          ) : null}
        </div>
        {hint ? <p className="text-xs text-neutral-500">{hint}</p> : null}
      </div>
      {open ? (
        <MediaPicker
          data={data}
          folder={folder}
          kinds={kinds}
          onClose={() => setOpen(false)}
          onPick={(items) => {
            onChange(items[0] ?? null);
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

/* ---------------- library tab ---------------- */

/** Where a file is used, so the owner doesn't delete something a live page needs. */
function usage(src: string, products: Product[], content: SiteContent) {
  const out: string[] = [];
  for (const p of products) if (p.image === src || p.media?.some((m) => m.src === src || m.poster === src)) out.push(`Product: ${p.name}`);
  const json = JSON.stringify(content);
  if (json.includes(JSON.stringify(src))) out.push("Page content");
  return out;
}

export function MediaLibrary({ data }: { data: Data }) {
  const refresh = useRefresh();
  const [folder, setFolder] = useState("all");
  const [kind, setKind] = useState<"all" | "image" | "video">("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const folders = [...new Set(data.media.map((m) => m.folder))].sort();
  const list = data.media.filter(
    (m) =>
      (folder === "all" || m.folder === folder) &&
      (kind === "all" || m.kind === kind) &&
      (!q || `${m.name} ${m.alt}`.toLowerCase().includes(q.toLowerCase())),
  );
  const bytes = data.media.reduce((n, m) => n + m.size, 0);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <Panel title="Media library" action={<span className="text-xs text-neutral-500">{data.media.length} files · {(bytes / 1048576).toFixed(1)} MB</span>}>
        <DropZone folder={folder === "all" ? "general" : folder} onUploaded={() => refresh()} />
        <div className="mt-5 flex flex-wrap gap-2">
          <input className="field !w-auto flex-1 !rounded-full !py-2" placeholder="Search files…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="field !w-auto !rounded-full !py-2" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="all">All types</option>
            <option value="image">Photos</option>
            <option value="video">Videos</option>
          </select>
          <select className="field !w-auto !rounded-full !py-2" value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="all">All folders</option>
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
        {list.length === 0 ? (
          <Empty>No files yet. Upload product photos, videos and page images above.</Empty>
        ) : (
          <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {list.map((m) => (
              <button key={m.id} type="button" onClick={() => setSelected(m)} className={`overflow-hidden rounded-xl border-2 text-left ${selected?.id === m.id ? "border-accent" : "border-transparent hover:border-white/20"}`}>
                <Thumb media={m} className="aspect-square w-full" />
                <span className="block truncate px-1.5 py-1 text-[10px] text-neutral-500">{m.name}</span>
              </button>
            ))}
          </div>
        )}
      </Panel>
      {selected ? <MediaDetails key={selected.id} item={selected} data={data} onClose={() => setSelected(null)} /> : <div className="surface hidden p-6 text-sm text-neutral-500 xl:block">Pick a file to see its details.</div>}
    </div>
  );
}

function MediaDetails({ item, data, onClose }: { item: MediaItem; data: Data; onClose: () => void }) {
  const refresh = useRefresh();
  const [alt, setAlt] = useState(item.alt ?? "");
  const [folder, setFolder] = useState(item.folder);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const used = usage(item.src, data.catalog.products, data.catalog.content);
  const absolute = item.src.startsWith("/") ? `${location.origin}${item.src}` : item.src;

  return (
    <Panel title="File" action={<button type="button" className="chip" onClick={onClose}>Close</button>}>
      <div className="overflow-hidden rounded-2xl bg-black/40">
        {item.kind === "video" ? (
          <video src={mediaUrl(item.src)} poster={item.poster ? imageSrc(item.poster) : undefined} controls playsInline className="max-h-72 w-full object-contain" />
        ) : (
          <img src={imageSrc(item.src)} alt={item.alt} className="max-h-72 w-full object-contain" />
        )}
      </div>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
        <dt className="text-neutral-500">Name</dt>
        <dd className="truncate">{item.name}</dd>
        <dt className="text-neutral-500">Type</dt>
        <dd>{item.type}</dd>
        {item.size ? (
          <>
            <dt className="text-neutral-500">Size</dt>
            <dd>{(item.size / 1024).toFixed(0)} KB{item.width ? ` · ${item.width}×${item.height}` : ""}</dd>
          </>
        ) : null}
        <dt className="text-neutral-500">Added</dt>
        <dd>{fmtDay(item.createdAt)}</dd>
        <dt className="text-neutral-500">Used in</dt>
        <dd>{used.length ? used.join(", ") : "Not used yet"}</dd>
      </dl>
      <div className="mt-4 space-y-3">
        <L label="Description (alt text — read aloud to blind visitors, helps Google)">
          <input className="field" value={alt} onChange={(e) => setAlt(e.target.value)} />
        </L>
        <L label="Folder">
          <input className="field" list="media-folders" value={folder} onChange={(e) => setFolder(e.target.value)} />
          <datalist id="media-folders">
            {["products", "home", "gallery", "pages", "general"].map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </L>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-gold !py-2.5"
            disabled={busy || (alt === (item.alt ?? "") && folder === item.folder)}
            onClick={async () => {
              setBusy(true);
              await adminUpdateMedia({ data: { id: item.id, alt, folder } });
              await refresh();
              setBusy(false);
            }}
          >
            Save
          </button>
          <button
            type="button"
            className="btn-ghost !py-2.5"
            onClick={async () => {
              await navigator.clipboard.writeText(absolute);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
          <button
            type="button"
            className="ml-auto text-xs text-red-300 hover:underline"
            onClick={async () => {
              const warn = used.length ? `\n\nIt's used in: ${used.join(", ")}. Those spots will show a placeholder.` : "";
              if (!confirm(`Delete “${item.name}” permanently?${warn}`)) return;
              await adminDeleteMedia({ data: { id: item.id } });
              await refresh();
              onClose();
            }}
          >
            Delete file
          </button>
        </div>
      </div>
    </Panel>
  );
}

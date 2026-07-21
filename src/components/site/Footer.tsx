import { Link } from "@tanstack/react-router";
import { CrowdFlashlights } from "@/components/site/CrowdFlashlights";

export function SiteFooter() {
  return (
    <footer className="sparkle-layer relative border-t border-border bg-[#050505]">
      <CrowdFlashlights />
      <div
        className="h-px w-full"
        style={{
          background:
            "linear-gradient(to right, transparent, rgba(212,175,55,0.5), transparent)",
        }}
      />
      <div className="relative z-10 mx-auto max-w-[1600px] px-6 py-20">
        <div className="flex flex-col justify-between gap-12 md:flex-row md:items-start">
          <div className="max-w-md space-y-4">
            <p className="font-display text-5xl tracking-tighter">WAYS XDADON</p>
            <p className="text-[10px] uppercase tracking-[0.3em] text-neutral-500">
              Custom made. Built to shine. Designed around your smile.
            </p>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="mt-8 flex items-center gap-2 border-b border-border pb-2"
            >
              <input
                type="email"
                required
                placeholder="Email for the drop list"
                className="flex-1 bg-transparent py-2 text-sm text-foreground outline-none placeholder:text-neutral-600"
              />
              <button
                type="submit"
                className="text-[10px] font-bold uppercase tracking-[0.3em] text-accent"
              >
                Join
              </button>
            </form>
          </div>

          <div className="grid grid-cols-2 gap-x-16 gap-y-8 sm:grid-cols-3">
            <FooterCol
              label="Shop"
              links={[
                { to: "/styles", label: "Styles" },
                { to: "/customize", label: "Customize" },
                { to: "/materials", label: "Materials" },
              ]}
            />
            <FooterCol
              label="Studio"
              links={[
                { to: "/process", label: "Process" },
                { to: "/care", label: "Care" },
                { to: "/about", label: "About" },
                { to: "/gallery", label: "Gallery" },
              ]}
            />
            <FooterCol
              label="Support"
              links={[
                { to: "/book", label: "Book" },
                { to: "/contact", label: "Contact" },
                { to: "/faq", label: "FAQ" },
              ]}
            />
          </div>
        </div>

        <div className="mt-16 border-t border-border pt-6">
          <p className="max-w-3xl text-[10px] uppercase tracking-[0.25em] text-neutral-600">
            WAYS provides custom dental jewelry and educational resources. Dental
            examinations, diagnoses, cleanings, impressions, and clinical services must be
            provided by appropriately licensed dental professionals where required.
          </p>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-4 text-[10px] uppercase tracking-[0.25em] text-neutral-700 md:flex-row">
          <p>© {new Date().getFullYear()} WAYS. All rights reserved.</p>
          <a
            href="https://instagram.com/WAYSXDADON"
            target="_blank"
            rel="noreferrer"
            className="text-accent hover:text-foreground"
          >
            @WAYSXDADON
          </a>
          <p>Est. 2024</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  label,
  links,
}: {
  label: string;
  links: { to: string; label: string }[];
}) {
  return (
    <div className="space-y-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-accent">
        {label}
      </p>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.to}>
            <Link
              to={l.to as never}
              className="text-sm text-neutral-400 transition-colors hover:text-foreground"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

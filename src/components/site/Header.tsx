import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

const NAV = [
  { to: "/styles", label: "Styles" },
  { to: "/materials", label: "Materials" },
  { to: "/process", label: "Process" },
  { to: "/care", label: "Care" },
  { to: "/about", label: "About" },
  { to: "/book", label: "Book" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-6 py-4">
          <Link to="/" className="font-display text-2xl uppercase tracking-tighter">
            WAYS
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-[10px] font-bold uppercase tracking-[0.25em] text-foreground/80 transition-colors hover:text-accent"
                activeProps={{ className: "text-accent" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link
              to="/customize"
              className="hidden bg-accent px-4 py-2 text-[10px] font-bold uppercase tracking-[0.25em] text-accent-foreground transition-colors hover:bg-foreground md:inline-block"
            >
              Design Yours
            </Link>
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="flex size-9 flex-col items-center justify-center gap-1.5 md:hidden"
            >
              <span
                className={`h-px w-6 bg-foreground transition-transform ${open ? "translate-y-[3px] rotate-45" : ""}`}
              />
              <span
                className={`h-px w-6 bg-foreground transition-transform ${open ? "-translate-y-[3px] -rotate-45" : ""}`}
              />
            </button>
          </div>
        </div>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40 flex flex-col bg-background pt-24 md:hidden">
          <nav className="flex flex-1 flex-col gap-2 px-8">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="border-b border-border py-5 font-display text-4xl uppercase tracking-tighter"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/customize"
              onClick={() => setOpen(false)}
              className="mt-8 bg-accent px-6 py-4 text-center text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground"
            >
              Design Your Grillz
            </Link>
          </nav>
        </div>
      ) : null}
    </>
  );
}

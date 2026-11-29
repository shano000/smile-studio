import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { I18nProvider, detectLang } from "../lib/i18n";
import { ThemeProvider, detectTheme } from "../lib/theme";
import { fetchCatalog } from "../lib/shop/api";
import { useCart } from "../lib/shop/cart";
import { CartDrawer } from "../components/shop/CartDrawer";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-8xl tracking-tighter text-foreground">404</h1>
        <p className="mt-2 text-sm uppercase tracking-[0.3em] text-muted-foreground">
          This page is off the map.
        </p>
        <div className="mt-8">
          <Link
            to="/"
            className="inline-flex items-center justify-center bg-accent px-6 py-3 text-sm font-bold uppercase tracking-widest text-accent-foreground transition-colors hover:bg-foreground"
          >
            Return home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error as Error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-4xl tracking-tight text-foreground">
          Something broke the shine.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">Try again or head home.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="bg-accent px-6 py-3 text-xs font-bold uppercase tracking-widest text-accent-foreground hover:bg-foreground"
          >
            Try again
          </button>
          <a
            href="/"
            className="border border-border px-6 py-3 text-xs font-bold uppercase tracking-widest text-foreground hover:bg-secondary"
          >
            Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad: () => ({ lang: detectLang(), theme: detectTheme() }),
  loader: async () => ({ catalog: await fetchCatalog() }),
  staleTime: 30_000,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "WAYS — Why Aren't You Smiling? | Custom Grillz" },
      {
        name: "description",
        content:
          "WAYS crafts custom grillz for the culture — dental gold, silver, 10K, 14K, diamond-set. Hand-finished, made to fit. Design yours.",
      },
      { name: "author", content: "WAYS" },
      { name: "theme-color", content: "#080808" },
      { property: "og:title", content: "WAYS — Why Aren't You Smiling? | Custom Grillz" },
      {
        property: "og:description",
        content: "WAYS crafts custom grillz for the culture — dental gold, silver, 10K, 14K, diamond-set. Hand-finished, made to fit. Design yours.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@WAYSXDADON" },
      { name: "twitter:title", content: "WAYS — Why Aren't You Smiling? | Custom Grillz" },
      { name: "twitter:description", content: "WAYS crafts custom grillz for the culture — dental gold, silver, 10K, 14K, diamond-set. Hand-finished, made to fit. Design yours." },
      { property: "og:image", content: "https://project--3243ab73-44f6-491c-9163-a8cf9c518556.lovable.app/og-cover.jpg" },
      { name: "twitter:image", content: "https://project--3243ab73-44f6-491c-9163-a8cf9c518556.lovable.app/og-cover.jpg" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg?v=ways-1", type: "image/svg+xml" },
      { rel: "alternate icon", href: "/favicon.ico?v=ways-1", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,700;0,900;1,700;1,900&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const { lang, theme } = Route.useRouteContext();
  return (
    <html lang={lang} className={theme} style={{ colorScheme: theme }} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient, lang, theme } = Route.useRouteContext();
  useEffect(() => {
    void useCart.persist.rehydrate();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider initial={lang}>
        <ThemeProvider initial={theme}>
          <Outlet />
          <CartDrawer />
        </ThemeProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

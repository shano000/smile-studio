import { createFileRoute } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import materialsImg from "@/assets/materials-lineup.jpg";

export const Route = createFileRoute("/materials")({
  head: () => ({
    meta: [
      { title: "Materials — WAYS Custom Grillz" },
      {
        name: "description",
        content: "Silver, dental gold, 10K and 14K gold — compare finish, durability, care and price.",
      },
      { property: "og:title", content: "Materials — WAYS" },
      { property: "og:description", content: "Compare metals for your custom grillz." },
    ],
  }),
  component: MaterialsPage,
});

const M = [
  {
    name: ".925 Silver",
    tone: "Cool white chrome",
    tier: "$",
    durability: "Medium",
    care: "Polish regularly. Store dry to prevent tarnish.",
    best: "Bold everyday statement pieces.",
    finishes: "Polish · Matte · Diamond cut",
  },
  {
    name: "Dental Gold",
    tone: "Deep antique yellow",
    tier: "$$",
    durability: "Very high",
    care: "Wipe daily. Yearly professional polish.",
    best: "Long-wear sets and stone settings.",
    finishes: "Polish · Diamond cut · Gem-set",
  },
  {
    name: "10K Yellow Gold",
    tone: "Balanced warm yellow",
    tier: "$$$",
    durability: "High",
    care: "Rinse after wear. Store in provided case.",
    best: "Detailed cuts and lettering.",
    finishes: "Polish · Matte · Two-tone · Open face",
  },
  {
    name: "14K Yellow Gold",
    tone: "Rich saturated gold",
    tier: "$$$$",
    durability: "High",
    care: "Rinse after wear. Store dry.",
    best: "Heirloom-grade signature pieces.",
    finishes: "Polish · Diamond cut · Gem-set · Custom",
  },
];

function MaterialsPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="Only the purest"
        title="Choose your metal."
        intro="Every set is cast in solid precious metal — never plated. Compare tone, durability, and care."
      />
      <section className="border-b border-border">
        <img
          src={materialsImg}
          alt="Row of grillz samples in silver, dental gold, 10K and 14K"
          loading="lazy"
          width={1600}
          height={900}
          className="h-[40vh] w-full object-cover opacity-70"
        />
      </section>
      <section className="px-6 py-20">
        <div className="mx-auto max-w-[1600px]">
          <div className="grid gap-px overflow-hidden bg-border">
            <div className="hidden grid-cols-6 gap-px bg-border text-[10px] font-bold uppercase tracking-[0.25em] text-neutral-500 md:grid">
              <div className="bg-background p-4">Metal</div>
              <div className="bg-background p-4">Tone</div>
              <div className="bg-background p-4">Price Tier</div>
              <div className="bg-background p-4">Durability</div>
              <div className="bg-background p-4">Finishes</div>
              <div className="bg-background p-4">Best For</div>
            </div>
            {M.map((m) => (
              <div
                key={m.name}
                className="grid grid-cols-1 gap-px bg-border md:grid-cols-6"
              >
                <div className="bg-background p-6">
                  <p className="font-display text-3xl uppercase tracking-tight">{m.name}</p>
                </div>
                <div className="bg-background p-6 text-sm">{m.tone}</div>
                <div className="bg-background p-6 text-accent">{m.tier}</div>
                <div className="bg-background p-6 text-sm">{m.durability}</div>
                <div className="bg-background p-6 text-sm text-neutral-400">{m.finishes}</div>
                <div className="bg-background p-6 text-sm text-neutral-400">{m.best}</div>
              </div>
            ))}
          </div>
          <p className="mt-10 max-w-3xl text-xs uppercase tracking-widest text-neutral-500">
            Customers with sensitivities or oral-health concerns should consult a
            qualified dental professional before wearing new dental jewelry.
          </p>
        </div>
      </section>
    </PageShell>
  );
}

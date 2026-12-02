import type { Metadata } from "next";
import Link from "next/link";
import SmoothButton from "@/components/smoothui/smooth-button";

interface DataProviderCredit {
  readonly name: string;
  readonly scope: string;
  readonly description: string;
}

const DATA_PROVIDERS: readonly DataProviderCredit[] = [
  {
    name: "TMDB",
    scope: "Filmes, Séries e Animes",
    description: "Sinopses, pôsteres, backdrops e metadados oficiais de cinema e TV.",
  },
  {
    name: "IGDB",
    scope: "Jogos digitais",
    description: "Catálogo de jogos, capas, artworks e datas de lançamento via API v4.",
  },
  {
    name: "Google Books",
    scope: "Livros",
    description: "Pesquisa de volumes literários, capas e avaliações editoriais.",
  },
];

export const metadata: Metadata = {
  title: "Créditos | Rankit",
  description: "Atribuições das fontes externas de mídia e arquitetura do Rankit.",
};

function ProviderCreditCard({ provider }: { readonly provider: DataProviderCredit }) {
  return (
    <article className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
      <h3 className="text-lg font-semibold text-white">{provider.name}</h3>
      <p className="mt-0.5 text-xs font-medium text-orange-400">{provider.scope}</p>
      <p className="mt-2 text-sm text-zinc-400">{provider.description}</p>
    </article>
  );
}

/** Public attribution and architecture credits page for Rankit. */
export default function CreditsPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-12">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-white">Créditos e atribuições</h1>
        <p className="text-sm leading-relaxed text-zinc-400">
          O Rankit reúne opiniões e diários de mídia sobre uma arquitetura relacional em Django 5,
          PostgreSQL 17, Next.js 15 e componentes SmoothUI.
        </p>
      </div>

      <section aria-labelledby="providers-heading" className="space-y-4">
        <h2 className="text-xl font-semibold text-white" id="providers-heading">
          Fontes externas e catálogos
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {DATA_PROVIDERS.map((provider) => (
            <ProviderCreditCard key={provider.name} provider={provider} />
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <SmoothButton asChild color="accent" variant="candy">
          <Link href="/search">Explorar catálogo</Link>
        </SmoothButton>
        <SmoothButton asChild variant="outline">
          <Link href="/">Voltar ao início</Link>
        </SmoothButton>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import SmoothButton from "@/components/smoothui/smooth-button";

export const metadata: Metadata = {
  title: "Página não encontrada | Rankit",
};

/** Custom styled 404 route fallback for unknown Rankit paths. */
export default function NotFound() {
  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center gap-5 px-4 py-20 text-center">
      <span className="rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-300">
        Erro 404
      </span>
      <h1 className="text-3xl font-bold text-white">Página não encontrada</h1>
      <p className="text-sm text-zinc-400">
        O endereço acessado não existe ou foi movido dentro do Rankit.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <SmoothButton asChild color="accent" variant="candy">
          <Link href="/">Voltar ao início</Link>
        </SmoothButton>
        <SmoothButton asChild variant="outline">
          <Link href="/search">Explorar catálogo</Link>
        </SmoothButton>
      </div>
    </section>
  );
}

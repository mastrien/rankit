"use client";

import Image from "next/image";
import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import SmoothButton from "@/components/smoothui/smooth-button";
import { ApiClient } from "@/lib/api-client";
import {
  fetchMediaReviews,
  markMediaAsSeen,
  type MediaReviewsSummary,
  removeMediaAsSeen,
  REVIEW_QUALITY_OPTIONS,
  toggleMediaWatchlist,
  type WatchlistStatus,
} from "@/lib/reviews-api";

export interface MediaInteractionsPanelProps {
  readonly category: string;
  readonly externalId: string;
  readonly apiClient?: ApiClient;
  readonly onViewsCountChange?: (viewsCount: number) => void;
}

const EMPTY_SUMMARY: MediaReviewsSummary = {
  seen: false,
  watchlist_status: null,
  views_count: 0,
  self_review: null,
  reviews: [],
};

/** Interactive panel for marking media seen, editing reviews, and managing watchlist. */
export function MediaInteractionsPanel({
  category,
  externalId,
  apiClient,
  onViewsCountChange,
}: MediaInteractionsPanelProps) {
  const client = useMemo(() => apiClient ?? new ApiClient(), [apiClient]);
  const { user: viewer, isLoading: isAuthLoading } = useAuth();
  const [summary, setSummary] = useState<MediaReviewsSummary>(EMPTY_SUMMARY);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [qualityInput, setQualityInput] = useState<string>("");
  const [textInput, setTextInput] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const fresh = await fetchMediaReviews(category, externalId, client);
      setSummary(fresh);
      setQualityInput(fresh.self_review?.quality ? String(fresh.self_review.quality) : "");
      setTextInput(fresh.self_review?.text ?? "");
      onViewsCountChange?.(fresh.views_count);
    } catch {
      setSummary(EMPTY_SUMMARY);
    }
  }, [category, client, externalId, onViewsCountChange]);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }
    void loadSummary();
  }, [isAuthLoading, loadSummary]);

  async function handleSubmitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsBusy(true);
    try {
      await markMediaAsSeen(
        category,
        externalId,
        {
          quality: qualityInput ? Number(qualityInput) : null,
          text: textInput,
        },
        client,
      );
      setIsFormOpen(false);
      await loadSummary();
    } catch {
      setErrorMessage("Não foi possível salvar sua avaliação.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleRemoveSeen() {
    setErrorMessage(null);
    setIsBusy(true);
    try {
      await removeMediaAsSeen(category, externalId, client);
      setIsFormOpen(false);
      await loadSummary();
    } catch {
      setErrorMessage("Não foi possível remover esta obra dos vistos.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleWatchlist(status: WatchlistStatus) {
    setErrorMessage(null);
    setIsBusy(true);
    try {
      await toggleMediaWatchlist(category, externalId, status, client);
      await loadSummary();
    } catch {
      setErrorMessage("Não foi possível atualizar sua lista.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <section className="space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Avaliações e diário</h2>
          <p className="text-xs text-zinc-400">
            {summary.views_count}{" "}
            {summary.views_count === 1 ? "pessoa já marcou" : "pessoas já marcaram"} como vista.
          </p>
        </div>

        {viewer ? (
          <div className="flex flex-wrap items-center gap-2">
            {!summary.seen && (
              <>
                <SmoothButton
                  disabled={isBusy}
                  onClick={() => void handleWatchlist("planned")}
                  size="sm"
                  variant={summary.watchlist_status === "planned" ? "candy" : "outline"}
                >
                  {summary.watchlist_status === "planned" ? "Na lista (Quero ver)" : "Quero ver"}
                </SmoothButton>
                <SmoothButton
                  disabled={isBusy}
                  onClick={() => void handleWatchlist("watching")}
                  size="sm"
                  variant={summary.watchlist_status === "watching" ? "candy" : "outline"}
                >
                  Consumindo
                </SmoothButton>
              </>
            )}

            <SmoothButton
              color="accent"
              disabled={isBusy}
              onClick={() => setIsFormOpen((open) => !open)}
              size="sm"
              variant="candy"
            >
              {summary.seen ? "Editar avaliação" : "Marcar como visto"}
            </SmoothButton>

            {summary.seen && (
              <SmoothButton
                disabled={isBusy}
                onClick={() => void handleRemoveSeen()}
                size="sm"
                variant="outline"
              >
                Remover dos vistos
              </SmoothButton>
            )}
          </div>
        ) : (
          <p className="text-sm text-zinc-400">
            Entre na sua conta para marcar como visto, avaliar ou salvar na lista.{" "}
            <Link className="font-medium text-orange-400 hover:underline" href="/login">
              Entrar
            </Link>
          </p>
        )}
      </div>

      {errorMessage && (
        <p
          className="rounded-lg border border-red-900/60 bg-red-950/60 px-4 py-2.5 text-sm text-red-200"
          role="alert"
        >
          {errorMessage}
        </p>
      )}

      {viewer && isFormOpen && (
        <form
          className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4"
          onSubmit={handleSubmitReview}
        >
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-zinc-200" htmlFor="review-quality">
              Avaliação (opcional)
            </label>
            <select
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none sm:max-w-xs"
              id="review-quality"
              name="quality"
              onChange={(event) => setQualityInput(event.target.value)}
              value={qualityInput}
            >
              <option value="">Sem nota</option>
              {REVIEW_QUALITY_OPTIONS.map((option) => (
                <option key={option.value} value={String(option.value)}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-zinc-200" htmlFor="review-text">
              Resenha (opcional)
            </label>
            <textarea
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
              id="review-text"
              maxLength={2000}
              name="text"
              onChange={(event) => setTextInput(event.target.value)}
              placeholder="Descreva sua experiência com a obra..."
              rows={3}
              value={textInput}
            />
          </div>

          <div className="flex items-center gap-2">
            <SmoothButton color="accent" loading={isBusy} size="sm" type="submit" variant="candy">
              Salvar avaliação
            </SmoothButton>
            <SmoothButton
              onClick={() => setIsFormOpen(false)}
              size="sm"
              type="button"
              variant="ghost"
            >
              Cancelar
            </SmoothButton>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {summary.reviews.length === 0 ? (
          <p className="text-sm text-zinc-400">
            Nenhuma resenha publicada para esta obra até o momento.
          </p>
        ) : (
          <ul className="space-y-3">
            {summary.reviews.map((review) => (
              <li className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4" key={review.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    className="flex items-center gap-2.5 text-sm font-semibold text-white hover:text-orange-400"
                    href={`/profile/${review.author.username}`}
                  >
                    <Image
                      alt={review.author.display_name}
                      className="h-7 w-7 rounded-full object-cover"
                      height={28}
                      src={`/assets/icons/${review.author.icon_id}.png`}
                      width={28}
                    />
                    <span>{review.author.display_name}</span>
                  </Link>
                  {review.quality_label && (
                    <span className="rounded-full bg-orange-500/20 px-2.5 py-0.5 text-xs font-medium text-orange-300">
                      {review.quality_label}
                    </span>
                  )}
                </div>
                {review.text && <p className="mt-2 text-sm text-zinc-300">{review.text}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

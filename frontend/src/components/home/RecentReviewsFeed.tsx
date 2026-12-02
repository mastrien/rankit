"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ApiClient } from "@/lib/api-client";
import { MEDIA_CATEGORY_LABELS } from "@/lib/media-api";
import { fetchRecentReviews, type ReviewEntry } from "@/lib/reviews-api";

export interface RecentReviewsFeedProps {
  readonly apiClient?: ApiClient;
}

function FeedHeader() {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div className="space-y-1">
        <h2
          className="text-2xl font-semibold tracking-tight text-white"
          id="recent-reviews-heading"
        >
          Avaliações recentes da comunidade
        </h2>
        <p className="text-sm text-zinc-400">
          Últimas opiniões registradas pelos usuários do Rankit.
        </p>
      </div>
      <Link className="text-sm font-medium text-orange-400 hover:underline" href="/search">
        Buscar obras →
      </Link>
    </div>
  );
}

function RecentReviewCard({ review }: { readonly review: ReviewEntry }) {
  return (
    <article className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            className="flex items-center gap-2 text-sm font-medium text-zinc-200 hover:text-orange-400"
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
        <div>
          <Link
            className="font-semibold text-white hover:text-orange-400"
            href={`/media/${review.media.category}/${review.media.external_id}`}
          >
            {review.media.title}
          </Link>
          <p className="text-xs text-zinc-400">{MEDIA_CATEGORY_LABELS[review.media.category]}</p>
        </div>
        {review.text && <p className="text-sm text-zinc-300">{review.text}</p>}
      </div>
    </article>
  );
}

function FeedBody({
  isLoading,
  errorMessage,
  reviews,
}: {
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly reviews: readonly ReviewEntry[];
}) {
  if (isLoading) {
    return <p className="text-sm text-zinc-400">Carregando avaliações recentes...</p>;
  }
  if (errorMessage) {
    return (
      <p
        className="rounded-xl border border-red-900/60 bg-red-950/60 p-4 text-sm text-red-200"
        role="alert"
      >
        {errorMessage}
      </p>
    );
  }
  if (reviews.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 text-sm text-zinc-400">
        Ainda não há avaliações publicadas.{" "}
        <Link className="font-medium text-orange-400 hover:underline" href="/search">
          Explorar catálogo
        </Link>{" "}
        e registre a primeira!
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {reviews.map((review) => (
        <RecentReviewCard key={review.id} review={review} />
      ))}
    </div>
  );
}

/** Community recent reviews section rendered on the Rankit landing page. */
export function RecentReviewsFeed({ apiClient }: RecentReviewsFeedProps) {
  const client = useMemo(() => apiClient ?? new ApiClient(), [apiClient]);
  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMessage(null);
    void fetchRecentReviews(client, 15)
      .then((items) => {
        if (active) {
          setReviews(items);
        }
      })
      .catch(() => {
        if (active) {
          setReviews([]);
          setErrorMessage("Não foi possível carregar as avaliações recentes.");
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [client]);

  return (
    <section aria-labelledby="recent-reviews-heading" className="space-y-6">
      <FeedHeader />
      <FeedBody errorMessage={errorMessage} isLoading={isLoading} reviews={reviews} />
    </section>
  );
}

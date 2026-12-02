"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ApiClient } from "@/lib/api-client";
import { MEDIA_CATEGORY_LABELS } from "@/lib/media-api";
import { fetchUserActivity, type UserActivityResponse } from "@/lib/reviews-api";

export interface ProfileActivitySectionProps {
  readonly username: string;
  readonly apiClient?: ApiClient;
}

type ActivityTab = "diary" | "reviews" | "watchlist";

const EMPTY_ACTIVITY: UserActivityResponse = {
  watched_count: 0,
  reviews_count: 0,
  watchlist_count: 0,
  diary: [],
  reviews: [],
  watchlist: [],
};

/** Tabbed diary, reviews, and watchlist activity showcase on profile pages. */
export function ProfileActivitySection({ username, apiClient }: ProfileActivitySectionProps) {
  const client = useMemo(() => apiClient ?? new ApiClient(), [apiClient]);
  const [activity, setActivity] = useState<UserActivityResponse>(EMPTY_ACTIVITY);
  const [activeTab, setActiveTab] = useState<ActivityTab>("diary");

  useEffect(() => {
    let active = true;
    void fetchUserActivity(username, client)
      .then((loaded) => {
        if (active) {
          setActivity(loaded);
        }
      })
      .catch(() => {
        if (active) {
          setActivity(EMPTY_ACTIVITY);
        }
      });
    return () => {
      active = false;
    };
  }, [client, username]);

  return (
    <section className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Diário e avaliações</h2>
        <div aria-label="Atividades do perfil" className="flex flex-wrap gap-2" role="group">
          <button
            aria-pressed={activeTab === "diary"}
            className={
              activeTab === "diary"
                ? "rounded-full bg-orange-500 px-3.5 py-1 text-xs font-medium text-white"
                : "rounded-full border border-zinc-700 bg-zinc-950 px-3.5 py-1 text-xs text-zinc-300"
            }
            onClick={() => setActiveTab("diary")}
            type="button"
          >
            Diário ({activity.watched_count})
          </button>
          <button
            aria-pressed={activeTab === "reviews"}
            className={
              activeTab === "reviews"
                ? "rounded-full bg-orange-500 px-3.5 py-1 text-xs font-medium text-white"
                : "rounded-full border border-zinc-700 bg-zinc-950 px-3.5 py-1 text-xs text-zinc-300"
            }
            onClick={() => setActiveTab("reviews")}
            type="button"
          >
            Avaliações ({activity.reviews_count})
          </button>
          <button
            aria-pressed={activeTab === "watchlist"}
            className={
              activeTab === "watchlist"
                ? "rounded-full bg-orange-500 px-3.5 py-1 text-xs font-medium text-white"
                : "rounded-full border border-zinc-700 bg-zinc-950 px-3.5 py-1 text-xs text-zinc-300"
            }
            onClick={() => setActiveTab("watchlist")}
            type="button"
          >
            Lista ({activity.watchlist_count})
          </button>
        </div>
      </div>

      {activeTab === "diary" &&
        (activity.diary.length === 0 ? (
          <p className="text-sm text-zinc-400">Nenhuma obra registrada no diário ainda.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activity.diary.map((entry) => (
              <Link
                className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 hover:border-orange-500/60"
                href={`/media/${entry.media.category}/${entry.media.external_id}`}
                key={entry.id}
              >
                <Image
                  alt={entry.media.title}
                  className="h-16 w-12 shrink-0 rounded object-cover"
                  height={64}
                  src={entry.media.poster_url || "/assets/banners/0.png"}
                  width={48}
                />
                <div>
                  <p className="text-sm font-medium text-white">{entry.media.title}</p>
                  <p className="text-xs text-zinc-400">
                    {MEDIA_CATEGORY_LABELS[entry.media.category]}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ))}

      {activeTab === "reviews" &&
        (activity.reviews.length === 0 ? (
          <p className="text-sm text-zinc-400">Nenhuma avaliação publicada ainda.</p>
        ) : (
          <ul className="space-y-3">
            {activity.reviews.map((review) => (
              <li className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4" key={review.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    className="text-sm font-semibold text-white hover:text-orange-400"
                    href={`/media/${review.media.category}/${review.media.external_id}`}
                  >
                    {review.media.title}
                  </Link>
                  {review.quality_label && (
                    <span className="rounded-full bg-orange-500/20 px-2.5 py-0.5 text-xs font-medium text-orange-300">
                      {review.quality_label}
                    </span>
                  )}
                </div>
                {review.text && <p className="mt-1.5 text-sm text-zinc-300">{review.text}</p>}
              </li>
            ))}
          </ul>
        ))}

      {activeTab === "watchlist" &&
        (activity.watchlist.length === 0 ? (
          <p className="text-sm text-zinc-400">Nenhuma obra na lista de desejos ainda.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activity.watchlist.map((item) => (
              <Link
                className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 hover:border-orange-500/60"
                href={`/media/${item.media.category}/${item.media.external_id}`}
                key={item.id}
              >
                <div>
                  <p className="text-sm font-medium text-white">{item.media.title}</p>
                  <p className="text-xs text-zinc-400">
                    {MEDIA_CATEGORY_LABELS[item.media.category]}
                  </p>
                </div>
                <span className="rounded-full border border-zinc-700 px-2.5 py-0.5 text-xs text-zinc-300">
                  {item.status === "watching" ? "Consumindo" : "Quero ver"}
                </span>
              </Link>
            ))}
          </div>
        ))}
    </section>
  );
}

import { useState } from 'react';
import { Check, Loader, Star } from 'lucide-react';
import useListEntryMutation from '../hooks/useListEntryMutation';
import { formatDate } from '../utils/dateUtils';
import { knownEpisodeTotal } from '../utils/episodes';
import { meaningfulEpisodeTitle } from './detailTabs/format';
import EpisodeRatingPicker from './detailTabs/EpisodeRatingPicker';

// Broadcast dates arrive as plain days (YYYY-MM-DD): shown as that day, in any time zone.
const AIRED_OPTIONS = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };

/**
 * What the watched toggle on episode `number` does, given progress `watched`:
 * ticking an unwatched episode marks it and every one before it; unticking a
 * watched one sets progress back to just before it.
 */
export function toggleAction(number, watched) {
    if (number <= watched) {
        return {
            target: number - 1,
            label: number === watched
                ? `Mark episode ${number} unwatched`
                : `Mark episodes ${number}–${watched} unwatched`,
        };
    }
    return {
        target: number,
        label: number === watched + 1
            ? `Mark episode ${number} watched`
            : `Mark episodes ${watched + 1}–${number} watched`,
    };
}

function WatchToggle({ number, watched, onToggle }) {
    const isWatched = number <= watched;
    const { target, label } = toggleAction(number, watched);

    return (
        <button
            type="button"
            onClick={() => onToggle(target)}
            aria-label={label}
            title={label}
            className="group/toggle grid h-10 w-10 shrink-0 place-items-center rounded-full outline-none focus-visible:bg-white/[0.08]"
        >
            <span
                className={`grid h-6 w-6 place-items-center rounded-full border-[1.5px] transition-colors ${
                    isWatched
                        ? 'border-transparent bg-[var(--status-watching)] text-[var(--on-signature)]'
                        : 'border-[var(--line-4)] text-transparent group-hover/toggle:border-[var(--text-2)] group-hover/toggle:text-[var(--text-2)]'
                }`}
            >
                <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
            </span>
        </button>
    );
}

function EpisodeRow({
    episode,
    animeTitle,
    watched,
    canTrackProgress,
    isAuthenticated,
    isRatingPending,
    onToggle,
    onRate,
    onClearRating,
}) {
    const [raised, setRaised] = useState(false);
    const number = episode.number;
    const isWatched = canTrackProgress && number <= watched;
    const title = meaningfulEpisodeTitle(episode) || `Episode ${number}`;
    const aired = formatDate(episode.aired, AIRED_OPTIONS);
    const publicAverage = episode.average_rating != null ? Number(episode.average_rating) : null;
    const ratingCount = Number(episode.rating_count || 0);
    const hasPublicRating = publicAverage != null && ratingCount > 0;
    // Beside a thumbnail a phone row has room for the date only.
    const ratingVisibility = episode.thumbnail ? 'hidden sm:inline-flex' : 'inline-flex';
    const userRating = episode.user_rating != null ? Number(episode.user_rating).toFixed(1) : '';

    return (
        <article
            id={`episode-${number}`}
            data-state={isWatched ? 'watched' : 'unwatched'}
            className={`group relative flex min-w-0 items-center gap-3 rounded-[var(--radius-md)] bg-[var(--ink-1)] py-2.5 pl-2 pr-1.5 transition-colors has-[>a:hover]:bg-[var(--ink-2)] sm:gap-4 sm:pl-3 sm:pr-2 ${raised ? 'z-30' : 'focus-within:z-30'}`}
        >
            <a
                href={episode.crunchyroll_url}
                target="_blank"
                rel="noreferrer"
                className="absolute inset-0 z-0 rounded-[inherit]"
                aria-label={`Watch episode ${number}`}
            >
                <span className="sr-only">Watch episode {number}</span>
            </a>

            <span className="pointer-events-none w-7 shrink-0 text-center text-lg font-medium tabular text-[var(--text-3)] sm:w-9 sm:text-xl">
                {number}
            </span>

            {episode.thumbnail && (
                <div className="pointer-events-none relative aspect-video w-24 shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-[var(--ink-3)] sm:w-36">
                    <img
                        src={episode.thumbnail}
                        alt={`${animeTitle || 'Anime'} episode ${number}`}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover"
                    />
                    {isWatched && <span className="absolute inset-x-0 bottom-0 h-1 bg-[var(--status-watching)]" aria-hidden="true" />}
                </div>
            )}

            <div className="pointer-events-none min-w-0 flex-1">
                <h3 className="truncate text-[15px] font-medium text-[var(--text-1)] transition-colors group-has-[>a:hover]:text-[var(--signature)]">
                    {title}
                </h3>
                <p className="mt-0.5 flex items-center gap-2 truncate text-[13px] tabular text-[var(--text-3)]">
                    {isWatched && <span className="sr-only">Watched</span>}
                    {aired && <span>{aired}</span>}
                    {aired && hasPublicRating && <span aria-hidden="true" className={ratingVisibility}>·</span>}
                    {hasPublicRating && (
                        <span className={`items-center gap-1 ${ratingVisibility}`} title={`Average of ${ratingCount} rating${ratingCount === 1 ? '' : 's'}`}>
                            <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                            {publicAverage.toFixed(2)} ({ratingCount})
                        </span>
                    )}
                </p>
            </div>

            {isAuthenticated && (
                <div className="relative z-10 flex shrink-0 items-center gap-0.5">
                    <EpisodeRatingPicker
                        episodeNumber={number}
                        value={userRating}
                        pending={isRatingPending}
                        onRate={(value) => onRate?.(number, value)}
                        onClear={() => onClearRating?.(number)}
                        onOpenChange={setRaised}
                    />
                    {canTrackProgress && <WatchToggle number={number} watched={watched} onToggle={onToggle} />}
                </div>
            )}
        </article>
    );
}

export default function EpisodesTab({
    anime,
    episodes,
    isAuthenticated,
    totalCount,
    isLoading,
    hasError,
    hasNextPage,
    isFetchingNextPage,
    ratingPendingEpisodeNumber,
    onRateEpisode,
    onClearEpisodeRating,
    onLoadMore,
    onRetry,
    listEntry,
}) {
    // G2 passes `listEntry` (the anime's `user_list_status`); until then read it off the anime.
    const resolvedEntry = listEntry !== undefined ? listEntry : anime?.user_list_status;
    const { entry, setProgress } = useListEntryMutation({
        anime: { id: anime?.id, slug: anime?.slug, episode_count: anime?.episode_count },
        entry: resolvedEntry,
    });

    const inList = Boolean(entry.id || entry.status);
    const watched = inList ? entry.episodes_watched || 0 : 0;
    const canTrackProgress = Boolean(isAuthenticated && anime?.id);
    const duration = anime?.duration_minutes || 24;
    const resolvedCount = Number.isFinite(totalCount) && totalCount > 0 ? totalCount : episodes.length;
    const progressTotal = knownEpisodeTotal(anime) ?? (resolvedCount || null);

    if (isLoading && episodes.length === 0) {
        return (
            <div className="flex justify-center items-center py-24 animate-tab-content" data-testid="watch-tab">
                <Loader className="w-8 h-8 text-[var(--text-3)] animate-spin" aria-label="Loading episodes" />
            </div>
        );
    }

    if (hasError && episodes.length === 0) {
        return (
            <div className="py-10 animate-tab-content" data-testid="watch-tab">
                <p className="text-[15px] text-[var(--text-2)]">
                    Couldn’t load the episodes.{' '}
                    <button type="button" onClick={onRetry} className="text-link">
                        Try again
                    </button>
                </p>
            </div>
        );
    }

    if (episodes.length === 0) {
        return (
            <div className="py-10 animate-tab-content" data-testid="watch-tab">
                <p className="text-[15px] text-[var(--text-2)]">No episodes listed for this one yet.</p>
            </div>
        );
    }

    const countLine = episodes.length < resolvedCount
        ? `Showing ${episodes.length} of ${resolvedCount} episodes`
        : `${resolvedCount} episode${resolvedCount === 1 ? '' : 's'}`;

    return (
        <div className="animate-tab-content min-w-0 space-y-3" data-testid="watch-tab">
            <div className="flex items-baseline justify-between gap-4 text-sm tabular text-[var(--text-3)]">
                <p className="min-w-0 truncate">
                    {countLine}<span className="hidden sm:inline"> · {duration} min each</span>
                </p>
                {canTrackProgress && inList && (
                    <p className="shrink-0">
                        <span className="font-medium text-[var(--text-1)]">{watched}</span> / {progressTotal ?? '?'} watched
                    </p>
                )}
            </div>

            <div className="min-w-0 space-y-1.5">
                {episodes.map((episode) => (
                    <EpisodeRow
                        key={episode.number}
                        episode={episode}
                        animeTitle={anime?.title}
                        watched={watched}
                        canTrackProgress={canTrackProgress}
                        isAuthenticated={isAuthenticated}
                        isRatingPending={ratingPendingEpisodeNumber === episode.number}
                        onToggle={setProgress}
                        onRate={onRateEpisode}
                        onClearRating={onClearEpisodeRating}
                    />
                ))}
            </div>

            {hasNextPage && (
                <div className="flex justify-center pt-2">
                    <button
                        type="button"
                        onClick={onLoadMore}
                        disabled={isFetchingNextPage}
                        className="btn-secondary text-[15px] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {isFetchingNextPage && <Loader className="h-4 w-4 animate-spin" />}
                        {isFetchingNextPage ? 'Loading…' : 'Load more episodes'}
                    </button>
                </div>
            )}
        </div>
    );
}

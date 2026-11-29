import { useEffect, useRef, useState } from 'react';
import { Loader, Star } from 'lucide-react';
import usePresence from '../../hooks/usePresence';

const STARS = [1, 2, 3, 4, 5];
// 0.5 … 5.0, in the strings the ratings API takes.
const STEPS = Array.from({ length: 10 }, (_, index) => ((index + 1) / 2).toFixed(1));

/** A star drawn full, half or empty for `fill` 1, 0.5 or 0. */
function StarGlyph({ fill, size = 'h-7 w-7' }) {
    return (
        <span className={`relative block ${size}`} aria-hidden="true">
            <Star className={`absolute inset-0 ${size} text-[var(--line-4)]`} strokeWidth={1.75} />
            {fill > 0 && (
                <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: fill >= 1 ? '100%' : '50%' }}>
                    <Star className={`${size} fill-[var(--status-on-hold)] text-[var(--status-on-hold)]`} strokeWidth={1.75} />
                </span>
            )}
        </span>
    );
}

/**
 * Your rating of one episode, 0.5 to 5 stars: a small button showing it,
 * opening a five-star picker (each star's halves are the half steps).
 * Arrow keys move and pick like a radio group. `value` is '' when unrated.
 */
export default function EpisodeRatingPicker({ episodeNumber, value = '', pending = false, onRate, onClear, onOpenChange }) {
    const [open, setOpen] = useState(false);
    const [hover, setHover] = useState(null);
    const containerRef = useRef(null);
    const triggerRef = useRef(null);
    const radioRefs = useRef([]);
    const popover = usePresence(open, 120);
    const current = value ? Number(value) : 0;
    const shown = hover ?? current;

    const setOpenState = (next) => {
        setOpen(next);
        setHover(null);
        onOpenChange?.(next);
    };

    useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (event) => {
            if (!containerRef.current?.contains(event.target)) setOpenState(false);
        };
        const onKeyDown = (event) => {
            if (event.key !== 'Escape') return;
            setOpenState(false);
            triggerRef.current?.focus();
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('touchstart', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        // Focus the chosen step (or the first) so the keyboard can rate at once.
        const index = current > 0 ? STEPS.indexOf(current.toFixed(1)) : 0;
        radioRefs.current[Math.max(0, index)]?.focus();
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('touchstart', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

    const pick = (step) => {
        setOpenState(false);
        triggerRef.current?.focus();
        if (step !== (current ? current.toFixed(1) : '')) onRate?.(step);
    };

    const clear = () => {
        setOpenState(false);
        triggerRef.current?.focus();
        onClear?.();
    };

    const onRadioKeyDown = (event, index) => {
        const moves = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
        if (!(event.key in moves)) return;
        event.preventDefault();
        const next = Math.min(STEPS.length - 1, Math.max(0, index + moves[event.key]));
        radioRefs.current[next]?.focus();
        setHover(Number(STEPS[next]));
    };

    const tabStop = current > 0 ? STEPS.indexOf(current.toFixed(1)) : 0;

    return (
        <div ref={containerRef} className="relative">
            <button
                ref={triggerRef}
                type="button"
                disabled={pending}
                onClick={() => setOpenState(!open)}
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-label={`Rate episode ${episodeNumber}: ${current ? `${value} stars` : 'not rated'}`}
                className={`inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2.5 text-sm font-medium tabular outline-none transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.08] disabled:cursor-wait ${
                    current ? 'text-[var(--status-on-hold)]' : 'text-[var(--text-3)] hover:text-[var(--text-1)]'
                }`}
            >
                {pending ? (
                    <Loader className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                    <Star className={`h-4 w-4 ${current ? 'fill-current' : ''}`} aria-hidden="true" />
                )}
                {current ? <span>{value}</span> : null}
            </button>

            {popover.mounted && (
                <div
                    role="dialog"
                    aria-label={`Rate episode ${episodeNumber}`}
                    data-state={popover.closing ? 'closing' : 'open'}
                    inert={popover.closing || undefined}
                    className={`popover-in absolute right-0 top-full z-[320] mt-2 w-[15.5rem] rounded-xl bg-[var(--ink-3)] p-3 shadow-[var(--shadow-pop)] ${popover.closing ? 'pointer-events-none' : ''}`}
                >
                    <div className="flex items-baseline justify-between px-1">
                        <p className="text-sm font-medium text-[var(--text-1)]">Episode {episodeNumber}</p>
                        <p className="text-sm tabular text-[var(--text-2)]">
                            {shown ? <><span className="text-[var(--status-on-hold)]">{shown.toFixed(1)}</span> / 5</> : 'Not rated'}
                        </p>
                    </div>

                    <div
                        role="radiogroup"
                        aria-label={`Stars for episode ${episodeNumber}`}
                        className="mt-2 flex items-center justify-between"
                        onMouseLeave={() => setHover(null)}
                    >
                        {STARS.map((star) => {
                            const fill = shown >= star ? 1 : shown >= star - 0.5 ? 0.5 : 0;
                            return (
                                <span key={star} className="relative grid h-11 w-11 place-items-center">
                                    <StarGlyph fill={fill} />
                                    {[star - 0.5, star].map((step, half) => {
                                        const label = step.toFixed(1);
                                        const index = STEPS.indexOf(label);
                                        return (
                                            <button
                                                key={label}
                                                ref={(node) => { radioRefs.current[index] = node; }}
                                                type="button"
                                                role="radio"
                                                aria-checked={current === step}
                                                aria-label={`${label} stars`}
                                                tabIndex={index === tabStop ? 0 : -1}
                                                onMouseEnter={() => setHover(step)}
                                                onFocus={() => setHover(step)}
                                                onKeyDown={(event) => onRadioKeyDown(event, index)}
                                                onClick={() => pick(label)}
                                                className={`absolute inset-y-0 w-1/2 rounded-md outline-none focus-visible:bg-white/[0.08] ${half === 0 ? 'left-0' : 'right-0'}`}
                                            />
                                        );
                                    })}
                                </span>
                            );
                        })}
                    </div>

                    {current > 0 && (
                        <button
                            type="button"
                            onClick={clear}
                            aria-label={`Clear rating for episode ${episodeNumber}`}
                            className="mt-2 flex h-9 w-full items-center justify-center rounded-lg text-sm text-[var(--text-2)] transition-colors hover:bg-white/[0.06] hover:text-[var(--text-1)]"
                        >
                            Clear rating
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

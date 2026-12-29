"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  faGripVertical,
  faListUl,
  faPause,
  faPlay,
  faTrashCan,
} from "@fortawesome/free-solid-svg-icons";
import gsap from "gsap";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { EmptyState, MediaArtwork, Sheet } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useIsomorphicLayoutEffect, useMotionReduced } from "@/lib/motion";
import { useAppStore, type QueueItem } from "@/lib/store";
import { cn, formatDuration } from "@/lib/utils";

const queueActionClass =
  "inline-flex min-h-[44px] items-center rounded-full px-3 text-xs font-semibold text-ink-secondary transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink-secondary";

function SortableQueueRow({
  item,
  onPlay,
  onRemove,
  reducedMotion,
}: {
  item: QueueItem;
  onPlay: () => void;
  onRemove: () => void;
  reducedMotion: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.uid,
  });
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [swipeX, setSwipeX] = useState(0);
  const swipeRef = useRef(0);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const swipingRef = useRef(false);
  const [swiping, setSwiping] = useState(false);
  const suppressClickRef = useRef(false);
  const deleteZoneWidth = 96;
  const armed = swipeX >= 72;

  function handlePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    startRef.current = { x: event.clientX, y: event.clientY };
    swipingRef.current = false;
    setSwiping(false);
    suppressClickRef.current = false;
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = startRef.current;
    if (!start) {
      return;
    }
    if (suppressClickRef.current && !swipingRef.current) {
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!swipingRef.current) {
      if (dx > 10 && dx > Math.abs(dy) * 1.2) {
        swipingRef.current = true;
        setSwiping(true);
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture is optional.
        }
      } else if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        if (Math.abs(dy) > Math.abs(dx)) {
          startRef.current = null;
        }
        return;
      } else {
        return;
      }
    }
    const next = Math.max(0, Math.min(deleteZoneWidth, dx));
    swipeRef.current = next;
    setSwipeX(next);
  }

  function finishSwipe(event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) {
    const wasSwiping = swipingRef.current;
    if (wasSwiping) {
      suppressClickRef.current = true;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if capture was not held.
      }
      const shouldRemove = !cancelled && swipeRef.current >= 72;
      swipeRef.current = 0;
      setSwipeX(0);
      swipingRef.current = false;
      setSwiping(false);
      startRef.current = null;
      if (shouldRemove) {
        onRemove();
        return;
      }
    }
    swipingRef.current = false;
    setSwiping(false);
    startRef.current = null;
    if (wasSwiping) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 140);
    }
  }

  useIsomorphicLayoutEffect(() => {
    const element = contentRef.current;
    if (!element) {
      return;
    }
    if (reducedMotion) {
      gsap.set(element, { clearProps: "opacity,transform" });
      return;
    }
    const tween = gsap.fromTo(
      element,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.32, ease: "power2.out", clearProps: "opacity,transform" },
    );
    return () => {
      tween.kill();
    };
  }, [reducedMotion]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      data-uid={item.uid}
      className={cn(
        "relative list-none overflow-hidden rounded-[16px]",
        isDragging && "glass-strong shadow-2xl",
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 flex w-24 items-center justify-center transition-colors",
          armed ? "bg-ink/10 text-ink" : "text-ink-tertiary",
        )}
        aria-hidden="true"
      >
        <span className={cn("flex h-9 w-9 items-center justify-center rounded-full", armed && "omo-delete-shake")}>
          <Icon icon={faTrashCan} className="h-4 w-4" />
        </span>
      </div>
      <div
        className={cn(
          "relative rounded-[14px] transition-transform duration-200",
          swiping && "transition-none",
          isDragging ? "bg-transparent" : "hover:bg-ink/5",
        )}
        style={{ transform: `translate3d(${swipeX}px, 0, 0)` }}
      >
        <div ref={contentRef} className="flex items-center gap-1 pr-1">
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(event) => finishSwipe(event)}
            onPointerCancel={(event) => finishSwipe(event, true)}
            onKeyDown={(event) => {
              if (event.key === "Delete" || event.key === "Backspace") {
                event.preventDefault();
                onRemove();
              }
            }}
            onClick={() => {
              if (suppressClickRef.current) {
                return;
              }
              onPlay();
            }}
            className="flex min-h-[56px] min-w-0 flex-1 touch-pan-y items-center gap-3 rounded-[14px] px-1.5 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
            aria-label={`Play ${item.song.title} by ${item.song.artist}. Swipe right or press Delete to remove.`}
            aria-keyshortcuts="Delete"
          >
            <MediaArtwork path={item.song.artworkUrl} alt={item.song.title} className="h-11 w-11 rounded-[10px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{item.song.title}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
                <span className="truncate">{item.song.artist}</span>
                <span className="shrink-0 text-ink-tertiary tabular-nums">
                  {formatDuration(item.song.durationMs)}
                </span>
              </span>
            </span>
          </button>
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag to reorder ${item.song.title}`}
            title="Drag to reorder"
            className="flex h-11 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-full text-ink-tertiary/70 transition-colors hover:bg-ink/10 hover:text-ink active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
          >
            <Icon icon={faGripVertical} className="h-4 w-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

export function QueueSheet() {
  const open = useAppStore((state) => state.queueOpen);
  const setQueueOpen = useAppStore((state) => state.setQueueOpen);
  const queue = useAppStore((state) => state.queue);
  const currentIndex = useAppStore((state) => state.currentIndex);
  const playing = useAppStore((state) => state.playing);
  const togglePlay = useAppStore((state) => state.togglePlay);
  const moveInQueue = useAppStore((state) => state.moveInQueue);
  const removeFromQueue = useAppStore((state) => state.removeFromQueue);
  const playQueueIndex = useAppStore((state) => state.playQueueIndex);
  const clearQueue = useAppStore((state) => state.clearQueue);
  const shuffleQueue = useAppStore((state) => state.shuffleQueue);
  const reducedMotion = useMotionReduced();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const currentItem =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  const currentUid = currentItem?.uid;
  const upcomingStart = currentItem ? currentIndex + 1 : 0;
  const upcoming = queue.slice(upcomingStart);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 140, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (!open || !currentUid) {
      return;
    }
    const timer = window.setTimeout(() => {
      const container = scrollRef.current;
      const list = listRef.current;
      const target = list?.querySelector<HTMLElement>(`[data-uid="${currentUid}"]`);
      if (!container || !list || !target) {
        return;
      }
      const top = Math.max(0, list.offsetTop + target.offsetTop - container.clientHeight / 2 + target.offsetHeight / 2);
      if (reducedMotion) {
        container.scrollTop = top;
        return;
      }
      gsap.to(container, {
        scrollTop: top,
        duration: 0.55,
        ease: "power3.out",
        overwrite: "auto",
      });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [open, currentUid, reducedMotion]);

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const from = queue.findIndex((item) => item.uid === active.id);
    const to = queue.findIndex((item) => item.uid === over.id);
    if (from >= 0 && to >= 0) {
      moveInQueue(from, to);
    }
  }

  return (
    <Sheet open={open} onClose={() => setQueueOpen(false)} title="Queue" fullHeight scrollRef={scrollRef}>
      <div ref={listRef} className="relative pb-2">
        {queue.length === 0 ? (
          <EmptyState
            icon={faListUl}
            title="Your queue is empty"
            description="Play a song or use a song's menu to add it to the queue."
          />
        ) : (
          <>
            {currentItem ? (
              <section aria-label="Now playing">
                <h3 className="mb-2 px-1 text-[13px] font-semibold text-ink-secondary">Now playing</h3>
                <div
                  data-uid={currentItem.uid}
                  className="flex items-center gap-3 rounded-[20px] bg-ink/[0.08] p-3"
                >
                  <MediaArtwork
                    path={currentItem.song.artworkUrl}
                    alt={currentItem.song.title}
                    className="h-[52px] w-[52px] rounded-[14px]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-ink">{currentItem.song.title}</p>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-secondary">
                      <span className="truncate">{currentItem.song.artist}</span>
                      <span
                        className={cn("omo-eq shrink-0", !playing && "omo-eq-paused")}
                        aria-hidden="true"
                      >
                        <span />
                        <span />
                        <span />
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={playing ? "Pause current track" : "Play current track"}
                    title={playing ? "Pause" : "Play"}
                    className="glass-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    <Icon icon={playing ? faPause : faPlay} className="h-4 w-4" />
                  </button>
                </div>
              </section>
            ) : null}

            <section className="mt-5" aria-label="Up next">
              <div className="mb-1 flex items-center justify-between gap-2 pl-1">
                <div className="flex min-w-0 items-baseline gap-2">
                  <h3 className="text-[13px] font-semibold text-ink-secondary">Up next</h3>
                  <span className="text-[11px] tabular-nums text-ink-tertiary">
                    {upcoming.length} {upcoming.length === 1 ? "track" : "tracks"}
                  </span>
                </div>
                <div className="-mr-2 flex items-center">
                  <button
                    type="button"
                    onClick={shuffleQueue}
                    disabled={queue.length < 2}
                    className={queueActionClass}
                  >
                    Shuffle
                  </button>
                  <button
                    type="button"
                    onClick={clearQueue}
                    disabled={queue.length === 0}
                    className={queueActionClass}
                  >
                    Clear
                  </button>
                </div>
              </div>
              {upcoming.length === 0 ? (
                <p className="px-1 py-6 text-center text-sm text-ink-secondary">Nothing up next</p>
              ) : (
                <>
                  <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext items={upcoming.map((item) => item.uid)} strategy={verticalListSortingStrategy}>
                      <div className="relative space-y-0.5">
                        {upcoming.map((item, index) => (
                          <SortableQueueRow
                            key={item.uid}
                            item={item}
                            reducedMotion={reducedMotion}
                            onPlay={() => playQueueIndex(upcomingStart + index)}
                            onRemove={() => removeFromQueue(item.uid)}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                  <p className="mt-4 text-center text-[11px] leading-relaxed text-ink-tertiary">
                    Drag to reorder. Swipe right or press Delete to remove.
                  </p>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </Sheet>
  );
}

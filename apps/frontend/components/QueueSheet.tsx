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
  faShuffle,
  faTrash,
  faTrashCan,
} from "@fortawesome/free-solid-svg-icons";
import gsap from "gsap";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { EmptyState, IconButton, MediaArtwork, Sheet } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useIsomorphicLayoutEffect, useMotionReduced } from "@/lib/motion";
import { useAppStore, type QueueItem } from "@/lib/store";
import { cn, formatDuration } from "@/lib/utils";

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
  const suppressClickRef = useRef(false);

  function handlePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    startRef.current = { x: event.clientX, y: event.clientY };
    swipingRef.current = false;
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
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        swipingRef.current = true;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture is optional.
        }
      } else {
        return;
      }
    }
    const next = Math.max(-132, Math.min(0, dx));
    swipeRef.current = next;
    setSwipeX(next);
  }

  function finishSwipe(event: ReactPointerEvent<HTMLButtonElement>) {
    const wasSwiping = swipingRef.current;
    if (wasSwiping) {
      suppressClickRef.current = true;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if capture was not held.
      }
      if (swipeRef.current <= -72) {
        swipeRef.current = 0;
        onRemove();
        return;
      }
      swipeRef.current = 0;
      setSwipeX(0);
    }
    swipingRef.current = false;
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
      <div className="pointer-events-none absolute inset-y-0 right-0 flex w-24 items-center justify-center text-ink-secondary">
        <Icon icon={faTrashCan} className="h-4 w-4" />
      </div>
      <div
        className={cn(
          "relative transition-transform duration-200",
          isDragging ? "bg-transparent" : "hover:bg-ink/5",
        )}
        style={{ transform: `translate3d(${swipeX}px, 0, 0)` }}
      >
        <div ref={contentRef} className="flex items-center gap-0.5 pr-1">
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishSwipe}
            onPointerCancel={finishSwipe}
            onClick={() => {
              if (suppressClickRef.current) {
                return;
              }
              onPlay();
            }}
            className="flex min-h-[58px] min-w-0 flex-1 touch-pan-y items-center gap-3 rounded-[16px] px-1.5 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
            aria-label={`Play ${item.song.title} by ${item.song.artist}`}
          >
            <MediaArtwork path={item.song.artworkUrl} alt={item.song.title} className="h-11 w-11 rounded-[10px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{item.song.title}</span>
              <span className="mt-0.5 block truncate text-xs text-ink-secondary">
                {item.song.artist}
                <span className="text-ink-tertiary"> · {formatDuration(item.song.durationMs)}</span>
              </span>
            </span>
          </button>
          <button
            type="button"
            aria-label={`Remove ${item.song.title} from queue`}
            title="Remove from queue"
            onClick={onRemove}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-tertiary transition-colors hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
          >
            <Icon icon={faTrash} className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag to reorder ${item.song.title}`}
            title="Drag to reorder"
            className="flex h-11 w-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-full text-ink-tertiary transition-colors hover:bg-ink/10 hover:text-ink active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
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
      <div ref={listRef} className="relative">
        <div className="mb-5 flex items-center gap-3">
          {currentItem ? (
            <MediaArtwork
              path={currentItem.song.artworkUrl}
              alt={currentItem.song.title}
              className="h-12 w-12 rounded-[12px]"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-ink-tertiary">
              {currentItem?.song.album ? "Album" : "Queue"}
            </p>
            <p className="truncate text-base font-semibold text-ink">
              {currentItem?.song.album || currentItem?.song.title || `${queue.length} tracks`}
            </p>
          </div>
          <IconButton
            icon={faShuffle}
            label="Shuffle queue"
            size="sm"
            onClick={shuffleQueue}
            disabled={queue.length < 2}
          />
          <IconButton
            icon={faTrash}
            label="Clear queue"
            size="sm"
            onClick={clearQueue}
            disabled={queue.length === 0}
          />
        </div>

        {queue.length === 0 ? (
          <EmptyState icon={faListUl} title="Your queue is empty" />
        ) : (
          <>
            {currentItem ? (
              <section className="mb-5">
                <h3 className="mb-1.5 px-1 text-[13px] font-semibold text-ink-secondary">Playing Now</h3>
                <div
                  data-uid={currentItem.uid}
                  className="glass flex items-center gap-3 rounded-[18px] p-2.5"
                >
                  <MediaArtwork
                    path={currentItem.song.artworkUrl}
                    alt={currentItem.song.title}
                    className="h-12 w-12 rounded-[12px]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{currentItem.song.title}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-secondary">{currentItem.song.artist}</p>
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

            <section>
              <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                <h3 className="text-[13px] font-semibold text-ink-secondary">Playing Next</h3>
                <span className="text-[11px] tabular-nums text-ink-tertiary">
                  {upcoming.length} {upcoming.length === 1 ? "track" : "tracks"}
                </span>
              </div>
              {upcoming.length === 0 ? (
                <p className="glass rounded-[18px] px-4 py-3.5 text-sm text-ink-secondary">Nothing up next</p>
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
                    Drag to reorder. Swipe left or use trash to remove.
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

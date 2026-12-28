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
  faShuffle,
  faTrash,
  faTrashCan,
  faVolumeHigh,
} from "@fortawesome/free-solid-svg-icons";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { EmptyState, GlassButton, MediaArtwork, Sheet } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore, type QueueItem } from "@/lib/store";
import { cn, formatDuration } from "@/lib/utils";

function SortableQueueRow({
  item,
  index,
  isCurrent,
  onPlay,
  onRemove,
}: {
  item: QueueItem;
  index: number;
  isCurrent: boolean;
  onPlay: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.uid,
  });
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
        "relative list-none overflow-hidden rounded-medium border border-line",
        isCurrent ? "bg-ink/10" : "bg-surface",
        isDragging && "shadow-2xl ring-1 ring-ink/20",
      )}
    >
      <div className="pointer-events-none absolute inset-y-0 right-0 flex w-24 items-center justify-center text-ink-secondary">
        <Icon icon={faTrashCan} className="h-4 w-4" />
      </div>
      <div
        className={cn(
          "relative flex items-center gap-1 pr-1",
          isCurrent ? "bg-ink/10" : "bg-surface",
          swipeX === 0 && "transition-transform duration-200",
        )}
        style={{ transform: `translate3d(${swipeX}px, 0, 0)` }}
      >
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag to reorder ${item.song.title}`}
          className="flex h-12 w-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-medium text-ink-tertiary hover:text-ink active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
        >
          <Icon icon={faGripVertical} className="h-4 w-4" />
        </button>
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
          className="flex min-h-[56px] min-w-0 flex-1 touch-pan-y items-center gap-3 rounded-medium py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
          aria-label={`${isCurrent ? "Current track" : "Play"} ${item.song.title} by ${item.song.artist}`}
        >
          <span className="w-5 shrink-0 text-center text-[11px] tabular-nums text-ink-tertiary">
            {isCurrent ? <Icon icon={faVolumeHigh} className="inline h-3 w-3 text-ink" /> : index + 1}
          </span>
          <MediaArtwork path={item.song.artworkUrl} alt={item.song.title} className="h-10 w-10" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-ink">{item.song.title}</span>
            <span className="block truncate text-xs text-ink-tertiary">{item.song.artist}</span>
          </span>
          <span className="shrink-0 pr-1 text-[11px] tabular-nums text-ink-tertiary">
            {formatDuration(item.song.durationMs)}
          </span>
        </button>
        <button
          type="button"
          aria-label={`Remove ${item.song.title} from queue`}
          title="Remove"
          onClick={onRemove}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-tertiary transition-colors hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
        >
          <Icon icon={faTrash} className="h-3.5 w-3.5" />
        </button>
      </div>
    </li>
  );
}

export function QueueSheet() {
  const open = useAppStore((state) => state.queueOpen);
  const setQueueOpen = useAppStore((state) => state.setQueueOpen);
  const queue = useAppStore((state) => state.queue);
  const currentIndex = useAppStore((state) => state.currentIndex);
  const moveInQueue = useAppStore((state) => state.moveInQueue);
  const removeFromQueue = useAppStore((state) => state.removeFromQueue);
  const playQueueIndex = useAppStore((state) => state.playQueueIndex);
  const clearQueue = useAppStore((state) => state.clearQueue);
  const shuffleQueue = useAppStore((state) => state.shuffleQueue);
  const reducedMotion = useAppStore((state) => state.settings.reducedMotion);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const currentUid = queue[currentIndex]?.uid;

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
      const top = list.offsetTop + target.offsetTop - container.clientHeight / 2 + target.offsetHeight / 2;
      container.scrollTo({ top: Math.max(0, top), behavior: reducedMotion ? "auto" : "smooth" });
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
      <div className="mb-3 flex items-center gap-2">
        <span className="mr-auto text-xs text-ink-tertiary">
          {queue.length} {queue.length === 1 ? "track" : "tracks"}
        </span>
        <GlassButton variant="secondary" size="sm" onClick={shuffleQueue} disabled={queue.length < 2}>
          <Icon icon={faShuffle} className="h-3.5 w-3.5" />
          Shuffle
        </GlassButton>
        <GlassButton variant="secondary" size="sm" onClick={clearQueue} disabled={queue.length === 0}>
          <Icon icon={faTrash} className="h-3.5 w-3.5" />
          Clear
        </GlassButton>
      </div>
      {queue.length === 0 ? (
        <EmptyState
          icon={faListUl}
          title="Your queue is empty"
          description="Play an album, playlist, or song to start building the queue."
        />
      ) : (
        <>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={queue.map((item) => item.uid)} strategy={verticalListSortingStrategy}>
              <div ref={listRef} className="relative space-y-1.5">
                {queue.map((item, index) => (
                  <SortableQueueRow
                    key={item.uid}
                    item={item}
                    index={index}
                    isCurrent={index === currentIndex}
                    onPlay={() => playQueueIndex(index)}
                    onRemove={() => removeFromQueue(item.uid)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          <p className="mt-4 pb-2 text-center text-[11px] leading-relaxed text-ink-tertiary">
            Drag the handle to reorder. Swipe a track left or tap the trash icon to remove it.
          </p>
        </>
      )}
    </Sheet>
  );
}

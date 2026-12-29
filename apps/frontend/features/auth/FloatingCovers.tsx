"use client";

import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  faCompactDisc,
  faDrum,
  faGuitar,
  faHeadphones,
  faKeyboard,
  faMicrophoneLines,
  faMusic,
  faRadio,
  faRecordVinyl,
  faSliders,
  faTowerBroadcast,
  faVolumeHigh,
  faWaveSquare,
} from "@fortawesome/free-solid-svg-icons";
import gsap from "gsap";
import { useEffect, useRef } from "react";
import { MediaArtwork } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { cn } from "@/lib/utils";

export interface BackdropCover {
  id: string;
  title: string;
  artist: string;
  artworkUrl: string;
}

interface CoverSlot {
  className: string;
  label: string;
  icon: IconDefinition;
}

const COVER_SLOTS: CoverSlot[] = [
  {
    label: "Jazz",
    icon: faRecordVinyl,
    className: "left-[-36px] top-[92px] w-28 -rotate-[8deg] lg:left-[5%] lg:top-[14%] lg:w-44",
  },
  {
    label: "Electronic",
    icon: faSliders,
    className: "right-[-34px] top-[76px] w-32 rotate-[7deg] lg:right-[4%] lg:top-[11%] lg:w-48",
  },
  {
    label: "Pop",
    icon: faCompactDisc,
    className: "left-[-40px] top-[37%] w-28 rotate-[5deg] lg:left-[16%] lg:top-[31%] lg:w-36",
  },
  {
    label: "Hip-Hop",
    icon: faRadio,
    className: "right-[-36px] top-[43%] w-28 -rotate-[5deg] lg:right-[16%] lg:top-[29%] lg:w-40",
  },
  {
    label: "Rock",
    icon: faGuitar,
    className: "bottom-[126px] left-[-30px] w-28 rotate-[4deg] lg:bottom-[16%] lg:left-[7%] lg:w-40",
  },
  {
    label: "Classical",
    icon: faMusic,
    className: "bottom-[84px] right-[-28px] w-28 -rotate-[6deg] lg:bottom-[13%] lg:right-[6%] lg:w-40",
  },
  {
    label: "Acoustic",
    icon: faMicrophoneLines,
    className: "hidden left-[2%] top-[45%] w-32 rotate-[5deg] sm:flex lg:left-[2%] lg:top-[44%] lg:w-44",
  },
  {
    label: "Lo-fi",
    icon: faHeadphones,
    className: "hidden right-[2%] top-[43%] w-32 -rotate-[4deg] sm:flex lg:right-[2%] lg:top-[46%] lg:w-44",
  },
  {
    label: "Mixtape",
    icon: faWaveSquare,
    className: "hidden left-[22%] top-[8%] w-36 rotate-[3deg] xl:flex",
  },
  {
    label: "Drums",
    icon: faDrum,
    className: "hidden bottom-[9%] left-[11%] w-36 rotate-[5deg] xl:flex",
  },
  {
    label: "Studio",
    icon: faKeyboard,
    className: "hidden bottom-[10%] right-[23%] w-40 rotate-[4deg] xl:flex",
  },
  {
    label: "Bass",
    icon: faVolumeHigh,
    className: "hidden bottom-[8%] left-[24%] w-36 -rotate-[4deg] xl:flex",
  },
  {
    label: "Broadcast",
    icon: faTowerBroadcast,
    className: "hidden right-[10%] top-[10%] w-36 -rotate-[6deg] xl:flex",
  },
];

function CoverCard({
  className,
  label,
  sublabel,
  artworkUrl,
  icon,
}: {
  className: string;
  label: string;
  sublabel?: string;
  artworkUrl?: string;
  icon: IconDefinition;
}) {
  return (
    <div
      data-cover
      className={cn(
        "glass-strong absolute flex flex-col rounded-[18px] p-2 opacity-80 blur-[1.5px]",
        className,
      )}
    >
      {artworkUrl ? (
        <MediaArtwork
          path={artworkUrl}
          alt=""
          icon={icon}
          iconClassName="h-6 w-6"
          className="w-full rounded-[12px] border-0 bg-ink/10 shadow-none"
        />
      ) : (
        <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-[12px] bg-ink/10 text-ink">
          <span
            aria-hidden="true"
            className="absolute h-12 w-12 rounded-full border border-ink/10"
          />
          <Icon icon={icon} className="relative h-6 w-6" />
        </div>
      )}
      <p className="mt-1.5 truncate px-0.5 text-[10px] font-semibold text-ink">{label}</p>
      {sublabel ? (
        <p className="truncate px-0.5 text-[9px] leading-tight text-ink-secondary">{sublabel}</p>
      ) : null}
    </div>
  );
}

export function FloatingCovers({
  paused,
  covers,
}: {
  paused: boolean;
  covers: BackdropCover[] | null;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tweensRef = useRef<Array<ReturnType<typeof gsap.to>>>([]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-cover]"));
    const context = gsap.context(() => {
      tweensRef.current = cards.map((card, index) => {
        const direction = index % 2 === 0 ? 1 : -1;
        return gsap.to(card, {
          y: direction * 10,
          rotation: `+=${direction * 2.5}`,
          duration: 6 + index * 0.55,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: index * 0.25,
        });
      });
    }, stage);
    return () => {
      context.revert();
      tweensRef.current = [];
    };
  }, []);

  useEffect(() => {
    for (const tween of tweensRef.current) {
      if (paused) {
        tween.pause();
      } else {
        tween.resume();
      }
    }
  }, [paused]);

  return (
    <div
      ref={stageRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {COVER_SLOTS.map((slot, index) => {
        const cover = covers?.[index] ?? null;
        return (
          <CoverCard
            key={slot.label}
            className={slot.className}
            label={cover ? cover.title : slot.label}
            sublabel={cover ? cover.artist : undefined}
            artworkUrl={cover?.artworkUrl}
            icon={slot.icon}
          />
        );
      })}
    </div>
  );
}

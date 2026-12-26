import React from "react";
import fighterIcon from "./assets/job-icons/2694.svg";
import tankIcon from "./assets/job-icons/1f6e1.svg";
import assassinIcon from "./assets/job-icons/1f5e1.svg";
import mageIcon from "./assets/job-icons/1f9d9.svg";
import rangerIcon from "./assets/job-icons/1f3f9.svg";
import healerIcon from "./assets/job-icons/1fa7a.svg";
import necromancerIcon from "./assets/job-icons/1f480.svg";

const JOB_ICON_SOURCES: Record<string, string> = {
  fighter: fighterIcon,
  tank: tankIcon,
  assassin: assassinIcon,
  mage: mageIcon,
  ranger: rangerIcon,
  healer: healerIcon,
  necromancer: necromancerIcon,
};

const JOB_MOTION_CLASSES: Record<string, string> = {
  fighter: "job-motion-fighter",
  tank: "job-motion-tank",
  assassin: "job-motion-assassin",
  mage: "job-motion-mage",
  ranger: "job-motion-ranger",
  healer: "job-motion-healer",
  necromancer: "job-motion-necromancer",
};

interface JobIconProps {
  jobId?: string | null;
  fallbackIcon?: string;
  className?: string;
  animated?: boolean;
}

export const JobIcon: React.FC<JobIconProps> = ({
  jobId,
  fallbackIcon,
  className = "h-4 w-4",
  animated = false,
}) => {
  const key = jobId?.toLowerCase();
  const src = key ? JOB_ICON_SOURCES[key] : undefined;
  const motionClass = animated && key ? JOB_MOTION_CLASSES[key] : undefined;

  if (!src) {
    if (!fallbackIcon) return null;
    if (!motionClass) {
      return (
        <span
          aria-hidden="true"
          className={`inline-flex shrink-0 items-center justify-center leading-none ${className}`}
        >
          {fallbackIcon}
        </span>
      );
    }
    return (
      <span
        aria-hidden="true"
        className={`job-icon-motion inline-flex shrink-0 items-center justify-center ${motionClass} ${className}`}
      >
        <span className="flex h-full w-full items-center justify-center leading-none">
          {fallbackIcon}
        </span>
      </span>
    );
  }

  if (!motionClass) {
    return (
      <img
        src={src}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`inline-block shrink-0 object-contain align-middle ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`job-icon-motion inline-flex shrink-0 items-center justify-center ${motionClass} ${className}`}
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="inline-block h-full w-full object-contain"
      />
    </span>
  );
};

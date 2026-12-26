import React from "react";
import type { EnrichedReport } from "@lapor-bot/shared";
import { JobIcon } from "../JobIcon";

export const JobCell: React.FC<{ challenger: EnrichedReport }> = ({
  challenger,
}) => (
  <td className="py-3 px-3 lg:px-2.5 align-middle">
    <span className="label-mono inline-flex items-center gap-1 whitespace-nowrap rounded-none border border-border bg-panel-raised px-1.5 py-0.5 text-[10px] text-ink-soft">
      <JobIcon
        jobId={challenger.job_class}
        fallbackIcon={challenger.job_icon}
        className="h-3.5 w-3.5"
      />{" "}
      {challenger.job_name}
    </span>
  </td>
);

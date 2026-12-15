import type { Tier } from "@fxbot/sdk/client";
import { Badge } from "@/components/ui/badge";

// Who made a plugin and what fxbot checked, in the same words wherever it shows (docs/phases/listings.md). A label says
// that much, and nothing about what a plugin does.
const words: Record<Tier, string> = { official: "Official", listed: "Listed", unlisted: "Unlisted" };

export function TierBadge({ tier, className = "" }: { tier?: Tier; className?: string }) {
  if (!tier) return null;
  return (
    <Badge variant={tier === "official" ? "default" : "outline"} className={`${tier === "unlisted" ? "border-dashed text-muted-foreground" : ""} ${className}`}>
      {words[tier]}
    </Badge>
  );
}

// fxbot's report form for a listing, with its name filled in.
export const reportUrl = (name: string) => `https://github.com/iammrduncan/fxbot/issues/new?template=report-a-listing.yml&listing=${encodeURIComponent(name)}`;

// At the top of a plugin's page: who made it, and whether fxbot reviewed its code. A listed one can be reported. The
// label sits in the sentence, so a narrow screen wraps the words beside it.
export function TierLine({ tier, maker, name }: { tier?: Tier; maker: string; name: string }) {
  if (!tier) return null;
  return (
    <p className="text-sm text-muted-foreground">
      <TierBadge tier={tier} className="mr-2 align-middle" />
      {tier === "official" && "Made by fxbot."}
      {tier === "listed" && (
        <>
          Made by {maker}. fxbot hasn't reviewed its code.{" "}
          <a href={reportUrl(name)} target="_blank" rel="noopener noreferrer" className="text-foreground underline underline-offset-4">
            Report
          </a>
        </>
      )}
      {tier === "unlisted" && "Not on fxbot's list. Read what it does before you add it."}
    </p>
  );
}

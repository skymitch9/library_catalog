/**
 * `DONOR_URL` as a LIST — the one parser every reader of that var goes through.
 *
 * Owner order 2026-12-08: *"books can fill details from each other in both
 * directions from any of the shared libraries"* — and, asked whether that
 * includes all three instances: *"All three"*. Until then `DONOR_URL` held one
 * origin; now it holds a comma-separated list, asked IN ORDER by the details
 * sweep (`details-sweep.ts` §4b).
 *
 * ⚠️ **One parser, because two readers must agree about what "a donor is
 * configured" means.** The sweep's `sweepMode` and the delegated GABI verb's
 * 503 gate (`routes/gabi-delegated.ts`) both ask it. If one of them read the
 * raw string and the other the parsed list, a value that parses to NOTHING
 * (`"http://x"`, `","`, this instance's own origin) would be "configured" to
 * one and absent to the other — a GABI that promises a sweep which then skips.
 *
 * The rules, each deliberate:
 *
 * - **Comma-separated, trimmed, blanks dropped.** A single URL is a list of one
 *   and parses to exactly the origin it named — backward compatible.
 * - **https only.** The ask carries `X-Donor-Token`, a shared secret; a donor
 *   over plain http would put it on the wire in the clear.
 * - **Origins, not URLs.** `new URL(x).origin` — a trailing slash or a stray
 *   path is dropped, because the ask builds `/api/donor/details` and the
 *   persisted `research_finding.source_url` builds `/work/N` from it.
 * - **Deduplicated**, first occurrence wins, so the order is the order written.
 * - **Never this instance's own `SITE_ORIGIN`.** An instance asking itself
 *   would "donate" values it does not have, at a subrequest each.
 *   ⚠️ A missing or unparseable `SITE_ORIGIN` excludes nothing rather than
 *   throwing — the sweep must never throw (see its header).
 *
 * Every dropped entry except a blank is RETURNED with its reason, so the sweep
 * can name it in `skipped` rather than silently asking fewer donors than the
 * file says.
 */

/** Why one `DONOR_URL` entry was not used. */
export interface RejectedDonor {
  entry: string;
  why: 'not a URL' | 'not https' | 'duplicate' | 'this instance itself';
}

export interface ParsedDonors {
  /** The donors to ask, in the order written. Empty means "no donor". */
  origins: string[];
  /** What was dropped and why — blanks excluded (an empty slot is not a mistake). */
  rejected: RejectedDonor[];
}

export function parseDonorUrls(
  raw: string | null | undefined,
  siteOrigin?: string | null,
): ParsedDonors {
  const out: ParsedDonors = { origins: [], rejected: [] };
  if (!raw) return out;

  let self: string | null = null;
  if (siteOrigin) {
    try {
      self = new URL(siteOrigin.trim()).origin;
    } catch {
      self = null;
    }
  }

  for (const part of raw.split(',')) {
    const entry = part.trim();
    if (!entry) continue;
    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      out.rejected.push({ entry, why: 'not a URL' });
      continue;
    }
    if (url.protocol !== 'https:') {
      out.rejected.push({ entry, why: 'not https' });
      continue;
    }
    const origin = url.origin;
    if (origin === self) {
      out.rejected.push({ entry, why: 'this instance itself' });
      continue;
    }
    if (out.origins.includes(origin)) {
      out.rejected.push({ entry, why: 'duplicate' });
      continue;
    }
    out.origins.push(origin);
  }
  return out;
}

/** Just the list — for readers that only need "who", not "what was dropped". */
export function donorOrigins(raw: string | null | undefined, siteOrigin?: string | null): string[] {
  return parseDonorUrls(raw, siteOrigin).origins;
}

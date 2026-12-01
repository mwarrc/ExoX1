import { z } from 'zod';

/** Maximum number of recently used scripts retained in global state. */
export const maxRecentScripts = 10;

/** Persisted record for a script file that was run recently. */
export const recentScriptSchema = z.object({
  /** Canonical URI string used to reopen the script. */
  uri: z.string().min(1),
  /** Display name of the script file. */
  name: z.string().min(1),
  /** Folder containing the script, shown as secondary text. */
  folder: z.string(),
  /** Millisecond timestamp used only for ordering and display. */
  lastUsed: z.number().int().nonnegative(),
});

/** A script file remembered from a previous run. */
export type RecentScript = z.infer<typeof recentScriptSchema>;

/** Parses persisted recent-script data, discarding malformed entries. */
export function parseRecentScripts(value: unknown): readonly RecentScript[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const scripts = value.flatMap((entry) => {
    const result = recentScriptSchema.safeParse(entry);
    return result.success ? [result.data] : [];
  });

  return scripts.slice(0, maxRecentScripts);
}

/** Moves a script to the front, deduplicating by URI and enforcing the limit. */
export function rememberRecentScript(
  items: readonly RecentScript[],
  script: RecentScript,
  limit = maxRecentScripts,
): readonly RecentScript[] {
  return [script, ...items.filter((item) => item.uri !== script.uri)].slice(0, limit);
}

/** Removes a script from the remembered list by URI. */
export function removeRecentScript(
  items: readonly RecentScript[],
  uri: string,
): readonly RecentScript[] {
  return items.filter((item) => item.uri !== uri);
}

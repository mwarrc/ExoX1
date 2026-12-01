import { z } from 'zod';
import { personaNameSchema } from '../script/schema';

/** Settings editable from the Exo1X control panel. */
export const panelSettingsSchema = z.object({
  persona: personaNameSchema,
  seed: z.number().int().min(0).max(4_294_967_295),
  speedMultiplier: z.number().min(0.1).max(5),
});

/** Validated settings payload. */
export type PanelSettings = z.infer<typeof panelSettingsSchema>;

/** Messages accepted from the control panel webview. */
export const panelMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('runScript') }),
  z.object({ type: z.literal('runSelection') }),
  z.object({ type: z.literal('runRecentScript'), uri: z.string().min(1).max(4096) }),
  z.object({ type: z.literal('clearRecentScripts') }),
  z.object({ type: z.literal('pause') }),
  z.object({ type: z.literal('resume') }),
  z.object({ type: z.literal('stop') }),
  z.object({ type: z.literal('saveSettings'), settings: panelSettingsSchema }),
]);

/** Validated control panel message. */
export type PanelMessage = z.infer<typeof panelMessageSchema>;

/**
 * Parses an untrusted webview message.
 *
 * Returns `undefined` instead of throwing so the panel can ignore unknown or
 * malformed messages without breaking the extension host.
 */
export function parsePanelMessage(input: unknown): PanelMessage | undefined {
  const result = panelMessageSchema.safeParse(input);
  return result.success ? result.data : undefined;
}

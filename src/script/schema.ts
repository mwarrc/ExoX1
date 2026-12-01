import { z } from 'zod';

/** Persona names accepted by scripts and settings. */
export const personaNameSchema = z.enum(['careful', 'fast-sloppy', 'live-coding-demo']);

const actionMetadataSchema = {
  id: z.string().optional(),
  persona: personaNameSchema.optional(),
  seed: z.number().int().optional(),
} as const;

const openFileActionSchema = z.object({
  ...actionMetadataSchema,
  op: z.literal('openFile'),
  path: z.string().min(1),
  create: z.boolean().default(true),
  split: z.boolean().default(false),
});

const focusEditorActionSchema = z.object({
  ...actionMetadataSchema,
  op: z.literal('focusEditor'),
  path: z.string().min(1),
});

const typeActionSchema = z.object({
  ...actionMetadataSchema,
  op: z.literal('type'),
  text: z.string(),
});

const thinkActionSchema = z.object({
  ...actionMetadataSchema,
  op: z.literal('think'),
  ms: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]),
});

/** Union of all supported v1 actions. */
export const actionSchema = z.discriminatedUnion('op', [
  openFileActionSchema,
  focusEditorActionSchema,
  typeActionSchema,
  thinkActionSchema,
]);

/** Validated Exo1X action script. */
export const ghostScriptSchema = z.object({
  version: z.literal(1),
  seed: z.number().int().optional(),
  persona: personaNameSchema.optional(),
  workspace: z.enum(['scratch', 'current']).default('scratch'),
  actions: z.array(actionSchema).min(1),
});

/** Inferred action type from the schema. */
export type Action = z.infer<typeof actionSchema>;

/** Inferred script type from the schema. */
export type GhostScript = z.infer<typeof ghostScriptSchema>;

/** Inferred persona name type from the schema. */
export type PersonaName = z.infer<typeof personaNameSchema>;

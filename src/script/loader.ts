import { ScriptValidationError } from './errors';
import { stripJsonComments } from './jsonc';
import { type GhostScript, ghostScriptSchema } from './schema';

/**
 * Parses and validates JSON or JSONC script text.
 *
 * @throws `ScriptValidationError` when the text is not valid JSON or not a valid v1 script.
 */
export function parseScript(source: string): GhostScript {
  let candidate: unknown;
  try {
    candidate = JSON.parse(stripJsonComments(source)) as unknown;
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new ScriptValidationError(`Invalid JSON: ${detail}`, 'E_SCRIPT_JSON');
  }

  const result = ghostScriptSchema.safeParse(candidate);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path.join('.') ?? '';
    const detail = issue?.message ?? 'unknown validation error';
    throw new ScriptValidationError(
      `Invalid script at ${path || '<root>'}: ${detail}`,
      'E_SCHEMA',
      path,
    );
  }

  return result.data;
}

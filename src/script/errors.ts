/** Stable codes for script input errors. */
export type ScriptErrorCode = 'E_SCRIPT_JSON' | 'E_SCHEMA' | 'E_UNKNOWN_OP';

/** Error raised when a script cannot be parsed or validated. */
export class ScriptValidationError extends Error {
  /** Creates a validation error with a stable code and optional JSON path. */
  public constructor(
    message: string,
    public readonly code: ScriptErrorCode,
    public readonly path = '',
  ) {
    super(message);
    this.name = 'ScriptValidationError';
  }
}

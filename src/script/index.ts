export { compileScript, type CompileOptions } from './compiler';
export { ScriptValidationError, type ScriptErrorCode } from './errors';
export { stripJsonComments } from './jsonc';
export { parseScript } from './loader';
export type { MicroStep } from './micro-step';
export {
  actionSchema,
  ghostScriptSchema,
  personaNameSchema,
  type Action,
  type GhostScript,
  type PersonaName,
} from './schema';

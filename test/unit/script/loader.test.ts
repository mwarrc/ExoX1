import { describe, expect, it } from 'vitest';
import { ScriptValidationError } from '../../../src/script/errors';
import { parseScript } from '../../../src/script/loader';

describe('parseScript', () => {
  it('accepts comments, trailing commas, and script defaults', () => {
    const source = `{
      // A script can be written in JSONC.
      "version": 1,
      "actions": [
        { "op": "type", "text": "hi", },
      ],
    }`;

    const script = parseScript(source);

    expect(script.workspace).toBe('scratch');
    expect(script.actions).toHaveLength(1);
  });

  it('preserves comment-like text inside strings', () => {
    const source = '{"version":1,"actions":[{"op":"type","text":"// not a comment"}]}';

    expect(parseScript(source).actions[0]).toMatchObject({ text: '// not a comment' });
  });

  it('rejects unknown actions with a validation error', () => {
    expect(() => parseScript('{"version":1,"actions":[{"op":"nope"}]}')).toThrowError(
      ScriptValidationError,
    );
  });

  it('rejects malformed JSON', () => {
    expect(() => parseScript('{"version":')).toThrowError(ScriptValidationError);
  });
});

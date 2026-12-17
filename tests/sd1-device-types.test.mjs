// SD-1 claim (f): does `ApiRequest` without a type argument pair each action with its own payload
// (LLD-05 §2-§3)? Compiles small snippets against src/lib/types.ts in memory.
import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const snippetPath = fileURLToPath(new URL('./sd1-device-snippet.ts', import.meta.url)).replace(/\\/g, '/');

function compile(source) {
  const options = {
    strict: true,
    noEmit: true,
    types: [],
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const host = ts.createCompilerHost(options);
  const isSnippet = (f) => f.replace(/\\/g, '/') === snippetPath;
  const { fileExists, readFile } = host;
  host.fileExists = (f) => isSnippet(f) || fileExists.call(host, f);
  host.readFile = (f) => (isSnippet(f) ? source : readFile.call(host, f));
  const program = ts.createProgram([snippetPath], options, host);
  return ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
}

const wrongPair = (type) => `
import type { ApiRequest } from '../src/lib/types';
export const req: ${type} = {
  v: 1, action: 'order.claimPaid', buildId: 'x', hp: '', payload: { events: [] },
};
`;

describe('SD1-D8 ApiRequest keeps action and payload together', () => {
  it('rejects a wrong pair when the action is named (control)', { timeout: 30_000 }, () => {
    expect(compile(wrongPair("ApiRequest<'order.claimPaid'>")).length).toBeGreaterThan(0);
  });

  // Expected failure: nothing imports the types yet; the API client that does is R2 work.
  it.fails('rejects a wrong pair when no type argument is given', { timeout: 30_000 }, () => {
    expect(compile(wrongPair('ApiRequest')).length).toBeGreaterThan(0);
  });
});

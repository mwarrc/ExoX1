import type { EditorPort, OpenFileRequest } from '../../../src/core/editor-port';

/** In-memory editor adapter used by scheduler tests. */
export class FakeEditor implements EditorPort {
  /** Paths passed to `openFile`, in order. */
  public readonly openedPaths: string[] = [];

  /** Characters passed to `typeChar`, in order. */
  public readonly typedChars: string[] = [];

  /** Optional hook invoked after each typed character. */
  public onType: (() => void) | undefined;

  /** Records an open request. */
  public async openFile(request: OpenFileRequest): Promise<void> {
    this.openedPaths.push(request.path);
  }

  /** Records a typed character and invokes the optional hook. */
  public async typeChar(char: string): Promise<void> {
    this.typedChars.push(char);
    this.onType?.();
  }
}

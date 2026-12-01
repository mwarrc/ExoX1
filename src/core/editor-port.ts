/** Request to open a document inside the run workspace. */
export interface OpenFileRequest {
  /** Workspace-relative path of the document. */
  readonly path: string;
  /** Whether to create an empty document when it does not exist. */
  readonly create: boolean;
}

/** Port implemented by editor adapters; keeps the core free of VS Code APIs. */
export interface EditorPort {
  /** Opens or creates a document and focuses it. */
  openFile(request: OpenFileRequest): Promise<void>;

  /** Types a single character into the active editor. */
  typeChar(char: string): Promise<void>;
}

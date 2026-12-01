/** Request to open a document inside the run workspace. */
export interface OpenFileRequest {
  /** Workspace-relative path of the document. */
  readonly path: string;
  /** Whether to create an empty document when it does not exist. */
  readonly create: boolean;
  /** Whether to open the document in a new editor group beside the active one. */
  readonly split: boolean;
}

/** Port implemented by editor adapters; keeps the core free of VS Code APIs. */
export interface EditorPort {
  /** Opens or creates a document and focuses it. */
  openFile(request: OpenFileRequest): Promise<void>;

  /** Focuses an already-open document, or opens it when no tab exists. */
  focusEditor(path: string): Promise<void>;

  /** Types a single character into the active editor. */
  typeChar(char: string): Promise<void>;
}

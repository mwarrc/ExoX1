/** Scope in which a script is allowed to edit files. */
export type WorkspaceScope = 'scratch' | 'current';

/** Port that prepares an isolated run directory or an explicitly approved workspace. */
export interface WorkspacePort {
  /** Returns an absolute root path for the requested scope. */
  createRoot(scope: WorkspaceScope): Promise<string>;
}

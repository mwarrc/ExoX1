/** Severity of a log entry. */
export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error';

/** Sink for structured diagnostic messages; implemented by UI adapters. */
export interface Logger {
  /** Writes a message with optional structured context. */
  log(level: LogLevel, message: string, context?: Readonly<Record<string, unknown>>): void;
}

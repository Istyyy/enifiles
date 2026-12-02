export type ClassValue = string | false | null | undefined;

export type ThemeMode = "dark" | "light";

export type WorkspaceTab = "convert" | "compress" | "pdf" | "data";

export type ProcessingLocation = "browser" | "cloud";

export type JobStatus =
  | "idle"
  | "queued"
  | "uploading"
  | "processing"
  | "completed"
  | "error";

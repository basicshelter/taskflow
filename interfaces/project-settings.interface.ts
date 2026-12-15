export type ProjectUpdate = {
  id: string;
  name: string;
  description: string | null;
  archivedAt: string | null;
};

export type ProjectAction =
  | { kind: "update"; name: string; description: string | null }
  | { kind: "archive" };

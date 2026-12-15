export type WorkspaceMember = {
  userId: string;
  name: string;
  email: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
};

export type MemberAction =
  | { kind: "invite"; email: string }
  | { kind: "update-role"; memberId: string; role: "ADMIN" | "MEMBER" }
  | { kind: "remove"; memberId: string }
  | { kind: "transfer-ownership"; newOwnerId: string }
  | { kind: "rename-workspace"; name: string }
  | { kind: "delete-workspace" };

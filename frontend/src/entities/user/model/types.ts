export type UserRole = "admin" | "manager" | "viewer";

export type Me = {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  is_active: boolean;
};

export function canWrite(role: UserRole): boolean {
  return role === "admin" || role === "manager";
}

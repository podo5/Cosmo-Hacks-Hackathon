import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, getUser, canAnnounce, isCouncilLevel, leaderOrgIds, rolesOf } from "./db";
import type { DB, Role, SchoolUser } from "./types";

export const COOKIE = "cc_uid";

export async function getCurrentUserId(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(COOKIE)?.value ?? null;
}

export async function getCurrentUser(): Promise<SchoolUser | null> {
  const uid = await getCurrentUserId();
  if (!uid) return null;
  return getUser(getDb(), uid) ?? null;
}

export async function requireUser(db: DB): Promise<SchoolUser> {
  const uid = await getCurrentUserId();
  const user = uid ? getUser(db, uid) : null;
  if (!user) redirect("/login");
  return user;
}

export type Me = {
  user: SchoolUser;
  roles: Role[];
  council: boolean;
  canAnnounce: boolean;
  leaderOf: string[];
};

export async function getMe(db: DB): Promise<Me | null> {
  const uid = await getCurrentUserId();
  const user = uid ? getUser(db, uid) : null;
  if (!user) return null;
  return {
    user,
    roles: rolesOf(db, user.id),
    council: isCouncilLevel(db, user.id),
    canAnnounce: canAnnounce(db, user.id),
    leaderOf: leaderOrgIds(db, user.id),
  };
}

export async function requireMe(db: DB): Promise<Me> {
  const me = await getMe(db);
  if (!me) redirect("/login");
  return me;
}

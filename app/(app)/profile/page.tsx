import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function MyProfileRedirect() {
  const db = getDb();
  const me = await requireMe(db);
  redirect(`/profile/${me.user.id}`);
}

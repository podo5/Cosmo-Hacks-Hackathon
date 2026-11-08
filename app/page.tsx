import { redirect } from "next/navigation";
import { getCurrentUserId } from "../lib/auth";
import { getDb, getUser } from "../lib/db";

export default async function Index() {
  const uid = await getCurrentUserId();
  if (uid && getUser(getDb(), uid)) redirect("/home");
  redirect("/login");
}

import { NextResponse, type NextRequest } from "next/server";
import { getDb, getUser } from "../../lib/db";

export function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const user = id ? getUser(getDb(), id) : undefined;

  if (!user) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    const res = NextResponse.redirect(url);
    res.cookies.delete("cc_uid");
    return res;
  }

  const url = req.nextUrl.clone();
  url.pathname = "/home";
  const res = NextResponse.redirect(url);
  res.cookies.set("cc_uid", user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

import { NextResponse } from "next/server";
import { createSessionToken, getSessionCookieOptions } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { password?: string };
    const password = body?.password ?? "";
    const expected = process.env.APP_PASSWORD;

    if (!expected) {
      return NextResponse.json(
        { error: "APP_PASSWORD environment variable is not configured on the server." },
        { status: 500 }
      );
    }

    if (password !== expected) {
      return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
    }

    const token = await createSessionToken(expected);
    const response = NextResponse.json({ ok: true });
    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}

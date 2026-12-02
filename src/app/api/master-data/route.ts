import { NextResponse } from "next/server";
import { isRequestAuthenticated } from "@/lib/auth";
import { formatSheetsError, getMasterData } from "@/lib/sheets";

export async function GET() {
  if (!(await isRequestAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await getMasterData();
    return NextResponse.json({ data });
  } catch (error) {
    const { message, status } = formatSheetsError(error);
    return NextResponse.json({ error: message }, { status });
  }
}

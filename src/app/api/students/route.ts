import { NextResponse } from "next/server";
import { isRequestAuthenticated } from "@/lib/auth";
import { addStudent, formatSheetsError, getStudents } from "@/lib/sheets";
import type { CreateStudentPayload } from "@/lib/types";

export async function GET() {
  if (!(await isRequestAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const students = await getStudents();
    return NextResponse.json({ students });
  } catch (error) {
    const { message, status } = formatSheetsError(error);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  if (!(await isRequestAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<CreateStudentPayload>;
    const enrNo = body.enrNo?.trim() ?? "";
    const studentName = body.studentName?.trim() ?? "";
    const parentContact = body.parentContact?.trim() ?? "";
    const assignedAssociate = body.assignedAssociate?.trim() ?? "";

    if (!enrNo || !studentName || !parentContact || !assignedAssociate) {
      return NextResponse.json(
        { error: "ENR No, Student Name, Parent Contact, and Assigned Associate are all required." },
        { status: 400 }
      );
    }

    const student = await addStudent({
      enrNo,
      studentName,
      parentContact,
      assignedAssociate,
    });

    return NextResponse.json({ student }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("already exists")) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    const { message, status } = formatSheetsError(error);
    return NextResponse.json({ error: message }, { status });
  }
}

import { NextResponse } from "next/server";
import { isRequestAuthenticated } from "@/lib/auth";
import {
  createFeedbackEntry,
  formatSheetsError,
  getFeedbackLogs,
  updateFeedbackEntry,
} from "@/lib/sheets";
import type { CreateFeedbackPayload, UpdateFeedbackPayload } from "@/lib/types";

export async function GET() {
  if (!(await isRequestAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const entries = await getFeedbackLogs();
    return NextResponse.json({ entries });
  } catch (error) {
    const { message, status } = formatSheetsError(error);
    return NextResponse.json({ error: message }, { status });
  }
}

function normalizeFeedbackPayload(body: Partial<CreateFeedbackPayload>): CreateFeedbackPayload {
  return {
    month: body.month?.trim() ?? "",
    enrNo: body.enrNo?.trim() ?? "",
    feedbackDate: body.feedbackDate?.trim() ?? "",
    detailedFeedback: body.detailedFeedback?.trim() ?? "",
    sentiment: body.sentiment?.trim() ?? "",
    negatives: body.negatives?.trim() ?? "",
    concernCategory: body.concernCategory?.trim() ?? "",
    priority: body.priority?.trim() ?? "",
    followUpDate: body.followUpDate?.trim() ?? "",
    feedbackStatus: body.feedbackStatus?.trim() ?? "Pending",
    escalatedTo: body.escalatedTo?.trim() ?? "",
    comments: body.comments?.trim() ?? "",
  };
}

export async function POST(request: Request) {
  if (!(await isRequestAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<CreateFeedbackPayload>;
    const payload = normalizeFeedbackPayload(body);

    if (!payload.enrNo || !payload.month || !payload.feedbackDate) {
      return NextResponse.json(
        { error: "ENR No, Month, and Feedback Date are required." },
        { status: 400 }
      );
    }

    const entry = await createFeedbackEntry(payload);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    const { message, status } = formatSheetsError(error);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(request: Request) {
  if (!(await isRequestAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<UpdateFeedbackPayload>;
    if (!body.rowNumber || !Number.isInteger(body.rowNumber) || body.rowNumber < 2) {
      return NextResponse.json(
        { error: "A valid rowNumber is required to update a log entry." },
        { status: 400 }
      );
    }

    const payload = normalizeFeedbackPayload(body);
    if (!payload.enrNo || !payload.month) {
      return NextResponse.json(
        { error: "ENR No and Month are required." },
        { status: 400 }
      );
    }

    const entry = await updateFeedbackEntry({
      ...payload,
      rowNumber: body.rowNumber,
    });

    return NextResponse.json({ entry });
  } catch (error) {
    const { message, status } = formatSheetsError(error);
    return NextResponse.json({ error: message }, { status });
  }
}

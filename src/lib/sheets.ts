import { google, sheets_v4 } from "googleapis";
import type {
  CreateFeedbackPayload,
  CreateStudentPayload,
  FeedbackEntry,
  MasterData,
  Student,
  UpdateFeedbackPayload,
} from "./types";

const ROSTER_TAB = "Student Roster";
const LOG_TAB = "Monthly Feedback Log";
const MASTER_TAB = "Master Data";
const DEFAULT_SHEET_FONT = "Calibri";

const tabIdCache = new Map<string, number>();

async function getTabSheetId(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tabTitle: string
): Promise<number | null> {
  const cacheKey = `${spreadsheetId}:${tabTitle}`;
  const cached = tabIdCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties(sheetId,title)",
  });

  for (const s of meta.data.sheets ?? []) {
    const title = s.properties?.title;
    const id = s.properties?.sheetId;
    if (title && typeof id === "number") {
      tabIdCache.set(`${spreadsheetId}:${title}`, id);
    }
  }

  return tabIdCache.get(cacheKey) ?? null;
}

async function applyRowFont(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tabTitle: string,
  rowNumber: number,
  endColumnIndex: number
): Promise<void> {
  const tabSheetId = await getTabSheetId(sheets, spreadsheetId, tabTitle);
  if (tabSheetId === null) return;

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          repeatCell: {
            range: {
              sheetId: tabSheetId,
              startRowIndex: rowNumber - 1,
              endRowIndex: rowNumber,
              startColumnIndex: 0,
              endColumnIndex,
            },
            cell: {
              userEnteredFormat: {
                textFormat: {
                  fontFamily: DEFAULT_SHEET_FONT,
                },
              },
            },
            fields: "userEnteredFormat.textFormat.fontFamily",
          },
        },
      ],
    },
  });
}

export class SheetsConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SheetsConfigError";
  }
}

function normalizePrivateKey(raw: string): string {
  let key = raw.trim();

  // Strip surrounding single or double quotes if present
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }

  // Handle single- or double-escaped newlines and CRLF
  key = key.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\r\n/g, "\n");

  // If someone pasted a PEM without newlines between header/body/footer, reconstruct clean 64-char PEM lines
  const match = key.match(
    /-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END ([A-Z ]+)-----/
  );
  if (match) {
    const label = match[1];
    const body = match[2].replace(/\s+/g, "");
    const lines = body.match(/.{1,64}/g) ?? [body];
    return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----\n`;
  }

  return key;
}

function getSheetConfig() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;
  const sheetId = process.env.SHEET_ID?.trim();

  const missing: string[] = [];
  if (!email) missing.push("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  if (!rawKey) missing.push("GOOGLE_PRIVATE_KEY");
  if (!sheetId) missing.push("SHEET_ID");

  if (missing.length > 0) {
    throw new SheetsConfigError(
      `Missing required environment variable(s): ${missing.join(", ")}. Check .env.local or Vercel environment settings.`
    );
  }

  const privateKey = normalizePrivateKey(rawKey!);
  return { email: email!, privateKey, sheetId: sheetId! };
}

function getSheetsClient(): { sheets: sheets_v4.Sheets; sheetId: string } {
  const { email, privateKey, sheetId } = getSheetConfig();
  const auth = new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  return {
    sheets: google.sheets({ version: "v4", auth }),
    sheetId,
  };
}

function cell(row: unknown[] | undefined, index: number): string {
  if (!row || index >= row.length || row[index] === undefined || row[index] === null) {
    return "";
  }
  return String(row[index]).trim();
}

function rowToFeedbackEntry(row: unknown[], rowNumber: number): FeedbackEntry {
  return {
    rowNumber,
    recordId: cell(row, 0), // A
    month: cell(row, 1), // B
    studentName: cell(row, 2), // C (formula in 827+)
    enrNo: cell(row, 3), // D
    parentContact: cell(row, 4), // E (formula in 827+)
    feedbackDate: cell(row, 5), // F
    detailedFeedback: cell(row, 6), // G
    sentiment: cell(row, 7), // H
    negatives: cell(row, 8), // I
    concernCategory: cell(row, 9), // J
    priority: cell(row, 10), // K
    assignedAssociate: cell(row, 11), // L (formula in 827+)
    followUpDate: cell(row, 12), // M
    feedbackStatus: cell(row, 13), // N
    escalatedTo: cell(row, 14), // O
    comments: cell(row, 15), // P
  };
}

export async function getStudents(): Promise<Student[]> {
  const { sheets, sheetId } = getSheetsClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `'${ROSTER_TAB}'!A2:D`,
  });

  const rows = res.data.values ?? [];
  const students: Student[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const enrNo = cell(row, 0);
    const studentName = cell(row, 1);
    const parentContact = cell(row, 2);
    const assignedAssociate = cell(row, 3);

    if (!enrNo && !studentName) continue;

    students.push({
      rowNumber: i + 2,
      enrNo,
      studentName,
      parentContact,
      assignedAssociate,
    });
  }

  return students;
}

export async function addStudent(payload: CreateStudentPayload): Promise<Student> {
  const { sheets, sheetId } = getSheetsClient();

  const existing = await getStudents();
  const normalizedEnr = payload.enrNo.trim().toLowerCase();
  if (existing.some((s) => s.enrNo.trim().toLowerCase() === normalizedEnr)) {
    throw new Error(`Student with ENR "${payload.enrNo.trim()}" already exists in the roster.`);
  }

  const values = [
    [
      payload.enrNo.trim(),
      payload.studentName.trim(),
      payload.parentContact.trim(),
      payload.assignedAssociate.trim(),
    ],
  ];

  // Always use RAW so leading zeros in ENR and "+91" in phone numbers are preserved
  const res = await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: `'${ROSTER_TAB}'!A:D`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values },
  });

  const updatedRange = res.data.updates?.updatedRange ?? "";
  const match = updatedRange.match(/![A-Z]+(\d+)/);
  const rowNumber = match ? Number(match[1]) : existing.length + 2;

  await applyRowFont(sheets, sheetId, ROSTER_TAB, rowNumber, 4);

  return {
    rowNumber,
    enrNo: payload.enrNo.trim(),
    studentName: payload.studentName.trim(),
    parentContact: payload.parentContact.trim(),
    assignedAssociate: payload.assignedAssociate.trim(),
  };
}

export async function getMasterData(): Promise<MasterData> {
  const { sheets, sheetId } = getSheetsClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `'${MASTER_TAB}'!A1:Z`,
  });

  const rows = res.data.values ?? [];
  const result: MasterData = {
    sentiments: [],
    feedbackStatuses: [],
    priorities: [],
    concernCategories: [],
    assignedAssociates: [],
  };

  if (rows.length === 0) return result;

  const headers = rows[0].map((h) => String(h ?? "").trim().toLowerCase());

  const collectColumn = (colIndex: number): string[] => {
    if (colIndex < 0) return [];
    const seen = new Set<string>();
    const items: string[] = [];
    for (let r = 1; r < rows.length; r++) {
      const val = cell(rows[r], colIndex);
      if (val && !seen.has(val)) {
        seen.add(val);
        items.push(val);
      }
    }
    return items;
  };

  const findHeader = (candidates: string[]): number => {
    for (const candidate of candidates) {
      const idx = headers.findIndex((h) => h === candidate);
      if (idx !== -1) return idx;
    }
    for (const candidate of candidates) {
      const idx = headers.findIndex((h) => h.includes(candidate));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  result.sentiments = collectColumn(findHeader(["sentiment"]));
  result.feedbackStatuses = collectColumn(findHeader(["feedback status", "status"]));
  result.priorities = collectColumn(findHeader(["priority"]));
  result.concernCategories = collectColumn(findHeader(["concern category", "category"]));
  result.assignedAssociates = collectColumn(findHeader(["assigned associate", "associate"]));

  return result;
}

export async function getFeedbackLogs(): Promise<FeedbackEntry[]> {
  const { sheets, sheetId } = getSheetsClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `'${LOG_TAB}'!A2:P`,
  });

  const rows = res.data.values ?? [];
  const entries: FeedbackEntry[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNumber = i + 2;
    const enrNo = cell(row, 3);
    const month = cell(row, 1);
    const detailedFeedback = cell(row, 6);
    const feedbackStatus = cell(row, 13);

    // Skip empty template/formula rows (e.g., blank rows at 827+ waiting for an ENR)
    if (!enrNo && !month && !detailedFeedback && !feedbackStatus) {
      continue;
    }

    entries.push(rowToFeedbackEntry(row, rowNumber));
  }

  return entries;
}

async function findFirstEmptyLogRow(
  sheets: sheets_v4.Sheets,
  sheetId: string
): Promise<number> {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `'${LOG_TAB}'!B2:N`,
  });

  const rows = res.data.values ?? [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    // Columns in B2:N -> 0: B (Month), 2: D (ENR), 5: G (Feedback), 12: N (Status)
    const month = cell(row, 0);
    const enr = cell(row, 2);
    const feedback = cell(row, 5);
    const status = cell(row, 12);
    if (!month && !enr && !feedback && !status) {
      return 2 + i;
    }
  }
  return 2 + rows.length;
}

function hasFormula(val: unknown): boolean {
  return typeof val === "string" && val.trim().startsWith("=");
}

async function getNextRecordId(
  sheets: sheets_v4.Sheets,
  sheetId: string
): Promise<string> {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `'${LOG_TAB}'!A2:A`,
  });
  const rows = res.data.values ?? [];
  let maxNum = 0;
  for (const row of rows) {
    const val = cell(row, 0);
    const match = val.match(/^FB-(\d+)$/i);
    if (match) {
      const num = Number(match[1]);
      if (num > maxNum) maxNum = num;
    }
  }
  return `FB-${String(maxNum + 1).padStart(3, "0")}`;
}

async function writeFeedbackRow(
  sheets: sheets_v4.Sheets,
  sheetId: string,
  rowNumber: number,
  payload: CreateFeedbackPayload
): Promise<FeedbackEntry> {
  // Inspect existing cells with FORMULA mode so we never overwrite real Sheet formulas,
  // while autofilling A, C, E, L if those cells have no formula.
  const existingFormulaRes = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `'${LOG_TAB}'!A${rowNumber}:P${rowNumber}`,
    valueRenderOption: "FORMULA",
  });
  const existingRow = existingFormulaRes.data.values?.[0] ?? [];

  const rawUpdates: sheets_v4.Schema$ValueRange[] = [
    {
      range: `'${LOG_TAB}'!B${rowNumber}`,
      values: [[payload.month.trim()]],
    },
    {
      range: `'${LOG_TAB}'!D${rowNumber}`,
      values: [[payload.enrNo.trim()]],
    },
    {
      range: `'${LOG_TAB}'!G${rowNumber}:K${rowNumber}`,
      values: [
        [
          payload.detailedFeedback.trim(),
          payload.sentiment.trim(),
          payload.negatives.trim(),
          payload.concernCategory.trim(),
          payload.priority.trim(),
        ],
      ],
    },
    {
      range: `'${LOG_TAB}'!N${rowNumber}:P${rowNumber}`,
      values: [
        [
          payload.feedbackStatus.trim(),
          payload.escalatedTo.trim(),
          payload.comments.trim(),
        ],
      ],
    },
  ];

  // Autofill C, E, L from Student Roster if they do not have formulas
  const needsC = !hasFormula(existingRow[2]);
  const needsE = !hasFormula(existingRow[4]);
  const needsL = !hasFormula(existingRow[11]);

  if (needsC || needsE || needsL) {
    const students = await getStudents();
    const student = students.find(
      (s) => s.enrNo.trim().toLowerCase() === payload.enrNo.trim().toLowerCase()
    );
    if (student) {
      if (needsC) {
        rawUpdates.push({
          range: `'${LOG_TAB}'!C${rowNumber}`,
          values: [[student.studentName]],
        });
      }
      if (needsE) {
        rawUpdates.push({
          range: `'${LOG_TAB}'!E${rowNumber}`,
          values: [[student.parentContact]],
        });
      }
      if (needsL) {
        rawUpdates.push({
          range: `'${LOG_TAB}'!L${rowNumber}`,
          values: [[student.assignedAssociate]],
        });
      }
    }
  }

  // Generate Record ID in A if it has no formula and is currently empty
  if (!hasFormula(existingRow[0]) && cell(existingRow, 0) === "") {
    const nextId = await getNextRecordId(sheets, sheetId);
    rawUpdates.push({
      range: `'${LOG_TAB}'!A${rowNumber}`,
      values: [[nextId]],
    });
  }

  // Write RAW for text/IDs so leading zeros and "+91" are preserved.
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: sheetId,
    requestBody: {
      valueInputOption: "RAW",
      data: rawUpdates,
    },
  });

  // Write USER_ENTERED only for date columns (F = Feedback Date, M = Follow-up Date).
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: sheetId,
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data: [
        {
          range: `'${LOG_TAB}'!F${rowNumber}`,
          values: [[payload.feedbackDate.trim()]],
        },
        {
          range: `'${LOG_TAB}'!M${rowNumber}`,
          values: [[payload.followUpDate.trim()]],
        },
      ],
    },
  });

  // Ensure written row uses Calibri without altering colors, borders, or date formats.
  await applyRowFont(sheets, sheetId, LOG_TAB, rowNumber, 16);

  // Read back the full row to capture Record ID (A) and autofilled roster fields (C, E, L).
  const readBack = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `'${LOG_TAB}'!A${rowNumber}:P${rowNumber}`,
  });

  const row = readBack.data.values?.[0] ?? [];
  return rowToFeedbackEntry(row, rowNumber);
}

export async function createFeedbackEntry(
  payload: CreateFeedbackPayload
): Promise<FeedbackEntry> {
  const { sheets, sheetId } = getSheetsClient();
  const targetRow = await findFirstEmptyLogRow(sheets, sheetId);
  return writeFeedbackRow(sheets, sheetId, targetRow, payload);
}

export async function updateFeedbackEntry(
  payload: UpdateFeedbackPayload
): Promise<FeedbackEntry> {
  if (!Number.isInteger(payload.rowNumber) || payload.rowNumber < 2) {
    throw new Error("Invalid rowNumber for feedback entry update.");
  }
  const { sheets, sheetId } = getSheetsClient();
  return writeFeedbackRow(sheets, sheetId, payload.rowNumber, payload);
}

export function formatSheetsError(error: unknown): { message: string; status: number } {
  if (error instanceof SheetsConfigError) {
    return { message: error.message, status: 500 };
  }

  if (error && typeof error === "object") {
    const err = error as { code?: number; status?: number; message?: string };
    const code = err.code ?? err.status;
    const msg = err.message ?? "Google Sheets request failed.";

    if (msg.includes("DECODER routines::unsupported")) {
      return {
        message:
          "Invalid GOOGLE_PRIVATE_KEY format. Copy the exact `private_key` value from your service account JSON (including BEGIN/END PRIVATE KEY) into .env.local.",
        status: 500,
      };
    }
    if (code === 403) {
      return {
        message:
          "Access denied by Google Sheets. Make sure the spreadsheet is shared with the service account email as Editor.",
        status: 403,
      };
    }
    if (code === 404) {
      return {
        message: "Spreadsheet or tab not found. Verify SHEET_ID and tab names.",
        status: 404,
      };
    }
    if (code === 429) {
      return {
        message: "Google Sheets rate limit reached. Please wait a moment and try again.",
        status: 429,
      };
    }
    return { message: msg, status: typeof code === "number" && code >= 400 ? code : 500 };
  }

  return { message: "Unexpected error communicating with Google Sheets.", status: 500 };
}

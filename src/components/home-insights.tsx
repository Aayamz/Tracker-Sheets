"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  PhoneCall,
  Search,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/status-badge";
import type { FeedbackEntry, Student } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ContactSummary {
  enrKey: string;
  enrNo: string;
  studentName: string;
  parentContact: string;
  assignedAssociate: string;
  count: number;
  lastDate: string;
  lastMonth: string;
  lastStatus: string;
  lastRowNumber: number;
}

const CONTACT_PAGE_SIZE = 6;

export function LastUpdatedCard({
  entries,
  onPickEnr,
  className,
}: {
  entries: FeedbackEntry[];
  onPickEnr: (enrNo: string) => void;
  className?: string;
}) {
  const lastUpdated = React.useMemo(() => {
    if (entries.length === 0) return null;
    return entries.reduce((latest, cur) =>
      cur.rowNumber > latest.rowNumber ? cur : latest
    );
  }, [entries]);

  return (
    <Card className={cn("border shadow-none flex flex-col", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            Last Updated
          </CardTitle>
          {lastUpdated && (
            <Badge variant="outline" className="font-mono text-[11px]">
              {lastUpdated.recordId || `Row ${lastUpdated.rowNumber}`}
            </Badge>
          )}
        </div>
        <CardDescription className="text-xs">
          Most recent entry in Monthly Feedback Log
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between gap-4">
        {!lastUpdated ? (
          <div className="rounded-lg border border-dashed px-4 py-8 text-center text-xs text-muted-foreground">
            No feedback entries logged yet.
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold tracking-tight truncate">
                    {lastUpdated.studentName || "—"}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono truncate">
                    {lastUpdated.enrNo}
                    {lastUpdated.parentContact
                      ? ` · ${lastUpdated.parentContact}`
                      : ""}
                  </p>
                </div>
                <StatusBadge value={lastUpdated.feedbackStatus} />
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/35 p-2.5 text-xs">
                <div>
                  <span className="text-muted-foreground block text-[11px]">
                    Month
                  </span>
                  <span className="font-medium truncate block">
                    {lastUpdated.month || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">
                    Feedback Date
                  </span>
                  <span className="font-mono">
                    {lastUpdated.feedbackDate || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">
                    Associate
                  </span>
                  <span className="font-medium truncate block">
                    {lastUpdated.assignedAssociate || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">
                    Sentiment
                  </span>
                  <div className="mt-0.5">
                    <StatusBadge value={lastUpdated.sentiment} />
                  </div>
                </div>
              </div>

              {lastUpdated.detailedFeedback && (
                <p className="text-xs text-muted-foreground line-clamp-4 leading-relaxed">
                  {lastUpdated.detailedFeedback}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
              <span className="font-mono">Row {lastUpdated.rowNumber}</span>
              {lastUpdated.enrNo && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onPickEnr(lastUpdated.enrNo)}
                  className="h-7 text-xs"
                >
                  Select {lastUpdated.enrNo}
                </Button>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function ParentContactCard({
  entries,
  students,
  onPickEnr,
  className,
}: {
  entries: FeedbackEntry[];
  students: Student[];
  onPickEnr: (enrNo: string) => void;
  className?: string;
}) {
  const [contactSearch, setContactSearch] = React.useState("");
  const [repeatOnly, setRepeatOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);

  const studentByEnr = React.useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) {
      map.set(s.enrNo.trim().toLowerCase(), s);
    }
    return map;
  }, [students]);

  const contactSummaries = React.useMemo(() => {
    const map = new Map<string, ContactSummary>();

    for (const entry of entries) {
      const rawEnr = entry.enrNo.trim();
      if (!rawEnr) continue;
      const key = rawEnr.toLowerCase();
      const roster = studentByEnr.get(key);

      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          enrKey: key,
          enrNo: rawEnr,
          studentName: entry.studentName || roster?.studentName || "—",
          parentContact: entry.parentContact || roster?.parentContact || "—",
          assignedAssociate:
            entry.assignedAssociate || roster?.assignedAssociate || "—",
          count: 1,
          lastDate: entry.feedbackDate,
          lastMonth: entry.month,
          lastStatus: entry.feedbackStatus,
          lastRowNumber: entry.rowNumber,
        });
      } else {
        existing.count += 1;
        if (entry.rowNumber >= existing.lastRowNumber) {
          existing.lastRowNumber = entry.rowNumber;
          existing.lastDate = entry.feedbackDate || existing.lastDate;
          existing.lastMonth = entry.month || existing.lastMonth;
          existing.lastStatus = entry.feedbackStatus || existing.lastStatus;
          if (entry.studentName) existing.studentName = entry.studentName;
          if (entry.parentContact) existing.parentContact = entry.parentContact;
          if (entry.assignedAssociate) {
            existing.assignedAssociate = entry.assignedAssociate;
          }
        }
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.count - a.count || b.lastRowNumber - a.lastRowNumber
    );
  }, [entries, studentByEnr]);

  const filteredContacts = React.useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    return contactSummaries.filter((c) => {
      if (repeatOnly && c.count < 2) return false;
      if (q) {
        const hay =
          `${c.enrNo} ${c.studentName} ${c.assignedAssociate} ${c.parentContact}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contactSummaries, contactSearch, repeatOnly]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredContacts.length / CONTACT_PAGE_SIZE)
  );
  const safePage = Math.min(page, totalPages);
  const paginatedContacts = React.useMemo(
    () =>
      filteredContacts.slice(
        (safePage - 1) * CONTACT_PAGE_SIZE,
        safePage * CONTACT_PAGE_SIZE
      ),
    [filteredContacts, safePage]
  );

  const repeatCount = React.useMemo(
    () => contactSummaries.filter((c) => c.count >= 2).length,
    [contactSummaries]
  );

  return (
    <Card className={cn("border shadow-none flex flex-col", className)}>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <PhoneCall className="h-4 w-4 text-muted-foreground" />
            Parent Contact Count
          </CardTitle>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant={repeatOnly ? "outline" : "secondary"}
              size="sm"
              onClick={() => {
                setRepeatOnly(false);
                setPage(1);
              }}
              className="h-6 px-2 text-[11px]"
            >
              All ({contactSummaries.length})
            </Button>
            <Button
              type="button"
              variant={repeatOnly ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                setRepeatOnly(true);
                setPage(1);
              }}
              className="h-6 px-2 text-[11px]"
            >
              2+ ({repeatCount})
            </Button>
          </div>
        </div>
        <CardDescription className="text-xs">
          Entries per TEC ID · click to select
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={contactSearch}
              onChange={(e) => {
                setContactSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search TEC ID or name..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          {paginatedContacts.length === 0 ? (
            <div className="rounded-lg border border-dashed px-4 py-8 text-center text-xs text-muted-foreground">
              No matching parent contact records found.
            </div>
          ) : (
            <div className="divide-y rounded-md border">
              {paginatedContacts.map((item) => (
                <button
                  key={item.enrKey}
                  type="button"
                  onClick={() => onPickEnr(item.enrNo)}
                  className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:bg-muted/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold shrink-0">
                        {item.enrNo}
                      </span>
                      <span className="text-xs font-medium truncate">
                        {item.studentName}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5 truncate">
                      <span className="inline-flex items-center gap-1 truncate">
                        <UserCheck className="h-3 w-3 shrink-0" />
                        {item.assignedAssociate}
                      </span>
                      <span>·</span>
                      <span className="font-mono shrink-0">
                        {item.lastDate || item.lastMonth || "—"}
                      </span>
                    </div>
                  </div>

                  <Badge
                    variant="secondary"
                    className="font-mono text-[11px] tabular-nums shrink-0"
                  >
                    {item.count}×
                  </Badge>
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredContacts.length > CONTACT_PAGE_SIZE && (
          <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
            <span className="tabular-nums">
              {safePage} / {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Previous contacts page"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
                className="h-7 w-7"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Next contacts page"
                disabled={safePage >= totalPages}
                onClick={() => setPage(safePage + 1)}
                className="h-7 w-7"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

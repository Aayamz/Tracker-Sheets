"use client";

import * as React from "react";
import {
  Check,
  ChevronsUpDown,
  Phone,
  PhoneCall,
  Search,
  Sparkles,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  LastUpdatedCard,
  ParentContactCard,
} from "@/components/home-insights";
import { SheetErrorBanner } from "@/components/sheet-error-banner";
import { getCurrentMonthLabel, getMonthOptions, getTodayIsoDate } from "@/lib/date-utils";
import type { FeedbackEntry, MasterData, Student } from "@/lib/types";
import { cn } from "@/lib/utils";

const EMPTY_MASTER: MasterData = {
  sentiments: [],
  feedbackStatuses: [],
  priorities: [],
  concernCategories: [],
  assignedAssociates: [],
};

export function NewEntryForm() {
  const [students, setStudents] = React.useState<Student[]>([]);
  const [feedbackEntries, setFeedbackEntries] = React.useState<FeedbackEntry[]>([]);
  const [masterData, setMasterData] = React.useState<MasterData>(EMPTY_MASTER);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [enrOpen, setEnrOpen] = React.useState(false);
  const [selectedStudent, setSelectedStudent] = React.useState<Student | null>(null);
  const enrTriggerRef = React.useRef<HTMLButtonElement>(null);

  const [month, setMonth] = React.useState("");
  const [feedbackDate, setFeedbackDate] = React.useState("");
  const [baseMonthOptions, setBaseMonthOptions] = React.useState<string[]>([]);
  const [detailedFeedback, setDetailedFeedback] = React.useState("");
  const [sentiment, setSentiment] = React.useState("");
  const [negatives, setNegatives] = React.useState("");
  const [concernCategory, setConcernCategory] = React.useState("");
  const [priority, setPriority] = React.useState("");
  const [followUpDate, setFollowUpDate] = React.useState("");
  const [feedbackStatus, setFeedbackStatus] = React.useState("Pending");
  const [escalatedTo, setEscalatedTo] = React.useState("");
  const [comments, setComments] = React.useState("");

  const [saving, setSaving] = React.useState(false);

  const monthOptions = React.useMemo(() => {
    const set = new Set(baseMonthOptions);
    if (month) set.add(month);
    return Array.from(set);
  }, [baseMonthOptions, month]);

  const fetchInitialData = React.useCallback(async () => {
    const [studentsRes, masterRes, feedbackRes] = await Promise.all([
      fetch("/api/students", { cache: "no-store" }),
      fetch("/api/master-data", { cache: "no-store" }),
      fetch("/api/feedback", { cache: "no-store" }),
    ]);

    const studentsJson = (await studentsRes.json()) as {
      students?: Student[];
      error?: string;
    };
    const masterJson = (await masterRes.json()) as {
      data?: MasterData;
      error?: string;
    };
    const feedbackJson = (await feedbackRes.json()) as {
      entries?: FeedbackEntry[];
      error?: string;
    };

    if (!studentsRes.ok) {
      throw new Error(studentsJson.error ?? "Failed to load student roster.");
    }
    if (!masterRes.ok) {
      throw new Error(masterJson.error ?? "Failed to load master data.");
    }
    if (!feedbackRes.ok) {
      throw new Error(feedbackJson.error ?? "Failed to load feedback log.");
    }

    const md = masterJson.data ?? EMPTY_MASTER;
    setStudents(studentsJson.students ?? []);
    setMasterData(md);
    setFeedbackEntries(feedbackJson.entries ?? []);

    if (md.feedbackStatuses.length > 0) {
      const pendingMatch = md.feedbackStatuses.find(
        (s) => s.toLowerCase() === "pending"
      );
      setFeedbackStatus(pendingMatch ?? md.feedbackStatuses[0]);
    }
  }, []);

  const loadInitialData = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      await fetchInitialData();
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load data from Google Sheets."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchInitialData]);

  React.useEffect(() => {
    let active = true;
    const currentMonth = getCurrentMonthLabel();
    const today = getTodayIsoDate();
    const options = getMonthOptions([currentMonth]);

    const run = async () => {
      if (active) {
        setMonth((prev) => prev || currentMonth);
        setFeedbackDate((prev) => prev || today);
        setBaseMonthOptions(options);
      }
      try {
        const [studentsRes, masterRes, feedbackRes] = await Promise.all([
          fetch("/api/students", { cache: "no-store" }),
          fetch("/api/master-data", { cache: "no-store" }),
          fetch("/api/feedback", { cache: "no-store" }),
        ]);
        const studentsJson = (await studentsRes.json()) as {
          students?: Student[];
          error?: string;
        };
        const masterJson = (await masterRes.json()) as {
          data?: MasterData;
          error?: string;
        };
        const feedbackJson = (await feedbackRes.json()) as {
          entries?: FeedbackEntry[];
          error?: string;
        };
        if (!studentsRes.ok) {
          throw new Error(studentsJson.error ?? "Failed to load student roster.");
        }
        if (!masterRes.ok) {
          throw new Error(masterJson.error ?? "Failed to load master data.");
        }
        if (!feedbackRes.ok) {
          throw new Error(feedbackJson.error ?? "Failed to load feedback log.");
        }
        if (!active) return;
        const md = masterJson.data ?? EMPTY_MASTER;
        setStudents(studentsJson.students ?? []);
        setMasterData(md);
        setFeedbackEntries(feedbackJson.entries ?? []);
        if (md.feedbackStatuses.length > 0) {
          const pendingMatch = md.feedbackStatuses.find(
            (s) => s.toLowerCase() === "pending"
          );
          setFeedbackStatus(pendingMatch ?? md.feedbackStatuses[0]);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load data from Google Sheets."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, []);

  function resetRemarks() {
    setSelectedStudent(null);
    setDetailedFeedback("");
    setSentiment("");
    setNegatives("");
    setConcernCategory("");
    setPriority("");
    setFollowUpDate("");
    setEscalatedTo("");
    setComments("");
    const pendingMatch = masterData.feedbackStatuses.find(
      (s) => s.toLowerCase() === "pending"
    );
    setFeedbackStatus(pendingMatch ?? masterData.feedbackStatuses[0] ?? "Pending");
  }

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!selectedStudent) {
      toast.error("Select a student by ENR first.");
      enrTriggerRef.current?.focus();
      return;
    }
    if (!month) {
      toast.error("Month is required.");
      return;
    }
    if (!feedbackDate) {
      toast.error("Feedback Date is required.");
      return;
    }

    setSaving(true);
    const snapshotStudent = selectedStudent;
    const snapshotMonth = month;

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          enrNo: selectedStudent.enrNo,
          feedbackDate,
          detailedFeedback,
          sentiment,
          negatives,
          concernCategory,
          priority,
          followUpDate,
          feedbackStatus,
          escalatedTo,
          comments,
        }),
      });

      const data = (await res.json()) as {
        entry?: FeedbackEntry;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error ?? "Failed to save feedback entry.");
      }

      if (data.entry) {
        const savedEntry = data.entry;
        setFeedbackEntries((prev) => {
          const exists = prev.some((e) => e.rowNumber === savedEntry.rowNumber);
          return exists
            ? prev.map((e) =>
                e.rowNumber === savedEntry.rowNumber ? savedEntry : e
              )
            : [...prev, savedEntry];
        });
      }

      const recordLabel = data.entry?.recordId
        ? `Record ${data.entry.recordId}`
        : `Row ${data.entry?.rowNumber ?? ""}`;

      toast.success(`Saved — ${recordLabel}`, {
        description: `${snapshotStudent.studentName} (${snapshotStudent.enrNo}) · ${snapshotMonth} (Row ${data.entry?.rowNumber ?? ""})`,
      });

      resetRemarks();
      setTimeout(() => enrTriggerRef.current?.focus(), 50);
    } catch (err) {
      toast.error("Could not save entry", {
        description:
          err instanceof Error ? err.message : "Google Sheets write failed.",
      });
    } finally {
      setSaving(false);
    }
  }

  function handleFormKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (!saving) {
        void handleSubmit();
      }
    }
  }

  const selectedContactStats = React.useMemo(() => {
    if (!selectedStudent) return null;
    const key = selectedStudent.enrNo.trim().toLowerCase();
    const matches = feedbackEntries.filter(
      (e) => e.enrNo.trim().toLowerCase() === key
    );
    const latest =
      matches.length > 0
        ? matches.reduce((a, b) => (b.rowNumber > a.rowNumber ? b : a))
        : null;
    return { count: matches.length, latest };
  }, [selectedStudent, feedbackEntries]);

  function handlePickEnrFromInsights(enrNo: string) {
    const match = students.find(
      (s) => s.enrNo.trim().toLowerCase() === enrNo.trim().toLowerCase()
    );
    if (match) {
      setSelectedStudent(match);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      toast.info(`ENR ${enrNo} was not found in Student Roster.`);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Card className="border shadow-none">
          <CardHeader>
            <Skeleton className="h-5 w-40" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">New Feedback Entry</h1>
          <p className="text-sm text-muted-foreground">
            Pick a student by ENR to autofill roster details, then log your remarks.
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>Quick save</span>
          <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px]">
            Ctrl
          </kbd>
          <span>+</span>
          <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px]">
            Enter
          </kbd>
        </div>
      </div>

      {loadError && (
        <SheetErrorBanner message={loadError} onRetry={loadInitialData} />
      )}

      <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)_320px] xl:items-start">
        <LastUpdatedCard
          entries={feedbackEntries}
          onPickEnr={handlePickEnrFromInsights}
          className="order-2 xl:order-1 xl:sticky xl:top-20"
        />

        <form
          onSubmit={handleSubmit}
          onKeyDown={handleFormKeyDown}
          className="order-1 xl:order-2 space-y-6"
        >
        {/* Step 1: Student Lookup */}
        <Card className="border shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">1. Student Lookup</CardTitle>
            <CardDescription className="text-xs">
              Search {students.length} student{students.length === 1 ? "" : "s"} by ENR or name
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <Popover open={enrOpen} onOpenChange={setEnrOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      ref={enrTriggerRef}
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={enrOpen}
                      className="w-full justify-between font-normal h-10"
                    />
                  }
                >
                    <span className="flex items-center gap-2 truncate">
                      <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                      {selectedStudent ? (
                        <span className="flex items-center gap-2 truncate">
                          <span className="font-mono text-xs font-medium">
                            {selectedStudent.enrNo}
                          </span>
                          <span className="text-muted-foreground">·</span>
                          <span className="truncate">{selectedStudent.studentName}</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          Search ENR number or student name...
                        </span>
                      )}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </PopoverTrigger>
                <PopoverContent
                  className="w-[var(--anchor-width)] p-0"
                  align="start"
                >
                  <Command>
                    <CommandInput placeholder="Type ENR or student name..." />
                    <CommandList>
                      <CommandEmpty>
                        No matching student found in Student Roster.
                      </CommandEmpty>
                      <CommandGroup>
                        {students.map((student) => {
                          const isSelected =
                            selectedStudent?.enrNo === student.enrNo;
                          return (
                            <CommandItem
                              key={`${student.rowNumber}-${student.enrNo}`}
                              value={`${student.enrNo} ${student.studentName} ${student.assignedAssociate}`}
                              onSelect={() => {
                                setSelectedStudent(student);
                                setEnrOpen(false);
                              }}
                              className="flex items-center justify-between gap-2 py-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Check
                                  className={cn(
                                    "h-4 w-4 shrink-0",
                                    isSelected ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                <span className="font-mono text-xs font-medium shrink-0">
                                  {student.enrNo}
                                </span>
                                <span className="truncate text-sm">
                                  {student.studentName}
                                </span>
                              </div>
                              <span className="text-xs text-muted-foreground shrink-0">
                                {student.assignedAssociate}
                              </span>
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              {selectedStudent && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Clear selected student"
                  onClick={() => setSelectedStudent(null)}
                  className="h-10 w-10 shrink-0"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>

            {selectedStudent ? (
              <div className="grid gap-3 rounded-lg border bg-muted/40 p-3.5 sm:grid-cols-2 lg:grid-cols-4 transition-all duration-150">
                <div className="flex items-start gap-2.5">
                  <User className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Student Name
                    </p>
                    <p className="text-sm font-medium truncate">
                      {selectedStudent.studentName}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Parent Contact
                    </p>
                    <p className="text-sm font-mono truncate">
                      {selectedStudent.parentContact || "—"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <UserCheck className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Assigned Associate
                    </p>
                    <p className="text-sm font-medium truncate">
                      {selectedStudent.assignedAssociate || "—"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <PhoneCall className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Parent Contacted
                    </p>
                    <p className="text-sm font-medium tabular-nums">
                      {selectedContactStats?.count === 0
                        ? "First contact"
                        : `${selectedContactStats?.count ?? 0} ${selectedContactStats?.count === 1 ? "time" : "times"}`}
                    </p>
                    {selectedContactStats?.latest && (
                      <p className="text-[11px] text-muted-foreground truncate">
                        Last:{" "}
                        <span className="font-mono">
                          {selectedContactStats.latest.feedbackDate ||
                            selectedContactStats.latest.month ||
                            "—"}
                        </span>{" "}
                        · {selectedContactStats.latest.feedbackStatus || "—"}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-dashed px-3.5 py-3 text-xs text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Student Name, Parent Contact, and Assigned Associate autofill from the Sheet roster when you pick an ENR.
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Step 2: Remarks & Tracking */}
        <Card className="border shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">2. Feedback &amp; Remarks</CardTitle>
            <CardDescription className="text-xs">
              Writes to the next open row in Monthly Feedback Log. Formula columns (Record ID, Name, Contact, Associate) stay untouched.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="month" className="text-xs font-medium">
                  Month
                </Label>
                <Select value={month} onValueChange={(v) => setMonth(v ?? "")}>
                  <SelectTrigger id="month" className="w-full">
                    <SelectValue placeholder="Select month" />
                  </SelectTrigger>
                  <SelectContent>
                    {monthOptions.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="feedbackDate" className="text-xs font-medium">
                  Feedback Date
                </Label>
                <Input
                  id="feedbackDate"
                  type="date"
                  value={feedbackDate}
                  onChange={(e) => setFeedbackDate(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sentiment" className="text-xs font-medium">
                  Sentiment
                </Label>
                <Select value={sentiment} onValueChange={(v) => setSentiment(v ?? "")}>
                  <SelectTrigger id="sentiment" className="w-full">
                    <SelectValue placeholder="Select sentiment" />
                  </SelectTrigger>
                  <SelectContent>
                    {masterData.sentiments.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="feedbackStatus" className="text-xs font-medium">
                  Feedback Status
                </Label>
                <Select value={feedbackStatus} onValueChange={(v) => setFeedbackStatus(v ?? "")}>
                  <SelectTrigger id="feedbackStatus" className="w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {masterData.feedbackStatuses.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="detailedFeedback" className="text-xs font-medium">
                Detailed Feedback
              </Label>
              <Textarea
                id="detailedFeedback"
                value={detailedFeedback}
                onChange={(e) => setDetailedFeedback(e.target.value)}
                placeholder="Summary of the conversation with the parent/student..."
                rows={3}
              />
            </div>

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="concernCategory" className="text-xs font-medium">
                  Concern Category
                </Label>
                <Select value={concernCategory} onValueChange={(v) => setConcernCategory(v ?? "")}>
                  <SelectTrigger id="concernCategory" className="w-full">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {masterData.concernCategories.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="priority" className="text-xs font-medium">
                  Priority
                </Label>
                <Select value={priority} onValueChange={(v) => setPriority(v ?? "")}>
                  <SelectTrigger id="priority" className="w-full">
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    {masterData.priorities.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="followUpDate" className="text-xs font-medium">
                  Follow-up Date
                </Label>
                <Input
                  id="followUpDate"
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="escalatedTo" className="text-xs font-medium">
                  Escalated to
                </Label>
                <Input
                  id="escalatedTo"
                  value={escalatedTo}
                  onChange={(e) => setEscalatedTo(e.target.value)}
                  placeholder="Person or team (optional)"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="negatives" className="text-xs font-medium">
                  Negatives / Concern Details
                </Label>
                <Textarea
                  id="negatives"
                  value={negatives}
                  onChange={(e) => setNegatives(e.target.value)}
                  placeholder="Specific blockers, complaints, or risks raised..."
                  rows={2}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="comments" className="text-xs font-medium">
                  Comments
                </Label>
                <Textarea
                  id="comments"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Internal notes or next-step context..."
                  rows={2}
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={resetRemarks}
                disabled={saving}
                className="text-muted-foreground"
              >
                Clear form
              </Button>
              <Button
                type="submit"
                disabled={saving || !selectedStudent}
                className="min-w-40"
              >
                {saving ? "Saving to Sheet..." : "Save entry"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

        <ParentContactCard
          entries={feedbackEntries}
          students={students}
          onPickEnr={handlePickEnrFromInsights}
          className="order-3 xl:sticky xl:top-20"
        />
      </div>
    </div>
  );
}

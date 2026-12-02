"use client";

import * as React from "react";
import Link from "next/link";
import { Clock3, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { SheetErrorBanner } from "@/components/sheet-error-banner";
import { StatusBadge } from "@/components/status-badge";
import { TablePagination } from "@/components/table-pagination";
import { getMonthOptions, normalizeDateForInput } from "@/lib/date-utils";
import type { FeedbackEntry, MasterData } from "@/lib/types";

const EMPTY_MASTER: MasterData = {
  sentiments: [],
  feedbackStatuses: [],
  priorities: [],
  concernCategories: [],
  assignedAssociates: [],
};

export function PendingView() {
  const [entries, setEntries] = React.useState<FeedbackEntry[]>([]);
  const [masterData, setMasterData] = React.useState<MasterData>(EMPTY_MASTER);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [monthFilter, setMonthFilter] = React.useState("all");
  const [associateFilter, setAssociateFilter] = React.useState("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(25);
  const [editing, setEditing] = React.useState<FeedbackEntry | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [baseMonthOptions, setBaseMonthOptions] = React.useState<string[]>([]);

  const fetchData = React.useCallback(async () => {
    const [feedbackRes, masterRes] = await Promise.all([
      fetch("/api/feedback", { cache: "no-store" }),
      fetch("/api/master-data", { cache: "no-store" }),
    ]);

    const feedbackJson = (await feedbackRes.json()) as {
      entries?: FeedbackEntry[];
      error?: string;
    };
    const masterJson = (await masterRes.json()) as {
      data?: MasterData;
      error?: string;
    };

    if (!feedbackRes.ok) {
      throw new Error(feedbackJson.error ?? "Failed to load feedback log.");
    }
    if (!masterRes.ok) {
      throw new Error(masterJson.error ?? "Failed to load master data.");
    }

    setEntries(feedbackJson.entries ?? []);
    setMasterData(masterJson.data ?? EMPTY_MASTER);
  }, []);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load pending entries."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  React.useEffect(() => {
    let active = true;
    const options = getMonthOptions();
    const run = async () => {
      if (active) setBaseMonthOptions(options);
      try {
        const [feedbackRes, masterRes] = await Promise.all([
          fetch("/api/feedback"),
          fetch("/api/master-data"),
        ]);
        const feedbackJson = (await feedbackRes.json()) as {
          entries?: FeedbackEntry[];
          error?: string;
        };
        const masterJson = (await masterRes.json()) as {
          data?: MasterData;
          error?: string;
        };
        if (!feedbackRes.ok) {
          throw new Error(feedbackJson.error ?? "Failed to load feedback log.");
        }
        if (!masterRes.ok) {
          throw new Error(masterJson.error ?? "Failed to load master data.");
        }
        if (!active) return;
        setEntries(feedbackJson.entries ?? []);
        setMasterData(masterJson.data ?? EMPTY_MASTER);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load pending entries."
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

  const pendingEntries = React.useMemo(
    () =>
      entries.filter(
        (e) => e.feedbackStatus.trim().toLowerCase() === "pending"
      ),
    [entries]
  );

  const monthOptions = React.useMemo(() => {
    const months = Array.from(
      new Set(pendingEntries.map((e) => e.month).filter(Boolean))
    );
    return months;
  }, [pendingEntries]);

  const editMonthOptions = React.useMemo(() => {
    const set = new Set(baseMonthOptions);
    for (const e of entries) {
      if (e.month.trim()) set.add(e.month.trim());
    }
    return Array.from(set);
  }, [baseMonthOptions, entries]);

  const associateOptions = React.useMemo(() => {
    const set = new Set<string>(masterData.assignedAssociates);
    for (const e of pendingEntries) {
      if (e.assignedAssociate) set.add(e.assignedAssociate);
    }
    return Array.from(set);
  }, [masterData.assignedAssociates, pendingEntries]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pendingEntries.filter((entry) => {
      if (monthFilter !== "all" && entry.month !== monthFilter) return false;
      if (
        associateFilter !== "all" &&
        entry.assignedAssociate !== associateFilter
      ) {
        return false;
      }
      if (q) {
        const hay =
          `${entry.enrNo} ${entry.studentName} ${entry.recordId} ${entry.concernCategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pendingEntries, monthFilter, associateFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = React.useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;

    const previousEntries = entries;
    const updatedSnapshot = { ...editing };

    // Optimistic update
    setEntries((prev) =>
      prev.map((item) =>
        item.rowNumber === updatedSnapshot.rowNumber ? updatedSnapshot : item
      )
    );
    setSaving(true);

    try {
      const res = await fetch("/api/feedback", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rowNumber: updatedSnapshot.rowNumber,
          month: updatedSnapshot.month,
          enrNo: updatedSnapshot.enrNo,
          feedbackDate: updatedSnapshot.feedbackDate,
          detailedFeedback: updatedSnapshot.detailedFeedback,
          sentiment: updatedSnapshot.sentiment,
          negatives: updatedSnapshot.negatives,
          concernCategory: updatedSnapshot.concernCategory,
          priority: updatedSnapshot.priority,
          followUpDate: updatedSnapshot.followUpDate,
          feedbackStatus: updatedSnapshot.feedbackStatus,
          escalatedTo: updatedSnapshot.escalatedTo,
          comments: updatedSnapshot.comments,
        }),
      });

      const data = (await res.json()) as {
        entry?: FeedbackEntry;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error ?? "Failed to update entry.");
      }

      if (data.entry) {
        setEntries((prev) =>
          prev.map((item) =>
            item.rowNumber === data.entry!.rowNumber ? data.entry! : item
          )
        );
      }

      toast.success(
        `Updated ${updatedSnapshot.recordId || `Row ${updatedSnapshot.rowNumber}`}`,
        {
          description: `${updatedSnapshot.studentName} · Status: ${updatedSnapshot.feedbackStatus} (Row ${updatedSnapshot.rowNumber})`,
        }
      );
      setEditing(null);
    } catch (err) {
      // Roll back optimistic update
      setEntries(previousEntries);
      toast.error("Failed to save changes", {
        description: err instanceof Error ? err.message : "Sheet update failed.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Pending Follow-ups
          </h1>
          <p className="text-sm text-muted-foreground">
            {loading
              ? "Loading pending rows from Monthly Feedback Log..."
              : `${filtered.length} of ${pendingEntries.length} pending entr${pendingEntries.length === 1 ? "y" : "ies"}`}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={loadData}
          disabled={loading}
          className="self-start sm:self-auto gap-1.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error && <SheetErrorBanner message={error} onRetry={loadData} />}

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by ENR, name, or ID..."
            className="pl-9"
          />
        </div>

        <Select
          value={monthFilter}
          onValueChange={(v) => {
            setMonthFilter(v ?? "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue>
              {monthFilter === "all" ? "All months" : monthFilter}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All months</SelectItem>
            {monthOptions.map((m) => (
              <SelectItem key={m} value={m}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={associateFilter}
          onValueChange={(v) => {
            setAssociateFilter(v ?? "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue>
              {associateFilter === "all" ? "All associates" : associateFilter}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All associates</SelectItem>
            {associateOptions.map((a) => (
              <SelectItem key={a} value={a}>
                {a}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card className="border shadow-none overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border bg-muted/50">
                <Clock3 className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">No pending entries found</p>
                <p className="text-xs text-muted-foreground max-w-sm">
                  {pendingEntries.length === 0
                    ? "Everything in the Monthly Feedback Log is resolved or collected."
                    : "Try clearing your month, associate, or search filters."}
                </p>
              </div>
              {pendingEntries.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMonthFilter("all");
                    setAssociateFilter("all");
                    setSearchQuery("");
                  }}
                >
                  Reset filters
                </Button>
              ) : (
                <Link
                  href="/"
                  className={buttonVariants({ size: "sm", variant: "outline" })}
                >
                  Log new feedback
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-24">ID</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead className="hidden md:table-cell">Month</TableHead>
                    <TableHead className="hidden sm:table-cell">Associate</TableHead>
                    <TableHead className="hidden lg:table-cell">Category</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead className="hidden sm:table-cell">Follow-up</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((entry) => (
                    <TableRow
                      key={entry.rowNumber}
                      tabIndex={0}
                      role="button"
                      onClick={() =>
                        setEditing({
                          ...entry,
                          feedbackDate:
                            normalizeDateForInput(entry.feedbackDate) ||
                            entry.feedbackDate,
                          followUpDate:
                            normalizeDateForInput(entry.followUpDate) ||
                            entry.followUpDate,
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setEditing({
                            ...entry,
                            feedbackDate:
                              normalizeDateForInput(entry.feedbackDate) ||
                              entry.feedbackDate,
                            followUpDate:
                              normalizeDateForInput(entry.followUpDate) ||
                              entry.followUpDate,
                          });
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:bg-muted/60"
                    >
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {entry.recordId || `#${entry.rowNumber}`}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-sm">
                          {entry.studentName || "—"}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {entry.enrNo}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">
                        {entry.month || "—"}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm">
                        {entry.assignedAssociate || "—"}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                        {entry.concernCategory || "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge value={entry.priority} />
                      </TableCell>
                      <TableCell className="hidden sm:table-cell font-mono text-xs text-muted-foreground">
                        {entry.followUpDate || "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge value={entry.feedbackStatus} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {!loading && filtered.length > 0 && (
            <TablePagination
              totalItems={filtered.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open && !saving) setEditing(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {editing && (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <span>{editing.studentName || editing.enrNo}</span>
                  <span className="font-mono text-xs font-normal text-muted-foreground">
                    {editing.recordId || `Row ${editing.rowNumber}`}
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs">
                  ENR: <span className="font-mono">{editing.enrNo}</span> ·{" "}
                  Associate: {editing.assignedAssociate || "—"} · Contact:{" "}
                  <span className="font-mono">{editing.parentContact || "—"}</span>
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Month</Label>
                  <Select
                    value={editing.month}
                    onValueChange={(v) => setEditing({ ...editing, month: v ?? "" })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {editMonthOptions.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Feedback Date</Label>
                  <Input
                    type="date"
                    value={editing.feedbackDate}
                    onChange={(e) =>
                      setEditing({ ...editing, feedbackDate: e.target.value })
                    }
                    className="font-mono text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Feedback Status</Label>
                  <Select
                    value={editing.feedbackStatus}
                    onValueChange={(v) =>
                      setEditing({ ...editing, feedbackStatus: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {masterData.feedbackStatuses.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Sentiment</Label>
                  <Select
                    value={editing.sentiment}
                    onValueChange={(v) =>
                      setEditing({ ...editing, sentiment: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select sentiment" />
                    </SelectTrigger>
                    <SelectContent>
                      {masterData.sentiments.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Concern Category</Label>
                  <Select
                    value={editing.concernCategory}
                    onValueChange={(v) =>
                      setEditing({ ...editing, concernCategory: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {masterData.concernCategories.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Priority</Label>
                  <Select
                    value={editing.priority}
                    onValueChange={(v) =>
                      setEditing({ ...editing, priority: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                    <SelectContent>
                      {masterData.priorities.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Follow-up Date</Label>
                  <Input
                    type="date"
                    value={editing.followUpDate}
                    onChange={(e) =>
                      setEditing({ ...editing, followUpDate: e.target.value })
                    }
                    className="font-mono text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Escalated to</Label>
                  <Input
                    value={editing.escalatedTo}
                    onChange={(e) =>
                      setEditing({ ...editing, escalatedTo: e.target.value })
                    }
                    placeholder="Person or team"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Detailed Feedback</Label>
                <Textarea
                  rows={3}
                  value={editing.detailedFeedback}
                  onChange={(e) =>
                    setEditing({ ...editing, detailedFeedback: e.target.value })
                  }
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Negatives / Concern Details</Label>
                  <Textarea
                    rows={2}
                    value={editing.negatives}
                    onChange={(e) =>
                      setEditing({ ...editing, negatives: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Comments</Label>
                  <Textarea
                    rows={2}
                    value={editing.comments}
                    onChange={(e) =>
                      setEditing({ ...editing, comments: e.target.value })
                    }
                  />
                </div>
              </div>

              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditing(null)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

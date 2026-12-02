"use client";

import * as React from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock3,
  FileText,
  RefreshCw,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { SheetErrorBanner } from "@/components/sheet-error-banner";
import { getCurrentMonthLabel, getMonthOptions } from "@/lib/date-utils";
import type { FeedbackEntry } from "@/lib/types";

export function OverviewView() {
  const [entries, setEntries] = React.useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = React.useState("all");
  const [baseMonthOptions, setBaseMonthOptions] = React.useState<string[]>([]);

  const fetchData = React.useCallback(async () => {
    const res = await fetch("/api/feedback");
    const json = (await res.json()) as {
      entries?: FeedbackEntry[];
      error?: string;
    };

    if (!res.ok) {
      throw new Error(json.error ?? "Failed to load feedback log.");
    }

    setEntries(json.entries ?? []);
  }, []);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load overview metrics."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  React.useEffect(() => {
    let active = true;
    const currentMonth = getCurrentMonthLabel();
    const options = getMonthOptions([currentMonth]);
    const run = async () => {
      if (active) {
        setSelectedMonth(currentMonth);
        setBaseMonthOptions(options);
      }
      try {
        const res = await fetch("/api/feedback");
        const json = (await res.json()) as {
          entries?: FeedbackEntry[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error ?? "Failed to load feedback log.");
        }
        if (!active) return;
        setEntries(json.entries ?? []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load overview metrics."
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

  const monthOptions = React.useMemo(() => {
    const set = new Set(baseMonthOptions);
    for (const e of entries) {
      if (e.month.trim()) set.add(e.month.trim());
    }
    return Array.from(set);
  }, [baseMonthOptions, entries]);

  const scopedEntries = React.useMemo(() => {
    if (selectedMonth === "all") return entries;
    return entries.filter(
      (e) => e.month.trim().toLowerCase() === selectedMonth.trim().toLowerCase()
    );
  }, [entries, selectedMonth]);

  const stats = React.useMemo(() => {
    let pending = 0;
    let collected = 0;
    let escalated = 0;

    for (const entry of scopedEntries) {
      const status = entry.feedbackStatus.trim().toLowerCase();
      if (status === "pending") pending++;
      else if (status === "collected") collected++;
      else if (status === "escalated") escalated++;
    }

    return {
      total: scopedEntries.length,
      pending,
      collected,
      escalated,
    };
  }, [scopedEntries]);

  const categoryData = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of scopedEntries) {
      const cat = entry.concernCategory.trim();
      if (!cat) continue;
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);
  }, [scopedEntries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground">
            Monthly summary and concern breakdown from Monthly Feedback Log.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={selectedMonth}
            onValueChange={(v) => setSelectedMonth(v ?? getCurrentMonthLabel())}
          >
            <SelectTrigger className="w-48">
              <SelectValue>
                {selectedMonth === "all" ? "All months" : selectedMonth}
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

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Refresh overview"
            onClick={loadData}
            disabled={loading}
            className="h-9 w-9 shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {error && <SheetErrorBanner message={error} onRetry={loadData} />}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="border shadow-none">
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <Card className="border shadow-none">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Total Entries
                </CardTitle>
                <FileText className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold tabular-nums">
                  {stats.total}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {selectedMonth === "all" ? "Across all months" : selectedMonth}
                </p>
              </CardContent>
            </Card>

            <Card className="border shadow-none">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Pending
                </CardTitle>
                <Clock3 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold tabular-nums">
                  {stats.pending}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Awaiting follow-up
                </p>
              </CardContent>
            </Card>

            <Card className="border shadow-none">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Collected
                </CardTitle>
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold tabular-nums">
                  {stats.collected}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Completed feedback
                </p>
              </CardContent>
            </Card>

            <Card className="border shadow-none">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Escalated
                </CardTitle>
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold tabular-nums">
                  {stats.escalated}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Requires escalation attention
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Concern Categories Bar Chart */}
      <Card className="border shadow-none">
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Concern Categories
          </CardTitle>
          <CardDescription className="text-xs">
            Distribution of logged concern categories for{" "}
            {selectedMonth === "all" ? "all months" : selectedMonth}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-72 w-full" />
          ) : categoryData.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border bg-muted/50">
                <BarChart3 className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">No concern categories logged</p>
              <p className="text-xs text-muted-foreground max-w-sm">
                Entries with a Concern Category for{" "}
                {selectedMonth === "all" ? "any month" : selectedMonth} will
                appear here.
              </p>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="category"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      borderRadius: "8px",
                      color: "var(--popover-foreground)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="count"
                    name="Entries"
                    fill="var(--foreground)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

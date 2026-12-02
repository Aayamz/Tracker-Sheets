"use client";

import * as React from "react";
import { Plus, RefreshCw, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { SheetErrorBanner } from "@/components/sheet-error-banner";
import { TablePagination } from "@/components/table-pagination";
import type { MasterData, Student } from "@/lib/types";

export function StudentsView() {
  const [students, setStudents] = React.useState<Student[]>([]);
  const [associates, setAssociates] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(25);

  const [addOpen, setAddOpen] = React.useState(false);
  const [enrNo, setEnrNo] = React.useState("");
  const [studentName, setStudentName] = React.useState("");
  const [parentContact, setParentContact] = React.useState("");
  const [assignedAssociate, setAssignedAssociate] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const fetchData = React.useCallback(async () => {
    const [studentsRes, masterRes] = await Promise.all([
      fetch("/api/students"),
      fetch("/api/master-data"),
    ]);

    const studentsJson = (await studentsRes.json()) as {
      students?: Student[];
      error?: string;
    };
    const masterJson = (await masterRes.json()) as {
      data?: MasterData;
      error?: string;
    };

    if (!studentsRes.ok) {
      throw new Error(studentsJson.error ?? "Failed to load student roster.");
    }
    if (!masterRes.ok) {
      throw new Error(masterJson.error ?? "Failed to load master data.");
    }

    setStudents(studentsJson.students ?? []);
    const assocList = masterJson.data?.assignedAssociates ?? [];
    setAssociates(assocList);
    if (assocList.length > 0) {
      setAssignedAssociate((prev) => prev || assocList[0]);
    }
  }, []);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await fetchData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load student roster."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  React.useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const [studentsRes, masterRes] = await Promise.all([
          fetch("/api/students"),
          fetch("/api/master-data"),
        ]);
        const studentsJson = (await studentsRes.json()) as {
          students?: Student[];
          error?: string;
        };
        const masterJson = (await masterRes.json()) as {
          data?: MasterData;
          error?: string;
        };
        if (!studentsRes.ok) {
          throw new Error(studentsJson.error ?? "Failed to load student roster.");
        }
        if (!masterRes.ok) {
          throw new Error(masterJson.error ?? "Failed to load master data.");
        }
        if (!active) return;
        setStudents(studentsJson.students ?? []);
        const assocList = masterJson.data?.assignedAssociates ?? [];
        setAssociates(assocList);
        if (assocList.length > 0) {
          setAssignedAssociate((prev) => prev || assocList[0]);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load student roster."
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

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) =>
      `${s.enrNo} ${s.studentName} ${s.parentContact} ${s.assignedAssociate}`
        .toLowerCase()
        .includes(q)
    );
  }, [students, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = React.useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEnr = enrNo.trim();
    const trimmedName = studentName.trim();
    const trimmedContact = parentContact.trim();
    const trimmedAssoc = assignedAssociate.trim();

    if (!trimmedEnr || !trimmedName || !trimmedContact || !trimmedAssoc) {
      toast.error("All four student fields are required.");
      return;
    }

    const optimisticStudent: Student = {
      rowNumber: students.length + 2,
      enrNo: trimmedEnr,
      studentName: trimmedName,
      parentContact: trimmedContact,
      assignedAssociate: trimmedAssoc,
    };

    const previousStudents = students;
    setStudents((prev) => [...prev, optimisticStudent]);
    setSaving(true);

    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrNo: trimmedEnr,
          studentName: trimmedName,
          parentContact: trimmedContact,
          assignedAssociate: trimmedAssoc,
        }),
      });

      const data = (await res.json()) as {
        student?: Student;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error ?? "Failed to add student.");
      }

      if (data.student) {
        setStudents((prev) =>
          prev.map((s) =>
            s.enrNo === optimisticStudent.enrNo &&
            s.rowNumber === optimisticStudent.rowNumber
              ? data.student!
              : s
          )
        );
      }

      toast.success(`Added ${trimmedName}`, {
        description: `ENR ${trimmedEnr} · ${trimmedAssoc}`,
      });

      setEnrNo("");
      setStudentName("");
      setParentContact("");
      setAddOpen(false);
    } catch (err) {
      setStudents(previousStudents);
      toast.error("Could not add student", {
        description:
          err instanceof Error ? err.message : "Google Sheets append failed.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Student Roster</h1>
          <p className="text-sm text-muted-foreground">
            {loading
              ? "Loading Student Roster..."
              : `${filtered.length} of ${students.length} student${students.length === 1 ? "" : "s"}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger render={<Button size="sm" className="gap-1.5" />}>
              <Plus className="h-4 w-4" />
              Add student
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <form onSubmit={handleAddStudent} className="space-y-4">
                <DialogHeader>
                  <DialogTitle className="text-base">Add New Student</DialogTitle>
                  <DialogDescription className="text-xs">
                    Appends a new row to the Student Roster tab using RAW formatting so leading zeros and +91 are preserved.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-enr" className="text-xs">
                      ENR No
                    </Label>
                    <Input
                      id="new-enr"
                      value={enrNo}
                      onChange={(e) => setEnrNo(e.target.value)}
                      placeholder="e.g. 004128"
                      className="font-mono"
                      autoFocus
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="new-name" className="text-xs">
                      Student Name
                    </Label>
                    <Input
                      id="new-name"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="Full name"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="new-contact" className="text-xs">
                      Parent Contact
                    </Label>
                    <Input
                      id="new-contact"
                      value={parentContact}
                      onChange={(e) => setParentContact(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="new-assoc" className="text-xs">
                      Assigned Associate
                    </Label>
                    {associates.length > 0 ? (
                      <Select
                        value={assignedAssociate}
                        onValueChange={(v) => setAssignedAssociate(v ?? "")}
                      >
                        <SelectTrigger id="new-assoc" className="w-full">
                          <SelectValue placeholder="Select associate" />
                        </SelectTrigger>
                        <SelectContent>
                          {associates.map((a) => (
                            <SelectItem key={a} value={a}>
                              {a}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id="new-assoc"
                        value={assignedAssociate}
                        onChange={(e) => setAssignedAssociate(e.target.value)}
                        placeholder="Associate name"
                      />
                    )}
                  </div>
                </div>

                <DialogFooter className="gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setAddOpen(false)}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Adding..." : "Add to roster"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {error && <SheetErrorBanner message={error} onRetry={loadData} />}

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Search by ENR, student name, phone, or associate..."
          className="pl-9"
        />
      </div>

      <Card className="border shadow-none overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border bg-muted/50">
                <Users className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">No students match</p>
                <p className="text-xs text-muted-foreground">
                  {students.length === 0
                    ? "Your Student Roster tab is empty. Add your first student above."
                    : "Try a different ENR, name, or associate query."}
                </p>
              </div>
              {searchQuery && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                >
                  Clear search
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-36">ENR No</TableHead>
                    <TableHead>Student Name</TableHead>
                    <TableHead>Parent Contact</TableHead>
                    <TableHead>Assigned Associate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((student) => (
                    <TableRow key={`${student.rowNumber}-${student.enrNo}`}>
                      <TableCell className="font-mono text-xs font-medium">
                        {student.enrNo}
                      </TableCell>
                      <TableCell className="font-medium text-sm">
                        {student.studentName}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {student.parentContact || "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {student.assignedAssociate || "—"}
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
    </div>
  );
}

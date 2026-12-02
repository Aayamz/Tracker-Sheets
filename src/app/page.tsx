import { AppShell } from "@/components/app-shell";
import { NewEntryForm } from "@/components/new-entry-form";

export default function HomePage() {
  return (
    <AppShell contentClassName="max-w-[1560px]">
      <NewEntryForm />
    </AppShell>
  );
}

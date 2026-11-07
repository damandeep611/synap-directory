import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { pillClass } from "@/components/ui/Pill";

export default function NotFound() {
  return (
    <div className="px-4 py-16 sm:px-6">
      <EmptyState
        title="Page not found"
        description="That category or post doesn't exist (or was moved to the recycle bin)."
        action={
          <Link href="/" className={pillClass(true)}>
            Back to Explore
          </Link>
        }
      />
    </div>
  );
}

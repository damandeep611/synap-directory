"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/Button";

export default function LogoutButton() {
  const router = useRouter();
  return (
    <Button
      size="sm"
      onClick={async () => {
        await signOut();
        router.replace("/admin");
        router.refresh();
      }}
    >
      <LogOut className="size-3.5" aria-hidden /> Sign out
    </Button>
  );
}

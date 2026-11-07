"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import toast from "react-hot-toast";
import { Button, IconButton } from "@/components/ui/Button";

export default function CopyButton({ text, withLabel = false }: { text: string; withLabel?: boolean }) {
  const [copied, setCopied] = useState(false);

  const copy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Select the text manually.");
    }
  };

  const icon = copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />;

  if (withLabel) {
    return (
      <Button onClick={copy} size="sm">
        {icon} {copied ? "Copied" : "Copy prompt"}
      </Button>
    );
  }
  return (
    <IconButton label="Copy prompt" onClick={copy} variant="secondary">
      {icon}
    </IconButton>
  );
}

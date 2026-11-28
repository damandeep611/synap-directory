import type { Metadata } from "next";
import { SuggestForm } from "@/components/suggest/SuggestForm";

export const metadata: Metadata = {
  title: "Suggest a link",
};

export default function SuggestPage() {
  return (
    <div className="px-6 md:px-8 pt-8 pb-16 max-w-[560px]">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[24px] font-semibold tracking-[-0.022em] text-[var(--text-1)]">
          Suggest a link
        </h1>
        <p className="text-[13.5px] text-[var(--text-3)]">
          Know a tool, library or resource that belongs here? Send it in.
        </p>
      </div>

      <SuggestForm />
    </div>
  );
}

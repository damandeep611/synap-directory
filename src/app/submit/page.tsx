import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import SubmitForm from "./SubmitForm";

export const metadata: Metadata = { title: "Submit a resource" };

export default function SubmitPage() {
  return (
    <div className="min-h-full pb-24">
      <PageHeader
        eyebrow="Community"
        title="Submit a resource"
        description="Suggest a tool, article or prompt. Every submission is reviewed before it appears in the directory."
      />
      <div className="px-4 sm:px-6">
        <SubmitForm />
      </div>
    </div>
  );
}

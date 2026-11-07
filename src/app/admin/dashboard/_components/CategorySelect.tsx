import { ChevronDown } from "lucide-react";
import { Select } from "@/components/ui/Field";
import type { SectionDTO } from "@/lib/types";

/** Category <select> grouped by sidebar section. Optionally offers "Unsorted" (no category). */
export default function CategorySelect({
  sections,
  value,
  onChange,
  id,
  allowUnsorted = false,
  placeholder = "Select category",
  className,
  disabled,
}: {
  sections: SectionDTO[];
  value: string;
  onChange: (value: string) => void;
  id?: string;
  allowUnsorted?: boolean;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={className} disabled={disabled}>
        {allowUnsorted ? <option value="">Unsorted</option> : <option value="" disabled>{placeholder}</option>}
        {sections.map((s) => (
          <optgroup key={s.id} label={s.title}>
            {s.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" aria-hidden />
    </div>
  );
}

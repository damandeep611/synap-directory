import { icons, Folder, type LucideProps } from "lucide-react";

function toPascalCase(name: string): string {
  return name
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

type DynamicIconProps = Omit<LucideProps, "name"> & {
  name?: string | null;
};

export function DynamicIcon({
  name,
  strokeWidth = 1.8,
  size = 17,
  ...props
}: DynamicIconProps) {
  const key = name ? toPascalCase(name) : "";
  const Icon = (key && key in icons
    ? icons[key as keyof typeof icons]
    : Folder) as React.ComponentType<LucideProps>;

  return <Icon size={size} strokeWidth={strokeWidth} {...props} />;
}

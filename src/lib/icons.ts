import {
  Bot,
  Boxes,
  Braces,
  Brain,
  BookOpen,
  Brush,
  Camera,
  Cloud,
  Code,
  Cpu,
  Database,
  FileText,
  Film,
  Gamepad2,
  Globe,
  GraduationCap,
  Hash,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Lock,
  Mail,
  Megaphone,
  Mic,
  Music,
  Palette,
  PenTool,
  Rocket,
  Search,
  Server,
  Shield,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Terminal,
  TrendingUp,
  Wallet,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * The only icons a category can use. Importing them by name (instead of
 * `import * as LucideIcons`) keeps the rest of lucide out of the bundle.
 */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Bot,
  Boxes,
  Braces,
  Brain,
  BookOpen,
  Brush,
  Camera,
  Cloud,
  Code,
  Cpu,
  Database,
  FileText,
  Film,
  Gamepad2,
  Globe,
  GraduationCap,
  Hash,
  Image: ImageIcon,
  Layers,
  LayoutGrid,
  Lock,
  Mail,
  Megaphone,
  Mic,
  Music,
  Palette,
  PenTool,
  Rocket,
  Search,
  Server,
  Shield,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Terminal,
  TrendingUp,
  Wallet,
  Wrench,
  Zap,
};

export const CATEGORY_ICON_NAMES = Object.keys(CATEGORY_ICONS);

const LOOKUP = new Map(
  CATEGORY_ICON_NAMES.map((name) => [name.toLowerCase(), CATEGORY_ICONS[name]]),
);

/** Case/dash-insensitive lookup ("layout-grid" -> LayoutGrid). Falls back to Hash. */
export function resolveCategoryIcon(name: string | null | undefined): LucideIcon {
  if (!name) return Hash;
  return LOOKUP.get(name.toLowerCase().replace(/[-_\s]/g, "")) ?? Hash;
}

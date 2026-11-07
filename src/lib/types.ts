// Shared shapes passed from server queries to UI components.

export type ResourceKind = "tool" | "article";

export interface TagDTO {
  id: string;
  name: string;
  slug: string;
}

export interface ResourceDTO {
  id: string;
  kind: ResourceKind;
  title: string;
  description: string;
  url: string;
  imageUrl: string | null;
  createdAt: Date;
  tags: TagDTO[];
}

export interface PromptDTO {
  id: string; // bookmark id (used in /md/[id])
  title: string;
  description: string;
  content: string;
  createdAt: Date;
}

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  sectionId: string | null;
  iconUrl: string | null;
  iconName: string | null;
  count: number;
}

export interface SectionDTO {
  id: string;
  title: string;
  slug: string;
  sortOrder: number;
  categories: CategoryDTO[];
}

export type ActionResult<T = null> =
  | { success: true; data: T }
  | { success: false; error: string };

const VAR_REGEX = /\{\{([a-z0-9_]+)\}\}/gi;

export type PromptSegment =
  | { type: "text"; text: string }
  | { type: "filled"; text: string; name: string }
  | { type: "empty"; text: string; name: string };

/**
 * Extracts unique `{{name}}` variable names in order of appearance.
 */
export function extractPromptVars(content: string): string[] {
  const seen = new Set<string>();
  const vars: string[] = [];
  const re = new RegExp(VAR_REGEX.source, "gi");
  let match: RegExpExecArray | null;
  while ((match = re.exec(content)) !== null) {
    const name = match[1];
    if (!seen.has(name)) {
      seen.add(name);
      vars.push(name);
    }
  }
  return vars;
}

/**
 * Splits prompt content into plain text, filled variables, and empty variables.
 */
export function segmentPromptContent(
  content: string,
  values: Record<string, string>
): PromptSegment[] {
  const segments: PromptSegment[] = [];
  const re = new RegExp(VAR_REGEX.source, "gi");
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: "text",
        text: content.slice(lastIndex, match.index),
      });
    }
    const name = match[1];
    const value = values[name]?.trim() ? values[name] : "";
    if (value) {
      segments.push({ type: "filled", text: value, name });
    } else {
      segments.push({ type: "empty", text: match[0], name });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    segments.push({ type: "text", text: content.slice(lastIndex) });
  }

  return segments;
}

/**
 * Substitutes filled variables into prompt content, leaving unfilled blanks intact.
 */
export function substitutePromptContent(
  content: string,
  values: Record<string, string>
): string {
  return content.replace(VAR_REGEX, (full, name: string) => {
    const val = values[name];
    return val && val.trim() ? val : full;
  });
}

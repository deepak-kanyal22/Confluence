/**
 * Replace any occurrence of configured secret values in text that may be
 * surfaced to users or logs (for example, an upstream provider echoing a key
 * in an error message).
 */
export function redactSecrets(
  text: string,
  secrets: Array<string | null | undefined>,
): string {
  let output = text;
  for (const secret of secrets) {
    const value = secret?.trim();
    if (!value || value.length < 8) continue;
    output = output.split(value).join("[redacted]");
  }
  return output;
}

/**
 * Reads a dotted path (e.g. `data.updateId`) from a JSON response body. Returns undefined when the body is not JSON
 * or any segment is missing.
 */
export const readJsonPath = (body: string, path: string): unknown => {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return undefined;
  }
  for (const segment of path.split('.')) {
    if (value === null || typeof value !== 'object') {
      return undefined;
    }
    value = (value as Record<string, unknown>)[segment];
  }
  return value;
};

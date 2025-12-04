export interface PaginationParams {
  cursor?: string;
  limit?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export function encodeCursor(timestamp: Date): string {
  return Buffer.from(timestamp.toISOString()).toString("base64");
}

export function decodeCursor(cursor: string): Date {
  try {
    const decoded = Buffer.from(cursor, "base64").toString("utf-8");
    return new Date(decoded);
  } catch {
    throw new Error("Invalid cursor");
  }
}

export function paginate<T extends { createdAt: Date }>(
  items: T[],
  limit: number
): PaginatedResponse<T> {
  const hasMore = items.length > limit;
  const data = hasMore ? items.slice(0, limit) : items;
  const lastItem = data[data.length - 1];

  return {
    data,
    nextCursor: lastItem ? encodeCursor(lastItem.createdAt) : null,
    hasMore,
  };
}

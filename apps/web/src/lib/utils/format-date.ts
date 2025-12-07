import { formatDistanceToNowStrict, format, isThisYear } from "date-fns";

export function formatRelativeTime(date: string | Date): string {
  const d = new Date(date);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return `${diffInSeconds}s`;
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes}m`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours}h`;
  }

  if (isThisYear(d)) {
    return format(d, "MMM d");
  }

  return format(d, "MMM d, yyyy");
}

export function formatFullDate(date: string | Date): string {
  return format(new Date(date), "h:mm a · MMM d, yyyy");
}

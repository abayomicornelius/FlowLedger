export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

export function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export const STATUS_BADGE_CLASS: Record<string, string> = {
  DRAFT: "badge-neutral",
  APPROVED: "badge-warn",
  SETTLING: "badge-warn",
  COMPLETED: "badge-good",
  SETTLED: "badge-good",
  FAILED: "badge-bad",
  PENDING: "badge-neutral",
  SENT: "badge-warn",
  PAID: "badge-good",
  VOID: "badge-neutral",
};

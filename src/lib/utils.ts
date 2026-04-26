import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format a number as USD currency with tabular figures in mind.
 */
export function formatCurrency(
  amount: number | string,
  currency: string = "USD"
): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Format a date as "February 10th" to match the dashboard mock.
 */
export function formatInvoiceDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const month = d.toLocaleString("en-US", { month: "long" });
  const day = d.getDate();
  const suffix = getOrdinalSuffix(day);
  const year = d.getFullYear();
  return `${month} ${day}${suffix}, ${year}`;
}

function getOrdinalSuffix(day: number): string {
  if (day > 3 && day < 21) return "th";
  switch (day % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

/**
 * Shorten an Ethereum address for display.
 */
export function shortenAddress(address: string, chars = 4): string {
  if (!address) return "";
  return `${address.slice(0, chars + 2)}…${address.slice(-chars)}`;
}

/**
 * Shorten a tx hash for display.
 */
export function shortenTxHash(hash: string): string {
  if (!hash) return "";
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

/**
 * Build the polygonscan URL for a tx hash.
 */
export function txExplorerUrl(hash: string): string {
  return `https://sepolia.etherscan.io/tx/${hash}`;
}

/**
 * Build the address explorer URL.
 */
export function addressExplorerUrl(address: string): string {
  return `https://sepolia.etherscan.io/address/${address}`;
}

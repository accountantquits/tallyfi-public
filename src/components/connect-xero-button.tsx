"use client";

import { Button } from "@/components/ui/button";
import { Link2 } from "lucide-react";

export function ConnectXeroButton({
  connected,
  tenantName,
  variant = "default",
}: {
  connected: boolean;
  tenantName?: string | null;
  variant?: "default" | "outline";
}) {
  if (connected && tenantName) {
    return (
      <div className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm">
        <span className="h-2 w-2 rounded-full bg-success" />
        <span className="text-muted-foreground">Xero:</span>
        <span className="font-medium">{tenantName}</span>
      </div>
    );
  }

  return (
    <Button
      variant={variant}
      onClick={() => {
        window.location.href = "/api/xero/connect";
      }}
    >
      <Link2 className="h-4 w-4" />
      Connect Xero
    </Button>
  );
}

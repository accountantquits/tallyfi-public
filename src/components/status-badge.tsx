import { Badge } from "@/components/ui/badge";
import type { InvoiceStatus } from "@prisma/client";

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  switch (status) {
    case "PAID":
      return <Badge variant="success">Paid</Badge>;
    case "AWAITING_PAYMENT":
      return <Badge variant="warning">Awaiting payment</Badge>;
    case "DRAFT":
      return <Badge variant="secondary">Draft</Badge>;
    case "VOIDED":
      return <Badge variant="outline">Voided</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

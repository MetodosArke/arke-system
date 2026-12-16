import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TOM = {
  neutro: "bg-muted text-muted-foreground",
  ok: "bg-success/10 text-success",
  atencao: "bg-warning/10 text-warning",
  erro: "bg-destructive/10 text-destructive",
} as const;

/** O status em pílula: fundo suave e o texto na cor dos tokens. */
export function Pilula({ tom = "neutro", children }: { tom?: keyof typeof TOM; children: ReactNode }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", TOM[tom])}>{children}</span>;
}

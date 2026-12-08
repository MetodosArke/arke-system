import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A "aba lateral" em tela inteira, com o botão Voltar (ajuste de uso de
 * 07/12/2026: as informações que abriam ao lado viram tela). Tem os mesmos
 * nomes de `ui/sheet`: a tela troca só o import. Por baixo é o mesmo diálogo
 * do Radix (foco preso, Esc fecha, leitor de tela), e o voltar do navegador ou
 * do celular também fecha, em vez de sair da página.
 */
const TelaCheiaContexto = React.createContext<{ fechar: () => void } | null>(null);

function Sheet({ open, onOpenChange, children }: { open: boolean; onOpenChange: (aberto: boolean) => void; children: React.ReactNode }) {
  const fecharRef = React.useRef(onOpenChange);
  fecharRef.current = onOpenChange;
  const empurrou = React.useRef(false);

  React.useEffect(() => {
    if (!open) return;
    // Uma entrada no histórico enquanto a tela está aberta: o voltar a consome e fecha.
    window.history.pushState({ telaCheia: true }, "");
    empurrou.current = true;
    const aoVoltar = () => {
      empurrou.current = false;
      fecharRef.current(false);
    };
    window.addEventListener("popstate", aoVoltar);
    return () => {
      window.removeEventListener("popstate", aoVoltar);
      // Fechou pelo botão: tira a entrada que pusemos. Se a tela saiu por um
      // link (outra rota), a entrada de cima já não é a nossa, e fica.
      if (empurrou.current && (window.history.state as { telaCheia?: boolean } | null)?.telaCheia) {
        empurrou.current = false;
        window.history.back();
      }
    };
  }, [open]);

  return (
    <TelaCheiaContexto.Provider value={{ fechar: () => onOpenChange(false) }}>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        {children}
      </DialogPrimitive.Root>
    </TelaCheiaContexto.Provider>
  );
}

type ConteudoProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { side?: string };

/** As larguras da aba lateral não valem em tela inteira. */
const semLarguraDeAba = (classe?: string) =>
  (classe ?? "")
    .split(/\s+/)
    .filter((c) => !/^(sm:|md:)?max-w-|^w-full$|^w-3\/4$/.test(c))
    .join(" ");

const SheetContent = React.forwardRef<React.ElementRef<typeof DialogPrimitive.Content>, ConteudoProps>(
  // `side` é da aba lateral; aqui não faz diferença.
  ({ className, children, side, ...props }, ref) => {
    const ctx = React.useContext(TelaCheiaContexto);
    return (
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content ref={ref} className="fixed inset-0 z-50 overflow-y-auto bg-background focus:outline-none" {...props}>
          <div className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
            <div className="mx-auto flex max-w-3xl items-center px-4 py-2">
              <button
                type="button"
                onClick={() => ctx?.fechar()}
                className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden /> Voltar
              </button>
            </div>
          </div>
          <div className={cn("mx-auto w-full max-w-3xl p-4 sm:p-6", semLarguraDeAba(className))}>{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    );
  },
);
SheetContent.displayName = "TelaCheiaContent";

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-2 text-left", className)} {...props} />
);

const SheetFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)} {...props} />
);

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => <DialogPrimitive.Title ref={ref} className={cn("text-xl font-semibold text-foreground", className)} {...props} />);
SheetTitle.displayName = "TelaCheiaTitle";

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => <DialogPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />);
SheetDescription.displayName = "TelaCheiaDescription";

export { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle };

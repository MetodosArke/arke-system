import { BotaoMeuCadastro } from "@/components/superadmin/CadastroEquipeArkefit";
import { useState } from "react";
import { ChevronLeft, CircleHelp, ClipboardList, Cpu, Dumbbell, Handshake, Headset, Kanban, LayoutDashboard, ListChecks, LifeBuoy, LogOut, Menu, MessageCircle, Radar, Rocket, Ruler, ScrollText, Settings, Shield, Sparkles, Trophy, UserCog, UsersRound, Webhook } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminSidebar } from "@/contexts/AdminSidebarContext";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { MarcaArkeFit } from "@/components/marca/MarcaArkeFit";
import { podeAbrirNaVisaoMaster, type AcessoDaPessoa } from "@/lib/acessosArkefit";

type MenuItem = { icon: typeof LayoutDashboard; label: string; path: string };

// Mesmo desenho do menu do painel da academia, com os itens da Visão Master
// agrupados pelo que se vai fazer: atender, vigiar a plataforma, ajustar o
// catálogo. Antes eram onze abas numa faixa no alto, que no celular rolava
// para o lado e escondia metade delas.
export const SECOES_SUPERADMIN: { label: string; items: MenuItem[] }[] = [
  {
    label: "Operação",
    items: [
      { icon: LayoutDashboard, label: "Visão Geral", path: "/superadmin" },
      { icon: MessageCircle, label: "Mentoria", path: "/superadmin/mentoria" },
      { icon: UsersRound, label: "Equipe ArkeFit", path: "/superadmin/equipe" },
      { icon: Kanban, label: "Pipeline comercial", path: "/superadmin/comercial" },
      { icon: ListChecks, label: "Ronda da ArkeFit", path: "/superadmin/ronda" },
      { icon: Handshake, label: "Academias parceiras", path: "/superadmin/parceiras" },
      { icon: ClipboardList, label: "Pesquisa de mercado", path: "/superadmin/pesquisa" },
      { icon: Headset, label: "Atendimento", path: "/superadmin/atendimento" },
      { icon: Rocket, label: "Implantação", path: "/superadmin/implantacao" },
      { icon: LifeBuoy, label: "Suporte", path: "/superadmin/suporte" },
      { icon: UserCog, label: "Profissionais", path: "/superadmin/profissionais" },
      { icon: Trophy, label: "Engajamento", path: "/superadmin/engajamento" },
    ],
  },
  {
    label: "Monitoramento",
    items: [
      { icon: Radar, label: "Vigia", path: "/superadmin/vigia" },
      { icon: Sparkles, label: "Uso das IAs", path: "/superadmin/ia" },
      { icon: Ruler, label: "Calibração da postura", path: "/superadmin/calibracao" },
      { icon: Cpu, label: "Equipamentos", path: "/superadmin/equipamentos" },
      { icon: Webhook, label: "Webhooks", path: "/superadmin/webhooks" },
      { icon: ScrollText, label: "Auditoria", path: "/superadmin/auditoria" },
    ],
  },
  {
    label: "Configurações",
    items: [
      { icon: Dumbbell, label: "Acervo Global", path: "/superadmin/acervo" },
      { icon: Settings, label: "Configurações", path: "/superadmin/configuracoes" },
    ],
  },
];

/** As seções do menu com os itens que o acesso abre (a seção vazia sai). */
function menuDaVisaoMaster(acesso: AcessoDaPessoa) {
  return SECOES_SUPERADMIN.map((s) => ({ ...s, items: s.items.filter((i) => podeAbrirNaVisaoMaster(i.path, acesso)) })).filter(
    (s) => s.items.length > 0,
  );
}

function SidebarNav({
  collapsed,
  onCollapse,
  onNavigate,
  visualNovo = false,
}: {
  collapsed: boolean;
  visualNovo?: boolean;
  onCollapse?: () => void;
  onNavigate?: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, acessoArkefit } = useAuth();
  // Cada um vê no menu só o que o nível dele abre (a mesma tabela do portão de
  // cada rota); a seção sem item nenhum some.
  const secoes = menuDaVisaoMaster(acessoArkefit);

  const handleNav = (path: string) => {
    navigate(path);
    onNavigate?.();
  };

  return (
    <>
      <div className={cn("flex items-center justify-between border-b border-border p-4", visualNovo && "vm-linha")}>
        {!collapsed && (
          <div className="space-y-1.5">
            <h1>
              <MarcaArkeFit className="h-6 w-auto" />
            </h1>
            <span className={cn("inline-flex items-center gap-1 rounded-full border border-primary/30 px-2 py-0.5 text-[11px] font-medium text-primary", visualNovo && "vm-selo")}>
              <Shield className="h-3 w-3" aria-hidden /> Visão Master
            </span>
          </div>
        )}
        {onCollapse && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onCollapse}
            className="h-8 w-8"
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            <ChevronLeft className={cn("h-4 w-4 transition-transform", collapsed && "rotate-180")} />
          </Button>
        )}
      </div>

      <nav className="flex-1 space-y-4 p-2 overflow-y-auto">
        {secoes.map((section) => (
          <div key={section.label} className="space-y-1">
            {!collapsed && (
              <p className={cn("px-3 pt-1 text-[10px] font-semibold uppercase tracking-wider", visualNovo ? "vm-rotulo" : "text-muted-foreground/70")}>
                {section.label}
              </p>
            )}
            {section.items.map((item) => {
              // A ficha do aluno mora dentro da Mentoria.
              const isActive =
                location.pathname === item.path ||
                (item.path === "/superadmin/mentoria" && location.pathname.startsWith("/superadmin/mentoria/"));
              return (
                <button
                  key={item.path}
                  onClick={() => handleNav(item.path)}
                  title={collapsed ? item.label : undefined}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                    visualNovo
                      ? "vm-item"
                      : isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span className="flex-1 text-left">{item.label}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className={cn("border-t border-border p-2 space-y-1", visualNovo && "vm-linha")}>
        {/* O próprio cadastro, para qualquer nível: quem não é sócio não abre a
            tela da Equipe, e este é o caminho até os próprios dados. */}
        {!collapsed && <BotaoMeuCadastro className="w-full justify-start" />}
        <button
          onClick={() => handleNav("/superadmin/ajuda")}
          title={collapsed ? "Ajuda" : undefined}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
            location.pathname.startsWith("/superadmin/ajuda")
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <CircleHelp className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Ajuda</span>}
        </button>
        <button
          onClick={signOut}
          title={collapsed ? "Sair" : undefined}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Sair</span>}
        </button>
      </div>
    </>
  );
}

export function SuperAdminSidebarDesktop({ visualNovo = false }: { visualNovo?: boolean }) {
  const { collapsed, toggle } = useAdminSidebar();

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 hidden md:flex h-full flex-col border-r border-border bg-card transition-all duration-300 no-print",
        collapsed ? "w-16" : "w-64",
        visualNovo && "vm-sidebar"
      )}
    >
      <SidebarNav collapsed={collapsed} onCollapse={toggle} visualNovo={visualNovo} />
    </aside>
  );
}

export function SuperAdminSidebarMobile() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden h-9 w-9 shrink-0" aria-label="Abrir menu">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="p-0 w-72 flex flex-col">
        <SidebarNav collapsed={false} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

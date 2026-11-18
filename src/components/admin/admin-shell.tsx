"use client";

import {
  BookOpen,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Tags,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { logoutAction, logoutAllAction } from "@/app/admin/actions";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "Panel", icon: LayoutDashboard, exact: true },
  { href: "/admin/items", label: "Ejemplares", icon: BookOpen, exact: false },
  { href: "/admin/categories", label: "Categorías", icon: Tags, exact: false },
] as const;

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1" aria-label="Navegación del panel">
      {NAV_ITEMS.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <item.icon className="size-4" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function UserFooter({ user }: { user: string }) {
  return (
    <div className="space-y-2 border-t pt-4">
      <p className="px-3 text-xs text-muted-foreground">
        Sesión: <span className="font-medium text-foreground">{user}</span>
      </p>
      <Link
        href="/"
        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Library className="size-4" aria-hidden /> Ver catálogo público
      </Link>
      <form action={logoutAction}>
        <Button
          type="submit"
          variant="ghost"
          className="w-full justify-start gap-2.5 px-3 text-muted-foreground"
        >
          <LogOut className="size-4" aria-hidden /> Cerrar sesión
        </Button>
      </form>
      <form
        action={logoutAllAction}
        onSubmit={(event) => {
          if (
            !window.confirm(
              "Se cerrará la sesión en todos los dispositivos donde esté abierto el panel, incluido este. ¿Continuar?",
            )
          ) {
            event.preventDefault();
          }
        }}
      >
        <button
          type="submit"
          className="px-3 text-left text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Cerrar sesión en todos los dispositivos
        </button>
      </form>
    </div>
  );
}

export function AdminShell({
  user,
  children,
}: {
  user: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-svh md:grid md:grid-cols-[230px_1fr]">
      {/* Fija a la pantalla: "Ver catálogo público" y "Cerrar sesión" siempre a
          la vista aunque la página sea larga. Si la ventana es muy baja, la
          barra se desplaza por sí sola. */}
      <aside className="hidden border-r bg-muted/30 p-4 md:sticky md:top-0 md:flex md:h-svh md:flex-col md:overflow-y-auto">
        <Link href="/admin" className="mb-6 flex items-center gap-2.5 px-2">
          <BrandLogo className="h-9" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Biblioteca CCAN</p>
            <p className="text-xs text-muted-foreground">Panel de gestión</p>
          </div>
        </Link>
        <NavLinks />
        <div className="mt-auto">
          <UserFooter user={user} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b bg-background px-4 md:hidden">
          <div className="flex items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Abrir menú">
                  <Menu className="size-4" aria-hidden />
                </Button>
              </SheetTrigger>
              {/* En celular acostado el menú puede no caber: se desplaza. */}
              <SheetContent side="left" className="w-72 overflow-y-auto p-4">
                <SheetHeader className="mb-4 p-0">
                  <SheetTitle className="flex items-center gap-2.5 text-left">
                    <BrandLogo className="h-8" /> Biblioteca CCAN
                  </SheetTitle>
                </SheetHeader>
                <NavLinks />
                <div className="mt-auto pt-6">
                  <UserFooter user={user} />
                </div>
              </SheetContent>
            </Sheet>
            <Link href="/admin" className="text-sm font-semibold">
              Panel de gestión
            </Link>
          </div>
          <form action={logoutAction}>
            <Button variant="ghost" size="icon" aria-label="Cerrar sesión">
              <LogOut className="size-4" aria-hidden />
            </Button>
          </form>
        </header>

        <main className="min-w-0 flex-1 p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

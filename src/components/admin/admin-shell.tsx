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
      <aside className="hidden border-r bg-muted/30 p-4 md:flex md:flex-col">
        <Link href="/admin" className="mb-6 flex items-center gap-2.5 px-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Library className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Biblioteca CCVA</p>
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
              <SheetContent side="left" className="w-72 p-4">
                <SheetHeader className="mb-4 p-0">
                  <SheetTitle className="text-left">Biblioteca CCVA</SheetTitle>
                </SheetHeader>
                <NavLinks />
                <div className="mt-6">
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

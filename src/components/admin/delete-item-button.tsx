"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { deleteItemAction } from "@/app/admin/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Botón de eliminar con confirmación. Con `redirectTo` navega ahí después
 * de borrar (página de edición); sin él, refresca la vista actual (listado).
 */
export function DeleteItemButton({
  id,
  title,
  redirectTo,
  withLabel = false,
  disabled = false,
}: {
  id: number;
  title: string;
  redirectTo?: string;
  withLabel?: boolean;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const res = await deleteItemAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Ejemplar eliminado");
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    });
  }

  const icon = pending ? (
    <LoaderCircle className="size-4 animate-spin" aria-hidden />
  ) : (
    <Trash2 className="size-4 text-destructive" aria-hidden />
  );

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        {withLabel ? (
          <Button variant="outline" disabled={pending || disabled}>
            {icon} Eliminar
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Eliminar ${title}`}
            disabled={pending || disabled}
          >
            {icon}
          </Button>
        )}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar este ejemplar?</AlertDialogTitle>
          <AlertDialogDescription>
            Se eliminará <strong>{title}</strong> del catálogo junto con su
            portada. Esta acción no se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={remove}>Eliminar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

"use client";

import {
  Camera,
  ImagePlus,
  LoaderCircle,
  ScanBarcode,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import {
  coverFromUrlAction,
  saveItemAction,
  uploadCoverAction,
} from "@/app/admin/actions";
import { BarcodeScanner } from "@/components/admin/barcode-scanner";
import { CoverImage } from "@/components/catalog/cover-image";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cleanIsbn } from "@/lib/isbn";
import type { Category } from "@/lib/schema";

export type ItemFormInitial = {
  id?: number;
  title: string;
  authors: string;
  type: "libro" | "fanzine";
  categoryId: string;
  year: string;
  isbn: string;
  description: string;
  coverPath: string;
  available: boolean;
  locationCode: string;
};

const EMPTY: ItemFormInitial = {
  title: "",
  authors: "",
  type: "libro",
  categoryId: "",
  year: "",
  isbn: "",
  description: "",
  coverPath: "",
  available: true,
  locationCode: "",
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-destructive">{message}</p>;
}

export function ItemForm({
  categories,
  initial,
}: {
  categories: Category[];
  initial?: ItemFormInitial;
}) {
  const router = useRouter();
  const [values, setValues] = useState<ItemFormInitial>(initial ?? EMPTY);
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});
  const [saving, setSaving] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function setField<K extends keyof ItemFormInitial>(
    key: K,
    value: ItemFormInitial[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function err(field: string): string | undefined {
    return fieldErrors[field]?.[0];
  }

  async function runLookup(rawIsbn: string) {
    const isbn = cleanIsbn(rawIsbn);
    if (!isbn) {
      toast.error("Ingresa un ISBN para buscar");
      return;
    }

    setLookingUp(true);
    try {
      const res = await fetch(`/api/isbn/${encodeURIComponent(isbn)}`);
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        toast.error(
          data?.error ?? "No encontramos datos para ese ISBN. Completa a mano.",
        );
        return;
      }

      setValues((prev) => ({
        ...prev,
        isbn: data.isbn ?? prev.isbn,
        title: data.title || prev.title,
        authors:
          Array.isArray(data.authors) && data.authors.length > 0
            ? data.authors.join("; ")
            : prev.authors,
        year: data.year ? String(data.year) : prev.year,
        description: data.description || prev.description,
      }));

      const fromWeb = data.source === "buscalibre";
      const webWarning =
        "Datos de internet (Buscalibre). Revísalos: pueden estar mal o ser de otra edición.";

      if (data.coverUrl) {
        const cover = await coverFromUrlAction(data.coverUrl);
        if (cover.ok) {
          setValues((prev) => ({ ...prev, coverPath: cover.data!.path }));
          if (fromWeb) toast.warning(webWarning);
          else toast.success("Datos y portada cargados desde el ISBN");
        } else if (fromWeb) {
          toast.warning(`${webWarning} No se pudo bajar la portada.`);
        } else {
          toast.success("Datos cargados (no se pudo bajar la portada)");
        }
      } else if (fromWeb) {
        toast.warning(webWarning);
      } else {
        toast.success("Datos cargados desde el ISBN");
      }
    } catch {
      toast.error("No pudimos consultar el ISBN. Revisa tu conexión.");
    } finally {
      setLookingUp(false);
    }
  }

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await uploadCoverAction(formData);
      if (res.ok) {
        setField("coverPath", res.data!.path);
        toast.success("Portada actualizada");
      } else {
        toast.error(res.error);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFieldErrors({});
    try {
      const res = await saveItemAction({ id: initial?.id, values });
      if (res.ok) {
        toast.success(initial?.id ? "Ejemplar actualizado" : "Ejemplar agregado");
        router.push("/admin/items");
        router.refresh();
      } else {
        setFieldErrors(res.fieldErrors ?? {});
        toast.error(res.error);
      }
    } catch {
      toast.error("No se pudo guardar. Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ScanBarcode className="size-4" aria-hidden /> Buscar por ISBN
            </CardTitle>
            <CardDescription>
              Escanea el código de barras o escribe el ISBN para autocompletar
              título, autor, año, descripción y portada.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={values.isbn}
                onChange={(event) => setField("isbn", event.target.value)}
                placeholder="978-956-… (también puedes usar un lector USB)"
                inputMode="numeric"
                autoComplete="off"
                className="sm:flex-1"
                aria-label="ISBN"
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => runLookup(values.isbn)}
                  disabled={lookingUp}
                >
                  {lookingUp ? (
                    <LoaderCircle className="animate-spin" aria-hidden />
                  ) : (
                    <Search aria-hidden />
                  )}
                  Buscar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setScannerOpen(true)}
                >
                  <Camera aria-hidden /> Escanear
                </Button>
              </div>
            </div>
            <FieldError message={err("isbn")} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Datos del ejemplar</CardTitle>
            <CardDescription>
              Según el protocolo de catalogación acordado con el centro cultural.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="title">
                Título <span className="text-destructive">*</span>
              </Label>
              <Input
                id="title"
                value={values.title}
                onChange={(event) => setField("title", event.target.value)}
                placeholder="Tal como aparece en la portada"
              />
              <FieldError message={err("title")} />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="authors">
                Autor(es) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="authors"
                value={values.authors}
                onChange={(event) => setField("authors", event.target.value)}
                placeholder="Apellido, Nombre (separa varios con ;)"
              />
              <FieldError message={err("authors")} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="type">
                Tipo <span className="text-destructive">*</span>
              </Label>
              <Select
                value={values.type}
                onValueChange={(value) =>
                  setField("type", value as ItemFormInitial["type"])
                }
              >
                <SelectTrigger id="type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="libro">Libro</SelectItem>
                  <SelectItem value="fanzine">Fanzine</SelectItem>
                </SelectContent>
              </Select>
              <FieldError message={err("type")} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">
                Categoría <span className="text-destructive">*</span>
              </Label>
              <Select
                value={values.categoryId}
                onValueChange={(value) => setField("categoryId", value)}
              >
                <SelectTrigger id="category" className="w-full">
                  <SelectValue placeholder="Selecciona…" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={String(category.id)}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={err("categoryId")} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="year">Año</Label>
              <Input
                id="year"
                value={values.year}
                onChange={(event) => setField("year", event.target.value)}
                placeholder="Opcional"
                inputMode="numeric"
              />
              <FieldError message={err("year")} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="locationCode">Código de ubicación</Label>
              <Input
                id="locationCode"
                value={
                  values.locationCode ||
                  "Se asignará automáticamente (CCVA-L/Z-###)"
                }
                readOnly
                disabled
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="description">Descripción breve</Label>
              <Textarea
                id="description"
                value={values.description}
                onChange={(event) => setField("description", event.target.value)}
                placeholder="Una a tres líneas (opcional)"
                rows={3}
              />
              <FieldError message={err("description")} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Portada <span className="text-destructive">*</span>
            </CardTitle>
            <CardDescription>
              Se carga automáticamente al buscar por ISBN o puedes subir una foto
              tomada con el celular.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="w-32 shrink-0">
              <div className="aspect-[2/3] overflow-hidden rounded-lg border bg-muted">
                <CoverImage
                  coverPath={values.coverPath || null}
                  title={values.title || "Portada"}
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? (
                    <LoaderCircle className="animate-spin" aria-hidden />
                  ) : (
                    <ImagePlus aria-hidden />
                  )}
                  Subir foto
                </Button>
                {values.coverPath ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setField("coverPath", "")}
                  >
                    <Trash2 aria-hidden /> Quitar
                  </Button>
                ) : null}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleFile(file);
                }}
              />
              <p className="text-xs text-muted-foreground">
                En el celular se abre la cámara directamente. Formatos: JPG, PNG
                o WEBP (máx. 12 MB).
              </p>
              <FieldError message={err("coverPath")} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Disponibilidad</CardTitle>
            <CardDescription>
              La colección es de lectura presencial. Marca si el ejemplar está
              disponible en la biblioteca.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <label className="flex items-center gap-3">
              <Switch
                checked={values.available}
                onCheckedChange={(checked) => setField("available", checked)}
              />
              <span className="text-sm">
                {values.available
                  ? "Disponible para lectura presencial"
                  : "No disponible"}
              </span>
            </label>
          </CardContent>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" asChild>
            <Link href="/admin/items">Cancelar</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
            {initial?.id ? "Guardar cambios" : "Agregar ejemplar"}
          </Button>
        </div>
      </form>

      <BarcodeScanner
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        onDetected={(code) => {
          const cleaned = cleanIsbn(code);
          setField("isbn", cleaned);
          void runLookup(cleaned);
        }}
      />
    </>
  );
}

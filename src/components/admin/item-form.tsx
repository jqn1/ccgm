"use client";

import {
  Camera,
  CopyCheck,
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
  findDuplicatesAction,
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
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { cleanIsbn } from "@/lib/isbn";
import { shrinkImage } from "@/lib/resize-image";
import type { Category } from "@/lib/schema";

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
// Lo que se envía al servidor: en hostings serverless (Netlify) cada petición
// admite hasta ~6 MB. Las fotos se reducen antes en el navegador, así que solo
// un archivo que el navegador no pudo procesar llega a pasarse de esto.
const MAX_SEND_BYTES = 5.5 * 1024 * 1024;

type Duplicate = { id: number; locationCode: string; title: string };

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
  const [baseline, setBaseline] = useState<ItemFormInitial>(initial ?? EMPTY);
  const [values, setValues] = useState<ItemFormInitial>(initial ?? EMPTY);
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [duplicates, setDuplicates] = useState<Duplicate[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isbnInputRef = useRef<HTMLInputElement>(null);

  const dirty =
    !saved && JSON.stringify(values) !== JSON.stringify(baseline);
  useUnsavedChanges(dirty);

  // Cada consulta de duplicados toma un número; solo la última puede pintar
  // el aviso (evita que una respuesta lenta reviva un aviso viejo).
  const duplicatesRequest = useRef(0);

  async function checkDuplicates(isbn: string) {
    const request = ++duplicatesRequest.current;
    if (!isbn) {
      setDuplicates([]);
      return;
    }
    let found: Duplicate[] = [];
    try {
      const res = await findDuplicatesAction(isbn, initial?.id);
      found = res.ok ? (res.data ?? []) : [];
    } catch {
      found = [];
    }
    if (request === duplicatesRequest.current) setDuplicates(found);
  }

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
    void checkDuplicates(isbn);
    try {
      const res = await fetch(`/api/isbn/${encodeURIComponent(isbn)}`);
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        toast.error(
          res.status === 401
            ? "Tu sesión expiró. Vuelve a iniciar sesión."
            : (data?.error ?? "No encontramos datos para ese ISBN. Completa a mano."),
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
      if (file.size > MAX_UPLOAD_BYTES) {
        toast.error("La imagen es muy grande (máximo 12 MB)");
        return;
      }
      const toSend = await shrinkImage(file);
      if (toSend.size > MAX_SEND_BYTES) {
        toast.error(
          "No se pudo reducir esta imagen (formato no compatible). Prueba con una foto en JPG o PNG.",
        );
        return;
      }
      const formData = new FormData();
      formData.append("file", toSend);
      const res = await uploadCoverAction(formData);
      if (res.ok) {
        setField("coverPath", res.data!.path);
        toast.success("Portada actualizada");
      } else {
        toast.error(res.error);
      }
    } catch {
      toast.error("No se pudo subir la foto. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const addAnother = submitter?.getAttribute("value") === "another";

    setSaving(true);
    setFieldErrors({});
    try {
      const res = await saveItemAction({ id: initial?.id, values });
      if (res.ok) {
        if (addAnother) {
          // Catalogación en lote: conserva tipo y categoría para el siguiente.
          const next = { ...EMPTY, type: values.type, categoryId: values.categoryId };
          setBaseline(next);
          setValues(next);
          duplicatesRequest.current++; // descarta consultas en curso del ejemplar anterior
          setDuplicates([]);
          toast.success(`"${values.title}" agregado. Escanea el siguiente.`);
          window.scrollTo({ top: 0, behavior: "smooth" });
          isbnInputRef.current?.focus();
          router.refresh();
          return;
        }
        setSaved(true);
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
                ref={isbnInputRef}
                value={values.isbn}
                onChange={(event) => setField("isbn", event.target.value)}
                onBlur={() => void checkDuplicates(cleanIsbn(values.isbn))}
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
            {duplicates.length > 0 ? (
              <div
                role="status"
                className="flex gap-2.5 rounded-lg border border-amber-500/40 bg-amber-50 px-3 py-2.5 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"
              >
                <CopyCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                <div className="space-y-1">
                  <p className="font-medium">
                    Este ISBN ya está en el catálogo
                    {duplicates.length > 1 ? ` (${duplicates.length} ejemplares)` : ""}.
                  </p>
                  <ul className="space-y-0.5">
                    {duplicates.map((dup) => (
                      <li key={dup.id}>
                        <Link
                          href={`/admin/items/${dup.id}`}
                          className="underline underline-offset-2"
                        >
                          {dup.locationCode} · {dup.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs opacity-80">
                    Si es otro ejemplar físico del mismo libro, puedes guardarlo igual.
                  </p>
                </div>
              </div>
            ) : null}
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
                  "Se asignará automáticamente (CCAN-L/Z-###)"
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
          {initial?.id ? null : (
            <Button type="submit" value="another" variant="secondary" disabled={saving}>
              Agregar y escanear otro
            </Button>
          )}
          <Button type="submit" value="save" disabled={saving}>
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

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  checkCredentials,
  clearSessionCookie,
  requireSession,
  setSessionCookie,
} from "@/lib/auth";
import {
  deleteCoverFile,
  downloadAndSaveCover,
  saveUploadedCover,
} from "@/lib/covers";
import { normalizeIsbn } from "@/lib/isbn";
import {
  createCategory,
  createItem,
  deleteCategory,
  deleteItem,
  findItemsByIsbn,
  getItemById,
  moveCategory,
  renameCategory,
  setItemAvailability,
  updateItem,
  type ItemInput,
} from "@/lib/items";
import {
  categorySchema,
  emptyToUndefined,
  itemFormSchema,
  loginSchema,
} from "@/lib/validations";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

export type SaveItemResult =
  | { ok: true; id: number }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export type LoginState = { error?: string };

function revalidateCatalog() {
  revalidatePath("/");
  revalidatePath("/libro/[code]", "page");
  revalidatePath("/admin");
  revalidatePath("/admin/items");
  revalidatePath("/admin/categories");
}

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    user: formData.get("user"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Ingresa usuario y contraseña" };
  }
  if (!checkCredentials(parsed.data.user, parsed.data.password)) {
    return { error: "Usuario o contraseña incorrectos" };
  }

  await setSessionCookie(parsed.data.user.trim());

  const next = formData.get("next");
  redirect(typeof next === "string" && next.startsWith("/admin") ? next : "/admin");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/admin/login");
}

export async function saveItemAction(input: {
  id?: number;
  values: Record<string, unknown>;
}): Promise<SaveItemResult> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const parsed = itemFormSchema.safeParse(emptyToUndefined(input.values));
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error);
    return {
      ok: false,
      error: "Revisa los campos marcados",
      fieldErrors: flat.fieldErrors,
    };
  }

  const data = parsed.data;
  const payload: ItemInput = {
    title: data.title,
    authors: data.authors,
    type: data.type,
    categoryId: data.categoryId,
    year: data.year,
    isbn: data.isbn ? (normalizeIsbn(data.isbn) ?? undefined) : undefined,
    description: data.description,
    coverPath: data.coverPath,
    available: data.available,
    locationCode: data.locationCode,
  };

  try {
    if (input.id) {
      const previous = await getItemById(input.id);
      const updated = await updateItem(input.id, payload);
      if (previous?.coverPath && previous.coverPath !== updated.coverPath) {
        await deleteCoverFile(previous.coverPath);
      }
      revalidateCatalog();
      return { ok: true, id: updated.id };
    }

    const created = await createItem(payload);
    revalidateCatalog();
    return { ok: true, id: created.id };
  } catch {
    return {
      ok: false,
      error: "No se pudo guardar el ejemplar. Intenta nuevamente.",
    };
  }
}

export async function deleteItemAction(id: number): Promise<ActionResult> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const item = await deleteItem(id);
  if (!item) {
    return { ok: false, error: "El ejemplar ya no existe." };
  }
  await deleteCoverFile(item.coverPath);
  revalidateCatalog();
  return { ok: true };
}

export async function toggleAvailabilityAction(
  id: number,
  available: boolean,
): Promise<ActionResult> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const updated = await setItemAvailability(id, available);
  if (!updated) {
    return { ok: false, error: "El ejemplar ya no existe." };
  }
  revalidateCatalog();
  return { ok: true };
}

export async function uploadCoverAction(
  formData: FormData,
): Promise<ActionResult<{ path: string }>> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Selecciona una imagen" };
  }
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "El archivo debe ser una imagen" };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "La imagen es muy grande (máximo 12 MB)" };
  }

  try {
    const path = await saveUploadedCover(file);
    return { ok: true, data: { path } };
  } catch {
    return { ok: false, error: "No se pudo procesar la imagen" };
  }
}

export async function coverFromUrlAction(
  url: string,
): Promise<ActionResult<{ path: string }>> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  if (!/^https?:\/\//.test(url)) {
    return { ok: false, error: "URL de portada inválida" };
  }

  const path = await downloadAndSaveCover(url);
  if (!path) {
    return { ok: false, error: "No se pudo descargar la portada automática" };
  }
  return { ok: true, data: { path } };
}

export async function createCategoryAction(name: string): Promise<ActionResult> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const parsed = categorySchema.safeParse({ name });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Nombre inválido" };
  }

  try {
    await createCategory(parsed.data.name);
    revalidateCatalog();
    return { ok: true };
  } catch {
    return { ok: false, error: "Ya existe una categoría con ese nombre" };
  }
}

export async function renameCategoryAction(
  id: number,
  name: string,
): Promise<ActionResult> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const parsed = categorySchema.safeParse({ name });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Nombre inválido" };
  }

  try {
    const updated = await renameCategory(id, parsed.data.name);
    if (!updated) return { ok: false, error: "La categoría ya no existe." };
    revalidateCatalog();
    return { ok: true };
  } catch {
    return { ok: false, error: "Ya existe una categoría con ese nombre" };
  }
}

export async function moveCategoryAction(
  id: number,
  direction: "up" | "down",
): Promise<ActionResult> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  await moveCategory(id, direction);
  revalidateCatalog();
  return { ok: true };
}

export async function findDuplicatesAction(
  isbn: string,
  excludeId?: number,
): Promise<ActionResult<{ id: number; locationCode: string; title: string }[]>> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const normalized = normalizeIsbn(isbn);
  if (!normalized) return { ok: true, data: [] };
  return { ok: true, data: await findItemsByIsbn(normalized, excludeId) };
}

export async function deleteCategoryAction(id: number): Promise<ActionResult> {
  try {
    await requireSession();
  } catch {
    return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const result = await deleteCategory(id);
  if (!result.ok) {
    return { ok: false, error: result.message ?? "No se pudo eliminar" };
  }
  revalidateCatalog();
  return { ok: true };
}

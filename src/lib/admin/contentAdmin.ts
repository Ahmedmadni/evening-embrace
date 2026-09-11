import { getSupabaseClient } from "@/lib/supabase/client";

export const CONTENT_ADMIN_EMAIL = "elmadnim@gmail.com";
export const CONTENT_IMAGE_BUCKET = "admin-content";

export type ManagedContentKind = "question" | "rule" | "reward" | "image";

export type ManagedContentItem = {
  id: string;
  kind: ManagedContentKind;
  game_id: string;
  title_ar: string | null;
  title_en: string | null;
  body_ar: string | null;
  body_en: string | null;
  image_url: string | null;
  storage_path: string | null;
  intensity: 1 | 2 | 3;
  enabled: boolean;
  sort_order: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type ManagedContentDraft = Omit<
  ManagedContentItem,
  "id" | "created_at" | "updated_at" | "storage_path" | "image_url"
> & {
  image_url?: string | null;
  storage_path?: string | null;
};

function clientOrThrow() {
  const client = getSupabaseClient();
  if (!client) throw new Error("قاعدة البيانات غير متاحة في هذه النسخة.");
  return client;
}

export async function checkContentAdmin(): Promise<boolean> {
  const { data, error } = await clientOrThrow().rpc("is_content_admin");
  if (error) throw new Error("تعذر التحقق من صلاحية الإدارة.");
  return data === true;
}

export async function listManagedContent(options?: {
  includeDisabled?: boolean;
}): Promise<ManagedContentItem[]> {
  const client = clientOrThrow();
  let query = client
    .from("app_content")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (!options?.includeDisabled) query = query.eq("enabled", true);
  const { data, error } = await query;
  if (error) throw new Error("تعذر تحميل المحتوى المُدار.");
  return (data ?? []) as ManagedContentItem[];
}

export async function saveManagedContent(
  draft: ManagedContentDraft,
  id?: string,
): Promise<ManagedContentItem> {
  const client = clientOrThrow();
  const payload = {
    ...draft,
    title_ar: draft.title_ar?.trim() || null,
    title_en: draft.title_en?.trim() || null,
    body_ar: draft.body_ar?.trim() || null,
    body_en: draft.body_en?.trim() || null,
    image_url: draft.image_url?.trim() || null,
    storage_path: draft.storage_path?.trim() || null,
    game_id: draft.game_id.trim() || "global",
  };

  const query = id
    ? client.from("app_content").update(payload).eq("id", id)
    : client.from("app_content").insert(payload);
  const { data, error } = await query.select("*").single();
  if (error) throw new Error("تعذر حفظ المحتوى. راجع البيانات وحاول مرة أخرى.");
  return data as ManagedContentItem;
}

export async function removeManagedContent(item: ManagedContentItem): Promise<void> {
  const client = clientOrThrow();
  const { error } = await client.from("app_content").delete().eq("id", item.id);
  if (error) throw new Error("تعذر حذف المحتوى.");
  if (item.storage_path) {
    await client.storage.from(CONTENT_IMAGE_BUCKET).remove([item.storage_path]);
  }
}

export async function uploadManagedImage(file: File): Promise<{
  imageUrl: string;
  storagePath: string;
}> {
  if (!file.type.startsWith("image/")) throw new Error("الملف لازم يكون صورة.");
  if (file.size > 6 * 1024 * 1024) throw new Error("حجم الصورة لازم يكون أقل من 6 ميجابايت.");

  const client = clientOrThrow();
  const safeExtension = (file.name.split(".").pop() || "webp")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "") || "webp";
  const storagePath = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${safeExtension}`;
  const { error } = await client.storage
    .from(CONTENT_IMAGE_BUCKET)
    .upload(storagePath, file, { cacheControl: "31536000", upsert: false });
  if (error) throw new Error("تعذر رفع الصورة.");

  const { data } = client.storage.from(CONTENT_IMAGE_BUCKET).getPublicUrl(storagePath);
  return { imageUrl: data.publicUrl, storagePath };
}

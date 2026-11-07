"use server";

import type { UploadApiResponse } from "cloudinary";
import { getAdminSession, UNAUTHORIZED } from "@/server/guard";
import { cloudinary } from "@/server/cloudinary";
import type { ActionResult } from "@/lib/types";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function uploadImage(formData: FormData): Promise<ActionResult<{ url: string }>> {
  if (!(await getAdminSession())) return UNAUTHORIZED;

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { success: false, error: "No file provided" };
  if (!ALLOWED_TYPES.has(file.type)) return { success: false, error: "Use a PNG, JPG, WEBP, GIF or AVIF image" };
  if (file.size > MAX_BYTES) return { success: false, error: "Image must be under 5 MB" };

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: "synap_directory/uploads", resource_type: "image" }, (error, res) => {
          if (error || !res) reject(error ?? new Error("Empty upload response"));
          else resolve(res);
        })
        .end(buffer);
    });
    return { success: true, data: { url: result.secure_url } };
  } catch (error) {
    console.error("uploadImage failed:", error);
    return { success: false, error: "Failed to upload image" };
  }
}

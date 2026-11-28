import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function uploadImageFromUrl(
  imageUrl: string,
  folder = "devbin"
): Promise<string | null> {
  try {
    const res = await cloudinary.uploader.upload(imageUrl, { folder });
    return res.secure_url;
  } catch (error) {
    console.error("Cloudinary URL upload failed:", error);
    return null;
  }
}

export async function uploadImageBuffer(
  buffer: Buffer,
  folder = "devbin"
): Promise<string> {
  const result = await new Promise<{ secure_url: string }>(
    (resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder }, (error, uploadResult) => {
          if (error || !uploadResult) reject(error ?? new Error("Upload failed"));
          else resolve(uploadResult);
        })
        .end(buffer);
    }
  );
  return result.secure_url;
}

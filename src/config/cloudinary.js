import { v2 as cloudinary } from "cloudinary";
import { config } from "dotenv";

config();

/**
 * Configure Cloudinary for media uploads
 */
if (
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
  });

  console.log("✅ Cloudinary configured");
} else {
  console.warn("⚠️ Cloudinary not configured - file uploads will not work");
}

export default cloudinary;
// src/lib/cloudinary.js

/**
 * Helper function para mag-upload ng image sa Cloudinary.
 * @param {File} file - Ang image file mula sa input.
 * @returns {Promise<string|null>} - Ibabalik ang secure_url o null kung may error.
 */
export const uploadToCloudinary = async (file) => {
  if (!file) return null;

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

  if (!cloudName || !uploadPreset) {
    throw new Error("Missing Cloudinary credentials. Please add NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME and NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET to .env.local.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Cloudinary returned an unreadable response.");
  }

  if (!response.ok) {
    throw new Error(
      `Cloudinary upload failed: ${data.error?.message || response.statusText}`
    );
  }

  if (!data.secure_url) {
    throw new Error("Cloudinary upload response did not include an image URL.");
  }

  return data.secure_url;
};

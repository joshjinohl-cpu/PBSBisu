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
  
    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      );
  
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          `Cloudinary upload failed: ${
            errorData.error?.message || response.statusText
          }`
        );
      }
  
      const data = await response.json();
      return data.secure_url; // Ang URL na ito ang itatago sa Database
    } catch (error) {
      throw error;
    }
  };
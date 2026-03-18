// src/lib/cloudinary.js

/**
 * Helper function para mag-upload ng image sa Cloudinary.
 * @param {File} file - Ang image file mula sa input.
 * @returns {Promise<string|null>} - Ibabalik ang secure_url o null kung may error.
 */
export const uploadToCloudinary = async (file) => {
    if (!file) return null;
  
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET);
  
    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      );
  
      if (!response.ok) {
        const errorData = await response.json();
        console.error("Cloudinary Error detail:", errorData);
        throw new Error(
          `Cloudinary upload failed: ${
            errorData.error?.message || response.statusText
          }`
        );
      }
  
      const data = await response.json();
      return data.secure_url; // Ang URL na ito ang itatago sa Database
    } catch (error) {
      console.error("Upload process failed:", error);
      return null;
    }
  };
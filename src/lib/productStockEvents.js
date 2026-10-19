import { appFetch } from "@/lib/clientAuth";

export const PRODUCT_STOCK_UPDATED = "pbsbisu:product-stock-updated";

export function notifyProductStockUpdated(productId) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PRODUCT_STOCK_UPDATED, { detail: { productId } }));
  }
}

export function subscribeToProductStockUpdates(setProducts) {
  if (typeof window === "undefined") return () => {};

  const refreshStock = async (event) => {
    const productId = event.detail?.productId;
    if (productId == null) return;

    try {
      const response = await appFetch("/api/products");
      if (!response.ok) return;
      const products = await response.json();
      if (!Array.isArray(products)) return;
      const current = products.find((product) => String(product.product_id) === String(productId));
      if (!current) return;

      setProducts((previous) => previous.map((product) =>
        String(product.product_id) === String(productId)
          ? { ...product, stock_quantity: current.stock_quantity }
          : product
      ));
    } catch (error) {
      console.error("Failed to refresh product stock after reservation:", error);
    }
  };

  window.addEventListener(PRODUCT_STOCK_UPDATED, refreshStock);
  return () => window.removeEventListener(PRODUCT_STOCK_UPDATED, refreshStock);
}

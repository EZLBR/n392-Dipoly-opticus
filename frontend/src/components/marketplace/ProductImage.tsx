import React, { useState } from "react";
import { Glasses } from "lucide-react";
import { useTranslation } from "../../contexts/LanguageContext";
import type { StoreProduct } from "./catalog";

export default function ProductImage({ product, hero = false }: { product: StoreProduct; hero?: boolean }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  if (product.image && !failed) {
    return <img src={product.image} alt={product.name} width={600} height={480}
      loading={hero ? "eager" : "lazy"} decoding="async" onError={() => setFailed(true)} />;
  }
  return <div className="marketplace-image-placeholder">
    <Glasses size={42} strokeWidth={1.2} aria-hidden="true" />
    <span>{t("store-image-unavailable")}</span>
  </div>;
}

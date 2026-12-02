import React, { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Box } from "lucide-react";
import { useTranslation } from "../../contexts/LanguageContext";
import { dimensions, label } from "../../eyewear/config";
import { formatMoney } from "../../utils/money";
import { baseColor, fetchStoreProduct, materialLabel, selectStudioModel, shapeLabel, studioModels, type StoreProduct } from "./catalog";
import ProductImage from "./ProductImage";
import "./marketplace.css";

type ProductState = { status: "loading" | "missing" | "error" } | { status: "ready"; product: StoreProduct };

function StoreProductDetails({ id }: { id: string }) {
  const { t, language } = useTranslation();
  const [state, setState] = useState<ProductState>({ status: "loading" });
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    const timeout = setTimeout(() => controller.abort(), 12000);
    setState({ status: "loading" });
    fetchStoreProduct(id, controller.signal).then(product => {
      if (current) setState(product ? { status: "ready", product } : { status: "missing" });
    }, () => { if (current) setState({ status: "error" }); }).finally(() => clearTimeout(timeout));
    return () => { current = false; controller.abort(); clearTimeout(timeout); };
  }, [id, attempt]);

  if (state.status === "loading") return <p role="status" className="marketplace-state">{t("app-loading")}</p>;
  if (state.status === "missing") return <UnavailableProduct />;
  if (state.status === "error") return <div className="marketplace-state" role="alert">
    <h1>{t("catalog-product-error")}</h1>
    <button type="button" className="opticus-button opticus-secondary" onClick={() => retry(value => value + 1)}>{t("try-on-try-again")}</button>
  </div>;
  if (state.status !== "ready") return null;

  const { product } = state;
  return <article className="marketplace-product">
    <div className="marketplace-product-media"><ProductImage product={product} hero /></div>
    <div className="marketplace-product-copy">
      <span className="marketplace-product-kind">{product.category || t("store-store-collection")}</span>
      <h1>{product.name}</h1>
      <p className="marketplace-product-price">{formatMoney(product.price, language)}</p>
      <p className="marketplace-product-description">{product.description || t("store-the-store-has-not-added-a")}</p>
      <p className="marketplace-stock">
        {t(product.stock === null ? "catalog-stock-unknown" : product.stock > 0 ? "store-in-stock" : "store-currently-unavailable")}
      </p>
      <p className="marketplace-note">{t("catalog-store-availability")}</p>
      <Link to="/marketplace" className="opticus-text-link">{t("catalog-see-bases")}<ArrowUpRight size={16} /></Link>
    </div>
  </article>;
}

function UnavailableProduct() {
  const { t } = useTranslation();
  return <div className="marketplace-state">
    <h1>{t("catalog-product-missing")}</h1><p>{t("catalog-product-missing-note")}</p>
  </div>;
}

export default function ProductPage({ setView }: { setView: (view: string) => void }) {
  const { t, language } = useTranslation();
  const { kind, id } = useParams();
  const [query] = useSearchParams();
  const [error, setError] = useState(false);
  const model = kind === "modelos" ? studioModels.find(item => item.id === id) : undefined;
  const measures = model && dimensions[model.config.frontModel];
  const pt = language === "pt";
  const params = new URLSearchParams(query);
  if (kind === "produtos") params.set("catalog", "store");
  const backPath = "/marketplace" + (params.size ? `?${params}` : "");

  return <div className="opticus-surface">
    <div className="opticus-container marketplace-page marketplace-detail-page">
      <Link className="opticus-text-link marketplace-back" to={backPath}><ArrowLeft size={17} />{t("catalog-return")}</Link>
      {kind === "produtos" && id ? <StoreProductDetails key={id} id={id} /> : model && measures ? (
        <article className="marketplace-product">
          <div className="marketplace-product-media">
            <img src={model.image} alt={model.name} width={1000} height={780} decoding="async" />
          </div>
          <div className="marketplace-product-copy">
            <span className="marketplace-product-kind">{t("catalog-demo-label")}</span>
            <h1>{model.name}</h1>
            <p className="marketplace-product-estimate">{t("catalog-from")}</p>
            <p className="marketplace-product-price">{formatMoney(model.price, language)}</p>
            <dl className="marketplace-product-specs" aria-label={t("catalog-base-specs")}>
              <div><dt>{t("market-shape")}</dt><dd>{shapeLabel(model.shape, pt)}</dd></div>
              <div><dt>{t("market-material")}</dt><dd>{materialLabel(model.material, pt)}</dd></div>
              <div><dt>{t("catalog-color")}</dt><dd>{t(`catalog-${baseColor(model)}`)}</dd></div>
              <div><dt>{t("studio-options-finish")}</dt><dd>{label(model.config.finish, language)}</dd></div>
              <div><dt>{t("catalog-base-dimensions")}</dt><dd>{measures.lensWidth} / {measures.bridge} / {measures.temple} mm</dd></div>
            </dl>
            <button type="button" className="opticus-button opticus-primary" onClick={() => {
              try { selectStudioModel(model); setView("create"); }
              catch { setError(true); }
            }}><Box size={18} aria-hidden="true" />{t("catalog-model-link")}</button>
            <p className="marketplace-note">{t("studio-options-concept-model-dimensions-and-availability-must")}</p>
            {error && <p role="alert" className="marketplace-error">{t("market-your-browser-could-not-save-your")}</p>}
          </div>
        </article>
      ) : <UnavailableProduct />}
    </div>
  </div>;
}

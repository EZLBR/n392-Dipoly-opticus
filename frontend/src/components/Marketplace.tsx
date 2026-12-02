import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Check, Heart, Search, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "../contexts/LanguageContext";
import { readJSON } from "../eyewear/storage";
import { isPublicId } from "../utils/publicId";
import { formatMoney } from "../utils/money";
import { baseColor, filterModels, materialLabel, priceValue, selectStudioModel, shapeLabel, type StudioModel } from "./marketplace/catalog";
import StoreCatalog from "./marketplace/StoreCatalog";
import "./marketplace/marketplace.css";

const toggle = (values: string[], value: string) =>
  values.includes(value) ? values.filter(item => item !== value) : [...values, value];

export default function Marketplace({ setView }: { setView: (view: string) => void }) {
  const { language, t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [favorites, setFavorites] = useState(() => readJSON<string[]>(localStorage, "opticus_favorites", []).filter(isPublicId));
  const [storageError, setStorageError] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(() => window.innerWidth > 760);
  const pt = language === "pt";
  const store = params.get("catalog") === "store";
  const search = params.get("frames") ?? "";
  const shapes = params.getAll("shape");
  const materials = params.getAll("material");
  const colors = params.getAll("color");
  const sort = params.get("order") ?? "featured";
  const onlyFavorites = params.get("saved") === "1";
  const minInput = params.get("min") ?? "";
  const maxInput = params.get("max") ?? "";
  const minPrice = priceValue(minInput);
  const maxPrice = priceValue(maxInput);
  const invalidRange = (Boolean(minInput) && minPrice === undefined) ||
    (Boolean(maxInput) && maxPrice === undefined) || (minPrice ?? 0) > (maxPrice ?? Infinity);
  const visible = filterModels(search, shapes, materials, sort, favorites).filter(model =>
    (!onlyFavorites || favorites.includes(model.id)) &&
    (!colors.length || colors.includes(baseColor(model))) &&
    (invalidRange || (model.price >= (minPrice ?? 0) && model.price <= (maxPrice ?? Infinity))),
  );
  const filtered = Boolean(search || shapes.length || materials.length || colors.length || onlyFavorites || minInput || maxInput);
  const suffix = params.size ? `?${params}` : "";

  useEffect(() => {
    try { localStorage.setItem("opticus_favorites", JSON.stringify(favorites)); }
    catch { setStorageError(true); }
  }, [favorites]);
  useEffect(() => {
    const layout = window.matchMedia?.("(max-width: 760px)");
    const update = (event: MediaQueryListEvent) => setFiltersOpen(!event.matches);
    layout?.addEventListener?.("change", update);
    return () => layout?.removeEventListener?.("change", update);
  }, []);

  function change(name: string, values: string[], replace = true) {
    const next = new URLSearchParams(params);
    next.delete(name);
    for (const value of values) if (value) next.append(name, value);
    setParams(next, { replace, preventScrollReset: true });
  }

  function clearFilters() {
    const next = new URLSearchParams(params);
    for (const key of ["frames", "shape", "material", "color", "saved", "min", "max", "order"]) next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  function openModel(model: StudioModel) {
    try {
      selectStudioModel(model);
      setView("create");
    } catch { setStorageError(true); }
  }

  return <div className="opticus-surface">
    <section className="opticus-container marketplace-page" aria-labelledby="catalog-title">
      <header className="marketplace-heading">
        <h1 id="catalog-title">{t("catalog-title")}</h1>
        <p>{t("catalog-intro")}</p>
      </header>
      <div className="marketplace-source" role="group" aria-label={t("market-catalog-source")}>
        <button type="button" aria-pressed={!store} onClick={() => change("catalog", [], false)}>{t("catalog-models")}</button>
        <button type="button" aria-pressed={store} onClick={() => change("catalog", ["store"], false)}>{t("market-store-catalog")}</button>
      </div>
      <p className="marketplace-note">{t(store ? "catalog-store-note" : "catalog-demo-note")}</p>
      {storageError && <p role="alert" className="marketplace-error">{t("market-your-browser-could-not-save-your")}</p>}

      {store ? <StoreCatalog /> : (
        <>
          <div className="marketplace-toolbar">
            <label className="marketplace-search">
              <Search size={18} aria-hidden="true" />
              <span className="opticus-sr-only">{t("market-search-models")}</span>
              <input type="search" placeholder={t("market-name-shape-or-material")} value={search}
                onChange={event => change("frames", [event.target.value])} />
            </label>
            <label className="marketplace-sort">
              <span>{t("market-sort-by")}</span>
              <select value={sort} onChange={event => change("order", [event.target.value])}>
                <option value="featured">{t("market-featured")}</option>
                <option value="price-asc">{t("market-price-low-to-high")}</option>
                <option value="price-desc">{t("market-price-high-to-low")}</option>
                <option value="name-asc">{t("market-name-a-z")}</option>
              </select>
            </label>
          </div>
          <div className="marketplace-shapes" role="group" aria-label={t("market-shape")}>
            <button type="button" aria-pressed={!shapes.length} onClick={() => change("shape", [])}>{t("catalog-all")}</button>
            {["round", "square"].map(shape => (
              <button type="button" key={shape} aria-pressed={shapes.includes(shape)}
                onClick={() => change("shape", toggle(shapes, shape))}>
                {shapeLabel(shape, pt)}
              </button>
            ))}
          </div>
          <div className="marketplace-layout">
            <details className="marketplace-filters" open={filtersOpen} onToggle={event => setFiltersOpen(event.currentTarget.open)}>
              <summary><SlidersHorizontal size={17} aria-hidden="true" />{t("catalog-filters")}</summary>
              <fieldset>
                <legend>{t("market-material")}</legend>
                {["acetate", "metal", "titanium"].map(material => (
                  <button type="button" key={material} aria-pressed={materials.includes(material)}
                    onClick={() => change("material", toggle(materials, material))}>
                    <span className="marketplace-checkbox" aria-hidden="true">{materials.includes(material) && <Check size={12} />}</span>
                    {materialLabel(material, pt)}
                  </button>
                ))}
              </fieldset>
              <fieldset>
                <legend>{t("catalog-color")}</legend>
                {["tortoise", "silver", "green"].map(color => (
                  <button type="button" key={color} aria-pressed={colors.includes(color)} onClick={() => change("color", toggle(colors, color))}>
                    <span className="marketplace-checkbox" aria-hidden="true">{colors.includes(color) && <Check size={12} />}</span>
                    {t(`catalog-${color}`)}
                  </button>
                ))}
              </fieldset>
              <div className="marketplace-prices">
                <label>{t("catalog-price-min")}<input type="text" inputMode="decimal" value={minInput} onChange={event => change("min", [event.target.value])} /></label>
                <label>{t("catalog-price-max")}<input type="text" inputMode="decimal" value={maxInput} onChange={event => change("max", [event.target.value])} /></label>
                {invalidRange && <p role="alert">{t("catalog-price-invalid")}</p>}
              </div>
              <label className="marketplace-favorite-filter">
                <input type="checkbox" checked={onlyFavorites} onChange={event => change("saved", event.target.checked ? ["1"] : [])} />
                {t("catalog-favorites")}
              </label>
              {filtered && <button type="button" className="marketplace-clear" onClick={clearFilters}>{t("market-clear-filters")}</button>}
            </details>
            <div>
              <p className="marketplace-count" role="status">{visible.length} {t(visible.length === 1 ? "catalog-model-singular" : "market-models")}</p>
              {visible.length ? <div className="marketplace-grid">
                {visible.map(model => (
                  <article className="marketplace-card" key={model.id}>
                    <div className="marketplace-card-media">
                      <Link to={`/marketplace/modelos/${model.id}${suffix}`} aria-label={`${t("catalog-details")} ${model.name}`}>
                        <img src={model.image} alt={model.name} width={1000} height={780} decoding="async" loading="lazy" />
                      </Link>
                      <button className="marketplace-heart" type="button" aria-pressed={favorites.includes(model.id)}
                        aria-label={`${t("market-favorite")} ${model.name}`} onClick={() => setFavorites(items => toggle(items, model.id))}>
                        <Heart size={17} fill={favorites.includes(model.id) ? "currentColor" : "none"} />
                      </button>
                    </div>
                    <div className="marketplace-card-body">
                      <p>{shapeLabel(model.shape, pt)} · {materialLabel(model.material, pt)}</p>
                      <div className="marketplace-card-title"><h2>{model.name}</h2><strong>{formatMoney(model.price, language)}</strong></div>
                      <button type="button" className="opticus-text-link marketplace-action" aria-label={`${t("market-customize")} ${model.name}`}
                        onClick={() => openModel(model)}>{t("market-customize")}<ArrowUpRight size={15} /></button>
                    </div>
                  </article>
                ))}
              </div> : <div className="marketplace-state">
                <Search size={28} aria-hidden="true" />
                <h2>{t("market-no-models-found")}</h2>
                <p>{t("market-try-another-search-or-remove-a")}</p>
                <button type="button" className="opticus-button opticus-secondary" onClick={clearFilters}>{t("market-clear-filters")}</button>
              </div>}
            </div>
          </div>
        </>
      )}
    </section>
  </div>;
}

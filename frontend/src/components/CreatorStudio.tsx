import React, { useRef, useState } from "react";
import { useTranslation } from "../contexts/LanguageContext";
import {
  CreatorStudioProvider,
  useCreatorStudio,
} from "../contexts/CreatorStudioContext";
import { useCart } from "../contexts/CartContext";
import { calculateBasePrice } from "../utils/pricing";
import { label } from "../eyewear/config";
import { hasUnapprovedCustomization } from "../eyewear/artwork";
import ThreePreview from "./creator/ThreePreview";
import TryOnViewport from "./creator/TryOnViewport";
import CustomizationPanel from "./creator/CustomizationPanel";
import { SaveDesignModal } from "./creator/CreatorModals";
import { ArrowDown, ArrowLeft, Bookmark, Box, Camera, CircleAlert, RotateCw, Check } from "lucide-react";
import "./creator/studio.css";

interface CreatorStudioProps {
  setView: (view: string) => void;
  onOpenDesigns?: () => void;
}

function CreatorStudioInner({ setView, onOpenDesigns }: CreatorStudioProps) {
  const {
    config,
    tryOnMode,
    setTryOnMode,
    statusMessage,
    showToast,
    environment,
    setEnvironment,
    view,
    setCameraView,
    autoRotate,
    setAutoRotate,
    draftStatus,
  } = useCreatorStudio();
  const { language, t } = useTranslation();

  const { addToCart, saving: cartBusy } = useCart();
  const [showSaveModal, setShowSaveModal] = useState(false);
  const preview = useRef<HTMLElement>(null);
  const tools = useRef<HTMLElement>(null);
  const openDesigns = onOpenDesigns || (() => setView("designs"));

  function focusSection(element: HTMLElement | null) {
    if (!element) return;
    element.focus({ preventScroll: true });
    element.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  async function add() {
    if (hasUnapprovedCustomization(config)) {
      showToast(t("decoration-preview"));
      return;
    }
    const result = await addToCart({
      id: "custom-" + crypto.randomUUID(),
      productName:
        label(config.frontModel, language) +
        " · " +
        label(config.frameMaterial, language),
      factoryName: "Demo Factory",
      total: calculateBasePrice(config),
      quantity: 1,
      customSpecs: {
        ...config,
        model: config.frontModel,
        profile: config.frameProfile,
      },
    });
    // Só vai para a sacola depois de o servidor gravar o item.
    if (result.ok === false) {
      showToast(`${t("cart-add-failed")} ${result.error}`);
      return;
    }
    showToast(
      t("studio-your-creation-was-added-to-the"),
    );
    setView("cart");
  }
  return (
    <div className="studio-shell">
      <header className="studio-header">
        <button
          className="studio-back"
          onClick={() => setView("marketplace")}
          aria-label={t("studio-back-to-collection")}
        >
          <ArrowLeft size={18} />
        </button>
        <div className="studio-heading">
          <h1>{t("studio-redesign-title")}</h1>
          <span className="studio-draft" role="status">
            {draftStatus === "saved" ? <Check size={14} /> : <CircleAlert size={14} />}
            {t(draftStatus === "saved" ? "studio-saved-on-this-device" : "studio-unable-to-save-draft")}
          </span>
        </div>
        <button type="button" className="studio-designs-shortcut" onClick={openDesigns}>
          <Bookmark size={17} aria-hidden="true" />{t("landing-saved-designs")}
        </button>
      </header>
      <div className="studio-workspace">
        <section
          ref={preview}
          tabIndex={-1}
          className={
            "studio-stage " +
            (environment === "wooddark" ? "studio-stage-dark" : "")
          }
          aria-label={t("studio-eyewear-preview")}
        >
          <div className="studio-mode">
            <button
              aria-pressed={!tryOnMode}
              onClick={() => setTryOnMode(false)}
            >
              <Box size={15} />
              {t("studio-3d-model")}
            </button>
            <button aria-pressed={tryOnMode} onClick={() => setTryOnMode(true)}>
              <Camera size={15} />
              {t("studio-try-on")}
            </button>
          </div>
          <div className="studio-model">
            {tryOnMode ? <TryOnViewport /> : <ThreePreview />}
          </div>
          {!tryOnMode && (
            <>
              <div
                className="studio-view-controls"
                aria-label={t("studio-camera-angle")}
              >
                {(["perspective", "front", "side", "left-side"] as const).map((v) => (
                  <button
                    key={v}
                    aria-pressed={view === v}
                    onClick={() => {
                      setCameraView(v);
                      setAutoRotate(false);
                    }}
                  >
                    {t(`studio-view-${v}`)}
                  </button>
                ))}
                <button
                  aria-label={t("studio-auto-rotate")}
                  aria-pressed={autoRotate}
                  onClick={() => setAutoRotate(!autoRotate)}
                >
                  <RotateCw size={16} />
                </button>
              </div>
              <div className="studio-stage-bottom">
                <label>
                  {t("studio-light")}
                  <select
                    value={environment}
                    onChange={(e) => setEnvironment(e.target.value)}
                  >
                    <option value="studio">{t("studio-studio")}</option>
                    <option value="wooddark">{t("studio-dark")}</option>
                    <option value="sunlight">{t("studio-sun")}</option>
                  </select>
                </label>
              </div>
            </>
          )}
        </section>
        <button type="button" className="studio-mobile-edit" onClick={() => focusSection(tools.current)}>
          {t("studio-redesign-edit")}<ArrowDown size={15} />
        </button>
        <aside className="studio-sidebar" ref={tools} tabIndex={-1} aria-label={t("studio-options-customization-steps")}>
          <CustomizationPanel
            onSave={() => setShowSaveModal(true)}
            onCart={add}
            cartBusy={cartBusy}
            onPreview={() => focusSection(preview.current)}
          />
        </aside>
      </div>
      {statusMessage && (
        <div className="studio-toast" role="status">
          {statusMessage}
        </div>
      )}
      <SaveDesignModal
        isOpen={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        onOpenDesigns={openDesigns}
      />
    </div>
  );
}
export default function CreatorStudio(props: CreatorStudioProps) {
  return (
    <CreatorStudioProvider>
      <CreatorStudioInner {...props} />
    </CreatorStudioProvider>
  );
}

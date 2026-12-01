import { formatMoney } from "../../utils/money";
import React, { useEffect, useRef } from "react";
import { useCreatorStudio } from "../../contexts/CreatorStudioContext";
import { useTranslation } from "../../contexts/LanguageContext";
import {
  silhouettes,
  materials,
  treatments,
  label,
  dimensions,
  type EyewearConfig,
} from "../../eyewear/config";
import { calculateBasePrice } from "../../utils/pricing";
import { ArrowRight, Check, Bookmark, Box, ShoppingBag } from "lucide-react";
import ArtworkPanel from "./ArtworkPanel";
import { hasUnapprovedCustomization } from "../../eyewear/artwork";
import PatternControls from "./PatternControls";

const swatches = [
  ["#202320", "charcoal"], ["#382016", "coffee"], ["#c1a578", "sand"],
  ["#28574b", "forest"], ["#8b3542", "wine"], ["#72808b", "slate"], ["#e6dccc", "ivory"],
] as const;

export default function CustomizationPanel({
  onSave,
  onCart,
  cartBusy,
  onPreview,
}: {
  onSave: () => void;
  onCart: () => void;
  cartBusy?: boolean;
  onPreview?: () => void;
}) {
  const {
    config: c,
    patchConfig,
    activeStep,
    setActiveStep,
    toggleLensTreatment,
  } = useCreatorStudio();
  const { language, t } = useTranslation();
  const fixedTortoise = c.frameMaterial === "acetate" && c.finish === "tortoise";
  const fixedMaterial = ["gold", "wood", "carbon_fiber"].includes(c.frameMaterial);
  const editableColor = c.surfacePattern.style !== "none" || (!fixedTortoise && !fixedMaterial);
  const selectedSwatch = swatches.find(([hex]) => hex === c.color.toLowerCase());
  const size = dimensions[c.frontModel];
  const panelBody = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (panelBody.current) panelBody.current.scrollTop = 0;
  }, [activeStep]);
  const steps = ["frame", "lenses", "components", "artwork", "review"].map(step => t(`studio-step-${step}`));
  const choices = (
    title: string,
    key: keyof EyewearConfig,
    values: readonly string[],
  ) => (
    <fieldset className="studio-field">
      <legend>{title}</legend>
      <div className="studio-options">
        {values.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={c[key] === value}
            onClick={() => patchConfig({ [key]: value })}
          >
            {label(value, language)}
            {c[key] === value && <Check size={13} />}
          </button>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="studio-panel">
      <nav
        className="studio-steps"
        aria-label={t("studio-options-customization-steps")}
      >
        {steps.map((step, i) => (
          <button
            key={step}
            aria-current={activeStep === i + 1 ? "step" : undefined}
            onClick={() => setActiveStep(i + 1)}
          >
            {step}
          </button>
        ))}
      </nav>
      <div className="studio-panel-scroll" ref={panelBody}>
        {activeStep === 1 && (
          <>
            {choices(
              t("studio-options-01-silhouette"),
              "frontModel",
              silhouettes,
            )}
            {choices(
              t("studio-options-02-material"),
              "frameMaterial",
              materials,
            )}
            {c.frameMaterial === "acetate" &&
              choices(
                t("studio-options-acetate-finish"),
                "finish",
                ["solid", "tortoise", "crystal"],
              )}
            {editableColor ? <fieldset className="studio-field">
              <legend>
                {t("studio-options-03-color")}{" "}
                <small>{t(selectedSwatch ? `studio-redesign-color-${selectedSwatch[1]}` : "studio-redesign-colors-custom")}</small>
              </legend>
              <div className="studio-swatches">
                {swatches.map(([hex, color]) => (
                  <button
                    key={hex}
                    aria-label={t(`studio-redesign-color-${color}`)}
                    title={t(`studio-redesign-color-${color}`)}
                    aria-pressed={c.color === hex}
                    style={{ background: hex }}
                onClick={() => patchConfig({ color: hex })}
                  />
                ))}
                <label className="studio-custom-color">
                  <span>{t("studio-options-custom")}</span>
                  <input
                    type="color"
                    aria-label={t("studio-options-custom-color")}
                    value={c.color}
                    onChange={(e) =>
                      patchConfig({ color: e.target.value })
                    }
                  />
                </label>
              </div>
            </fieldset> : (
              <p className="studio-note">{t(fixedTortoise ? "studio-tortoise-color" : "studio-natural-color")}</p>
            )}
            {choices(
              t("studio-options-04-rim-profile"),
              "frameProfile",
              ["thin", "medium", "bold"],
            )}
            <PatternControls />
          </>
        )}
        {activeStep === 2 && (
          <>
            <fieldset className="studio-field">
              <legend>{t("studio-options-lens-type")}</legend>
              <div className="studio-options">
                {[false, true].map((sun) => (
                  <button
                    key={String(sun)}
                    aria-pressed={c.isSunglasses === sun}
                    onClick={() => patchConfig({ isSunglasses: sun })}
                  >
                    {sun
                      ? t("studio-options-sun")
                      : t("studio-options-clear")}
                  </button>
                ))}
              </div>
            </fieldset>
            {choices(
              t("studio-options-lens-material"),
              "lensMaterial",
              ["cr39", "polycarbonate"],
            )}
            <fieldset className="studio-field">
              <legend>{t("studio-options-treatments")}</legend>
              <div className="studio-treatments">
                {treatments.map((t) => (
                  <label key={t}>
                    <input
                      type="checkbox"
                      checked={c.lensTreatments.includes(t)}
                      onChange={() => toggleLensTreatment(t)}
                    />
                    <span>{label(t, language)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="studio-note">{t("studio-lens-preview-note")}</p>
            {c.lensTreatments.includes("photochromic") && (
              <p className="studio-note">{t("studio-photochromic-note")}</p>
            )}
          </>
        )}
        {activeStep === 3 && (
          <>
            {choices(
              t("studio-options-temple-design"),
              "templeModel",
              silhouettes,
            )}
            <fieldset className="studio-field">
              <legend>{t("studio-temple-preview")}</legend>
              <div className="studio-options">
                {([["studio-temples-open", 0], ["studio-temples-folded", 1.35]] as const).map(([key, angle]) => (
                  <button key={key} type="button" aria-pressed={c.templeOpen === angle}
                    onClick={() => patchConfig({ templeOpen: angle })}>{t(key)}</button>
                ))}
              </div>
              {c.templeOpen !== 0 && c.templeOpen !== 1.35 && <p className="studio-note">{t("studio-temples-intermediate")}</p>}
            </fieldset>
            <details className="studio-disclosure">
              <summary>{t("studio-advanced-components")}</summary>
              {choices(t("studio-options-nose-pads"), "nosePadMaterial", ["silicone", "titanium", "acetate"])}
              {choices(t("studio-options-temple-tips"), "templeTipMaterial", ["acetate", "silicone", "rubber"])}
              {choices(t("studio-options-hinges"), "hingeMaterial", ["stainless_steel", "titanium", "gold"])}
            </details>
          </>
        )}
        {activeStep === 4 && <ArtworkPanel />}
        {activeStep === 5 && (
          <>
            <dl className="studio-summary">
              {[
                [t("studio-options-silhouette"), label(c.frontModel, language)],
                [
                  t("studio-options-frame"),
                  label(c.frameMaterial, language) +
                    " · " +
                    label(c.frameProfile, language),
                ],
                ...(c.frameMaterial === "acetate" ? [[t("studio-options-finish"), label(c.finish, language)]] : []),
                ...(editableColor ? [[t("studio-options-03-color"), c.color.toUpperCase()]] : []),
                [
                  t("studio-options-lenses"),
                  label(c.lensMaterial, language) +
                    " · " +
                    (c.isSunglasses
                      ? t("studio-options-sun")
                      : t("studio-options-clear")),
                ],
                [
                  t("studio-options-treatments"),
                  c.lensTreatments.map((t) => label(t, language)).join(", ") ||
                    "—",
                ],
                [t("studio-options-temples"), label(c.templeModel, language)],
                [
                  t("studio-options-pads-tips"),
                  label(c.nosePadMaterial, language) +
                    " / " +
                    label(c.templeTipMaterial, language),
                ],
                [
                  t("studio-options-reference-dimensions"),
                  `${size.lensWidth} / ${size.bridge} / ${size.temple} mm`,
                ],
              ].map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="studio-note">
              {t("studio-options-concept-model-dimensions-and-availability-must")}
            </p>
            {hasUnapprovedCustomization(c) && <p className="studio-art-production-note">
              {t("decoration-preview")}
            </p>}
          </>
        )}
      </div>
      <footer className="studio-panel-footer">
        <div className="studio-price">
          <span>
            {t("studio-options-configuration-estimate")}
          </span>
          <strong>
            {formatMoney(calculateBasePrice(c), language)}
          </strong>
        </div>
        {onPreview && <button className="studio-mobile-preview" type="button" onClick={onPreview}>
          <Box size={15} aria-hidden="true" />{t("studio-redesign-preview")}
        </button>}
        <div className="studio-actions">
          <button className="studio-secondary" onClick={onSave}>
            <Bookmark size={16} />
            {t("studio-options-save")}
          </button>
          {activeStep < 5 ? (
            <button
              className="studio-primary"
              onClick={() => setActiveStep(activeStep + 1)}
            >
              {t("studio-options-continue")}
              <ArrowRight size={16} />
            </button>
          ) : (
            <button className="studio-primary" onClick={onCart} disabled={cartBusy || hasUnapprovedCustomization(c)}>
              <ShoppingBag size={16} />
              {t("studio-options-add-to-bag")}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}

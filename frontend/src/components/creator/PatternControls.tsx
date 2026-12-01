import React from "react";
import { useCreatorStudio } from "../../contexts/CreatorStudioContext";
import { useTranslation } from "../../contexts/LanguageContext";
import { patternStyles, type SurfacePattern } from "../../eyewear/patterns";

export default function PatternControls() {
  const { config, patchConfig } = useCreatorStudio();
  const { t } = useTranslation();
  const pattern = config.surfacePattern;
  const update = (patch: Partial<SurfacePattern>) => patchConfig({ surfacePattern: { ...pattern, ...patch } });
  const presets = (field: "scale" | "rotation", choices: readonly (readonly [number, string])[]) => (
    <div className="studio-pattern-presets" role="group" aria-label={t(`pattern-${field}`)}>
      <span>{t(`pattern-${field}`)}</span>
      <div className="studio-options">
        {choices.map(([value, title]) => (
          <button key={value} type="button" aria-pressed={pattern[field] === value}
            onClick={() => update({ [field]: value })}>{title}</button>
        ))}
      </div>
    </div>
  );
  return <fieldset className="studio-field studio-pattern">
    <legend>{t("pattern-title")}</legend>
    <label>{t("pattern-style")}
      <select aria-label={t("pattern-style")} value={pattern.style} onChange={event => update({ style: event.target.value as SurfacePattern["style"] })}>
        {patternStyles.map(style => <option key={style} value={style}>{t("pattern-" + style)}</option>)}
      </select>
    </label>
    {pattern.style !== "none" && <>
      {presets("scale", [[1, t("pattern-scale-large")], [2, t("pattern-scale-medium")], [4, t("pattern-scale-small")]])}
      {presets("rotation", [[0, "0°"], [45, "45°"], [90, "90°"]])}
      <details className="studio-disclosure studio-pattern-fine">
        <summary>{t("pattern-fine")} · {pattern.scale}× / {pattern.rotation}°</summary>
        <label>{t("pattern-scale")}
          <input type="range" min="1" max="6" step="0.25" value={pattern.scale} onChange={event => update({ scale: Number(event.target.value) })} />
        </label>
        <label>{t("pattern-rotation")}
          <input type="range" min="-180" max="180" step="5" value={pattern.rotation} onChange={event => update({ rotation: Number(event.target.value) })} />
        </label>
      </details>
      <label>{t("pattern-ink")}
        <input type="color" aria-label={t("pattern-ink")} value={pattern.ink} onChange={event => update({ ink: event.target.value })} />
      </label>
      <p className="studio-art-production-note">{t("pattern-preview")}</p>
    </>}
  </fieldset>;
}

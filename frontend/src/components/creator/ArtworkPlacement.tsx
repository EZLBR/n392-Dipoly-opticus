import React, { useId, useRef, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { useTranslation } from "../../contexts/LanguageContext";
import { artworkFontFamilies, isImageLayer, type ImageLayer, type TextLayer } from "../../eyewear/artwork";

type Position = Pick<TextLayer, "x" | "y">;
type PositionedLayer = TextLayer | ImageLayer;

const positionStep = 0.02;
const clampPosition = (value: number) => Math.max(-1, Math.min(1, Number(value.toFixed(2))));

function PlacementImage({ layer, image }: { layer: ImageLayer; image?: HTMLImageElement }) {
  if (!image) return <ImageIcon size={20} />;

  const { x, y, width, height } = layer.crop;
  const aspectRatio = (image.naturalWidth * width) / (image.naturalHeight * height);
  return <span className="studio-placement-image" style={{ aspectRatio, width: Math.min(76, 38 * aspectRatio) * layer.size }}>
    <img src={image.src} alt="" draggable={false} style={{
      left: `${-x / width * 100}%`, width: `${100 / width}%`,
      top: `${-y / height * 100}%`, height: `${100 / height}%`,
    }} />
  </span>;
}

export default function ArtworkPlacement({ layer, image, onPositionChange, children }: React.PropsWithChildren<{
  layer: PositionedLayer;
  image?: HTMLImageElement;
  onPositionChange: (position: Position) => void;
}>) {
  const { t } = useTranslation();
  const helpId = useId();
  const grid = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLSpanElement>(null);
  const drag = useRef<(Position & { pointerId: number }) | null>(null);
  const [livePosition, setLivePosition] = useState<Position | null>(null);
  const position = livePosition ?? layer;
  const horizontalDirection = layer.zone.endsWith("left") ? -1 : 1;

  function pointAt(event: React.PointerEvent<HTMLDivElement>): Position {
    const bounds = grid.current!.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) / Math.max(1, bounds.width) * 2 - 1) * horizontalDirection,
      y: 1 - (event.clientY - bounds.top) / Math.max(1, bounds.height) * 2,
    };
  }

  function updatePosition(next: Position) {
    if (next.x !== layer.x || next.y !== layer.y) onPositionChange(next);
  }

  function finishPointer(pointerId: number) {
    if (drag.current?.pointerId !== pointerId) return;
    drag.current = null;
    setLivePosition(null);
  }

  function handlePointer(event: React.PointerEvent<HTMLDivElement>, commit: boolean) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const point = pointAt(event);
    const next = { x: clampPosition(point.x + active.x), y: clampPosition(point.y + active.y) };
    if (commit) {
      finishPointer(event.pointerId);
      updatePosition(next);
    } else {
      setLivePosition(next);
    }
  }

  function moveWithKeyboard(event: React.KeyboardEvent<HTMLDivElement>) {
    const unit = event.shiftKey ? 0.1 : positionStep;
    const offsets: Record<string, Position> = {
      ArrowLeft: { x: -unit * horizontalDirection, y: 0 },
      ArrowRight: { x: unit * horizontalDirection, y: 0 },
      ArrowUp: { x: 0, y: unit },
      ArrowDown: { x: 0, y: -unit },
    };
    const offset = offsets[event.key];
    if (!offset || event.altKey || event.metaKey || event.ctrlKey || drag.current) return;
    event.preventDefault();
    updatePosition({ x: clampPosition(layer.x + offset.x), y: clampPosition(layer.y + offset.y) });
  }

  return <div className="studio-art-placement">
    <p id={helpId} className="studio-note">{t("artwork-placement-help")}</p>
    <div className="studio-placement-pad" role="group" aria-label={t("artwork-placement")}
      aria-describedby={helpId} tabIndex={0}
      onPointerDown={event => {
        if (event.button !== 0 || drag.current) return;
        const point = pointAt(event);
        const startsOnArt = art.current?.contains(event.target as Node);
        drag.current = {
          pointerId: event.pointerId,
          x: startsOnArt ? layer.x - point.x : 0,
          y: startsOnArt ? layer.y - point.y : 0,
        };
        event.currentTarget.setPointerCapture?.(event.pointerId);
        handlePointer(event, false);
      }}
      onPointerMove={event => handlePointer(event, false)}
      onPointerUp={event => handlePointer(event, true)}
      onPointerCancel={event => finishPointer(event.pointerId)}
      onLostPointerCapture={event => finishPointer(event.pointerId)}
      onKeyDown={moveWithKeyboard}>
      <div className="studio-placement-grid" data-zone={layer.zone} ref={grid} aria-hidden="true">
        <span ref={art} className="studio-placement-art" style={{
          left: `${(position.x * horizontalDirection + 1) * 50}%`,
          top: `${(1 - position.y) * 50}%`,
        }}>
          <span className="studio-placement-content" style={{ transform: `rotate(${-layer.rotation}deg)` }}>
            {isImageLayer(layer) ? <PlacementImage layer={layer} image={image} /> : (
              <span className="studio-placement-text" style={{
                color: layer.color, fontFamily: artworkFontFamilies[layer.font], fontSize: 9 + 11 * layer.size,
              }}>{layer.text || t("artwork-empty-text")}</span>
            )}
          </span>
        </span>
      </div>
    </div>
    <button className="studio-secondary studio-placement-center" type="button"
      onClick={() => updatePosition({ x: 0, y: 0 })}>{t("artwork-center")}</button>
    <details className="studio-disclosure studio-placement-fine">
      <summary>{t("artwork-placement-fine")}</summary>
      {children}
    </details>
  </div>;
}

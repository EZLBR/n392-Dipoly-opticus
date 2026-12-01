import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, ScanLine } from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { geometryKey, type EyewearConfig } from "./config";
import { buildEyewear, type EyewearModel } from "./geometry";
import { createMaterials } from "./materials";
import { createArtworkRenderer } from "./artwork-renderer";
import { translate } from "../contexts/LanguageContext";
import { useAuth } from "../contexts/AuthContext";
import { imageAssetIds } from "./artwork";
import { useStudioImages } from "./private-images";

export type CameraView = "perspective" | "front" | "side" | "left-side";
interface Props {
  config: EyewearConfig;
  compact?: boolean;
  environment?: string;
  autoRotate?: boolean;
  view?: CameraView;
  language?: string;
  showCameraTools?: boolean;
}

export default function EyewearViewer({
  config,
  compact = false,
  environment = "studio",
  autoRotate = false,
  view = "perspective",
  language = "pt",
  showCameraTools = false,
}: Props) {
  const t = (key: string) => translate(key, language === "pt" ? "pt" : "en");
  const auth = useAuth();
  const [imageAttempt, retryImages] = useState(0);
  const { images, failed } = useStudioImages(imageAssetIds(config.artwork), auth?.sessionToken ?? undefined, imageAttempt);
  const host = useRef<HTMLDivElement>(null),
    live = useRef({ config, environment, autoRotate, images });
  live.current = { config, environment, autoRotate, images };
  const update = useRef<() => void>(() => {}),
    changeView = useRef<(v: CameraView) => void>(() => {});
  const keyboard = useRef<(key: string) => void>(() => {});
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
      "loading",
    ),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: compact,
        powerPreference: compact ? "low-power" : "high-performance",
      });
    } catch {
      setStatus("error");
      return;
    }
    setStatus("loading");
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, compact ? 1.25 : 1.75),
    );
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = !compact;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(34, 1, 1, 1800);
    const room = new RoomEnvironment(),
      pmrem = new THREE.PMREMGenerator(renderer),
      reflection = pmrem.fromScene(room, 0.04);
    scene.environment = reflection.texture;
    room.dispose();
    pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb4a48d, 1.5));
    const key = new THREE.DirectionalLight(0xfff7eb, 3);
    key.position.set(-80, 180, 180);
    key.castShadow = !compact;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {
      left: -180,
      right: 180,
      top: 180,
      bottom: -180,
      far: 650,
    });
    key.shadow.bias = -0.0003;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xddeaff, 1.2);
    fill.position.set(100, 40, -80);
    scene.add(fill);
    const groundGeometry = new THREE.PlaneGeometry(2000, 2000),
      groundMaterial = new THREE.ShadowMaterial({ opacity: 0.14 });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -34;
    ground.receiveShadow = true;
    if (!compact) scene.add(ground);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 130;
    controls.maxDistance = 750;
    controls.maxPolarAngle = Math.PI * 0.84;
    controls.target.set(0, -3, -48);
    controls.enabled = !compact;
    const surfaces = createMaterials();
    const artwork = createArtworkRenderer();
    let artworkKey = "";
    let lastImages: typeof images | undefined;
    let model: EyewearModel | undefined,
      currentKey = "",
      visible = true,
      running = true,
      frame = 0,
      currentView = view,
      needsRender = true;
    update.current = () => {
      needsRender = true;
      const c = live.current.config,
        nextKey = geometryKey(c);
      if (nextKey !== currentKey) {
        if (model) {
          artwork.dispose();
          scene.remove(model.group);
          model.dispose();
        }
        model = buildEyewear(c, surfaces.materials);
        scene.add(model.group);
        currentKey = nextKey;
        artworkKey = "";
      }
      const nextArtworkKey = JSON.stringify(c.artwork);
      if (artworkKey !== nextArtworkKey || lastImages !== live.current.images) {
        artwork.update(model!, c, live.current.images);
        artworkKey = nextArtworkKey;
        lastImages = live.current.images;
      }
      model!.setFold(c.templeOpen);
      surfaces.update(c, live.current.environment);
      scene.background = compact
        ? null
        : new THREE.Color(
            live.current.environment === "wooddark"
              ? "#262824"
              : live.current.environment === "sunlight"
                ? "#eee4cf"
                : "#eeeae3",
          );
    };
    changeView.current = (v) => {
      needsRender = true;
      currentView = v;
      controls.target.set(0, -3, v === "side" || v === "left-side" ? -68 : -48);
      const distance = 340 / Math.min(1, Math.max(0.55, camera.aspect));
      const direction =
        v === "front"
          ? new THREE.Vector3(0, 0.015, 1)
          : v === "side"
            ? new THREE.Vector3(1, 0.1, 0.02)
            : v === "left-side"
              ? new THREE.Vector3(-1, 0.1, 0.02)
            : new THREE.Vector3(0.6, 0.35, 1);
      camera.position
        .copy(controls.target)
        .addScaledVector(direction.normalize(), distance);
      controls.update();
    };
    const resize = () => {
      const w = container.clientWidth,
        h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      changeView.current(currentView);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      needsRender = true;
    });
    intersection.observe(container);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    keyboard.current = (key) => {
      needsRender = true;
      const offset = camera.position.clone().sub(controls.target),
        spherical = new THREE.Spherical().setFromVector3(offset);
      if (key === "ArrowLeft") spherical.theta -= 0.12;
      if (key === "ArrowRight") spherical.theta += 0.12;
      if (key === "ArrowUp") spherical.phi -= 0.12;
      if (key === "ArrowDown") spherical.phi += 0.12;
      if (key === "+" || key === "=") spherical.radius *= 0.9;
      if (key === "-") spherical.radius *= 1.1;
      spherical.phi = THREE.MathUtils.clamp(spherical.phi, 0.1, Math.PI * 0.84);
      spherical.radius = THREE.MathUtils.clamp(spherical.radius, 130, 750);
      camera.position
        .copy(controls.target)
        .add(new THREE.Vector3().setFromSpherical(spherical));
      controls.update();
    };
    const animate = () => {
      if (!running) return;
      frame = requestAnimationFrame(animate);
      if (visible && !document.hidden) {
        controls.autoRotate = live.current.autoRotate && !reducedMotion.matches;
        controls.autoRotateSpeed = 0.65;
        const moved = controls.update();
        if (needsRender || moved) {
          renderer.render(scene, camera);
          needsRender = false;
        }
      }
    };
    const lost = (event: Event) => {
      event.preventDefault();
      running = false;
      cancelAnimationFrame(frame);
      setStatus("error");
    };
    renderer.domElement.addEventListener("webglcontextlost", lost);
    update.current();
    resize();
    animate();
    setStatus("ready");
    return () => {
      running = false;
      cancelAnimationFrame(frame);
      update.current = () => {};
      changeView.current = () => {};
      observer.disconnect();
      intersection.disconnect();
      controls.dispose();
      artwork.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      model?.dispose();
      surfaces.dispose();
      groundGeometry.dispose();
      groundMaterial.dispose();
      reflection.dispose();
      key.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [compact, attempt]);
  useLayoutEffect(() => {
    update.current();
  }, [config, environment, images]);
  useEffect(() => {
    changeView.current(view);
  }, [view]);
  return (
    <div
      className="eyewear-viewport"
      style={{ width: "100%", height: "100%", position: "relative" }}
    >
      <div
        ref={host}
        role="img"
        tabIndex={compact ? -1 : 0}
        onKeyDown={(e) => {
          if (
            [
              "ArrowLeft",
              "ArrowRight",
              "ArrowUp",
              "ArrowDown",
              "+",
              "=",
              "-",
            ].includes(e.key)
          ) {
            e.preventDefault();
            keyboard.current(e.key);
          }
        }}
        aria-label={
          t("viewer-3d-model-of-your-customized-eyewear")
        }
        style={{ width: "100%", height: "100%" }}
      />
      {showCameraTools && !compact && status === "ready" && (
        <div className="studio-zoom-tools" role="group" aria-label={t("studio-redesign-camera-tools")}>
          <button type="button" aria-label={t("studio-redesign-zoom-out")} title={t("studio-redesign-zoom-out")} onClick={() => keyboard.current("-")}><Minus size={18} /></button>
          <button type="button" aria-label={t("studio-redesign-zoom-in")} title={t("studio-redesign-zoom-in")} onClick={() => keyboard.current("+")}><Plus size={18} /></button>
          <button type="button" aria-label={t("studio-redesign-reset")} title={t("studio-redesign-reset")} onClick={() => changeView.current(view)}><ScanLine size={17} /></button>
        </div>
      )}
      {status !== "ready" && (
        <div
          className="eyewear-status"
          role="status"
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeContent: "center",
            textAlign: "center",
            padding: 24,
          }}
        >
          {status === "loading" ? t("viewer-loading") : (
            <>
              <p>
                {t("viewer-unable-to-start-3d-check-that")}
              </p>
              <button onClick={() => setAttempt((n) => n + 1)}>
                {t("try-on-try-again")}
              </button>
            </>
          )}
        </div>
      )}
      {status === "ready" && failed.size > 0 && (
        <div role="status" style={{
          position: "absolute", left: 8, bottom: 8, maxWidth: "calc(100% - 16px)",
          padding: "6px 8px", background: "var(--card, #fff)", borderRadius: 6, fontSize: 12,
        }}>
          {t("studio-image-unavailable")}{" "}
          <button type="button" onClick={() => retryImages(n => n + 1)}>{t("try-on-try-again")}</button>
        </div>
      )}
    </div>
  );
}

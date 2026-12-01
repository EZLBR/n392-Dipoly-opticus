import { beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeConfig } from "../eyewear/config";

const calls = vi.hoisted(() => ({
  artwork: vi.fn(), clearArtwork: vi.fn(), disposeModel: vi.fn(), build: vi.fn(),
}));

vi.mock("three", async (original) => {
  const three = await original<typeof import("three")>();
  return {
    ...three,
    WebGLRenderer: class {
      domElement = document.createElement("canvas");
      setPixelRatio() {} setClearColor() {} render() {} dispose() {} forceContextLoss() {}
      setSize(width: number, height: number) { this.domElement.width = width; this.domElement.height = height; }
    },
    PMREMGenerator: class {
      fromScene() { return { texture: new three.Texture(), dispose() {} }; }
      dispose() {}
    },
  };
});
vi.mock("../eyewear/artwork-renderer", () => ({
  createArtworkRenderer: () => ({ update: calls.artwork, dispose: calls.clearArtwork }),
}));
vi.mock("../eyewear/geometry", async (original) => {
  const geometry = await original<typeof import("../eyewear/geometry")>();
  const { Group } = await import("three");
  return { ...geometry, buildEyewear: (...args: unknown[]) => {
    calls.build(...args);
    return { group: new Group(), setFold() {}, dispose: calls.disposeModel };
  } };
});

import { createTryOnScene } from "../eyewear/tryon-scene";

beforeEach(() => vi.clearAllMocks());

describe("configured model on the face", () => {
  it("passes the Studio artwork and private images to the same model renderer", () => {
    const scene = createTryOnScene();
    const config = normalizeConfig({ frontModel: "cateye", frameMaterial: "acetate" });
    const images = new Map([["private-asset", document.createElement("img")]]);
    scene.update(config, "studio", images);
    expect(calls.build).toHaveBeenCalledWith(config, expect.anything());
    expect(calls.artwork).toHaveBeenCalledWith(expect.objectContaining({ group: expect.anything() }), config, images);
    scene.dispose();
    expect(calls.clearArtwork).toHaveBeenCalled();
    expect(calls.disposeModel).toHaveBeenCalled();
  });

  it("reports a lost WebGL context so the viewport can offer a retry", () => {
    const scene = createTryOnScene();
    scene.canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    expect(() => scene.render(undefined, 640, 480)).toThrow(/context/i);
    scene.dispose();
  });
});

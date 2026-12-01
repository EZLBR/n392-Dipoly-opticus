import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AuthProvider } from "../contexts/AuthContext";
import { LanguageProvider } from "../contexts/LanguageContext";
import { CreatorStudioProvider } from "../contexts/CreatorStudioContext";
import ArtworkPanel from "../components/creator/ArtworkPanel";
import { SaveDesignModal } from "../components/creator/CreatorModals";
import { ANONYMOUS_STUDIO_OWNER, STUDIO_OWNER_KEY } from "../eyewear/storage";

let restoreDialog = () => {};
afterEach(() => { vi.restoreAllMocks(); restoreDialog(); localStorage.clear(); });
const mount = () => {
  localStorage.setItem("opticus_language", "pt");
  return render(<LanguageProvider><AuthProvider><CreatorStudioProvider><ArtworkPanel /></CreatorStudioProvider></AuthProvider></LanguageProvider>);
};

it("edits a text layer and persists the controls into the Studio draft", () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Adicionar texto" }));
  fireEvent.change(screen.getByLabelText("Texto"), { target: { value: "Meu nome" } });
  fireEvent.change(screen.getByLabelText("Região da armação"), { target: { value: "front-left" } });
  fireEvent.click(screen.getByText("Ajuste fino da posição"));
  fireEvent.change(screen.getByLabelText("Posição horizontal"), { target: { value: "0.4" } });
  fireEvent.change(screen.getByLabelText("Rotação"), { target: { value: "15" } });
  const draft = JSON.parse(localStorage.getItem("opticus_creator_draft")!);
  expect(draft.config.artwork.layers[0]).toMatchObject({ text: "Meu nome", zone: "front-left", x: 0.4, rotation: 15 });
  expect(screen.queryByRole("option", { name: /Lente/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Remover texto" }));
  expect(JSON.parse(localStorage.getItem("opticus_creator_draft")!).config.artwork.layers).toEqual([]);
});

it("positions only the selected text with pointer, keyboard and the center button", () => {
  const view = mount();
  fireEvent.click(screen.getByRole("button", { name: "Adicionar texto" }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar texto" }));
  fireEvent.change(screen.getByLabelText("Texto"), { target: { value: "Teste de posição" } });
  fireEvent.change(screen.getByLabelText("Região da armação"), { target: { value: "front-left" } });
  const pad = screen.getByRole("group", { name: "Posicionar arte" });
  const grid = view.container.querySelector<HTMLElement>(".studio-placement-grid")!;
  vi.spyOn(grid, "getBoundingClientRect").mockReturnValue(new DOMRect(20, 30, 200, 100));
  const artwork = () => JSON.parse(localStorage.getItem("opticus_creator_draft")!).config.artwork;
  fireEvent.pointerDown(pad, { pointerId: 1, button: 0, clientX: 120, clientY: 80 });
  fireEvent.pointerMove(pad, { pointerId: 1, clientX: 170, clientY: 55 });
  expect(artwork().layers[1]).toMatchObject({ x: 0, y: 0 });
  fireEvent.pointerUp(pad, { pointerId: 1, clientX: 170, clientY: 55 });
  expect(artwork().layers).toMatchObject([{ x: 0, y: 0 }, { x: -0.5, y: 0.5 }]);
  fireEvent.keyDown(pad, { key: "ArrowLeft" });
  expect(artwork().layers[1]).toMatchObject({ x: -0.48, y: 0.5 });

  fireEvent.pointerDown(pad, { pointerId: 2, button: 0, clientX: 120, clientY: 80 });
  fireEvent.pointerMove(pad, { pointerId: 2, clientX: 20, clientY: 130 });
  fireEvent.pointerCancel(pad, { pointerId: 2 });
  expect(artwork().layers[1]).toMatchObject({ x: -0.48, y: 0.5 });
  fireEvent.click(screen.getByRole("button", { name: "Centralizar" }));
  expect(artwork().layers[1]).toMatchObject({ text: "Teste de posição", zone: "front-left", x: 0, y: 0 });
});

it("centers a restored image without changing its crop, asset or rotation", () => {
  const original = {
    id: "image-layer", kind: "image", assetId: "421c683d-aada-4bc8-928d-5ff288460e0e",
    zone: "temple-right", x: 0.4, y: -0.6, size: 0.6, rotation: 9,
    crop: { x: 0.2, y: 0.2, width: 0.5, height: 0.5 },
  };
  localStorage.setItem(STUDIO_OWNER_KEY, ANONYMOUS_STUDIO_OWNER);
  localStorage.setItem("opticus_creator_draft", JSON.stringify({
    source: "new", config: { artwork: { version: 3, layers: [original] } },
  }));
  mount();
  const pad = screen.getByRole("group", { name: "Posicionar arte" });
  fireEvent.keyDown(pad, { key: "ArrowDown" });
  const savedLayer = () => JSON.parse(localStorage.getItem("opticus_creator_draft")!).config.artwork.layers[0];
  expect(savedLayer()).toEqual({ ...original, y: -0.62 });
  fireEvent.click(screen.getByRole("button", { name: "Centralizar" }));
  expect(savedLayer()).toEqual({ ...original, x: 0, y: 0 });
});

it("limits the editor to six text layers", () => {
  mount();
  for (let i = 0; i < 6; i++) fireEvent.click(screen.getByRole("button", { name: "Adicionar texto" }));
  expect(screen.getByRole("button", { name: "Adicionar texto" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Adicionar desenho" })).toBeDisabled();
  expect(JSON.parse(localStorage.getItem("opticus_creator_draft")!).config.artwork.layers).toHaveLength(6);
});

it("adds, undoes, redoes and removes a drawing through coordinate controls", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Adicionar texto" }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar desenho" }));
  fireEvent.change(screen.getByLabelText("Região da armação"), { target: { value: "front-left" } });
  fireEvent.change(screen.getByLabelText("Espessura do traço"), { target: { value: "9" } });
  fireEvent.click(screen.getByText("Traço por coordenadas"));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar traço reto" }));
  const artwork = () => JSON.parse(localStorage.getItem("opticus_creator_draft")!).config.artwork;
  expect(artwork()).toMatchObject({ version: 2, layers: [
    { text: "Seu nome" },
    { kind: "drawing", zone: "front-left", strokes: [{ width: 9, points: [[200, 500], [800, 500]] }] },
  ] });
  fireEvent.click(screen.getByRole("button", { name: "Desfazer traço" }));
  expect(artwork().layers[1].strokes).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: /Seu nome/ }));
  fireEvent.click(screen.getByRole("button", { name: /^02\s*Desenho$/ }));
  fireEvent.click(screen.getByRole("button", { name: "Refazer traço" }));
  expect(artwork().layers[1].strokes).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Remover desenho" }));
  expect(artwork()).toMatchObject({ version: 2, layers: [{ text: "Seu nome" }] });
});

it("does not allow saving a layer whose text is blank", () => {
  const original = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: function () { this.open = true; } });
  restoreDialog = () => original ? Object.defineProperty(HTMLDialogElement.prototype, "showModal", original) : Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  localStorage.setItem("opticus_language", "pt");
  render(<LanguageProvider><AuthProvider><CreatorStudioProvider>
    <ArtworkPanel /><SaveDesignModal isOpen={true} onClose={() => {}} onOpenDesigns={() => {}} />
  </CreatorStudioProvider></AuthProvider></LanguageProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Adicionar texto" }));
  fireEvent.change(screen.getByLabelText("Texto", { exact: true }), { target: { value: "" } });
  fireEvent.change(screen.getByLabelText("Nome do design"), { target: { value: "Minha criação" } });
  expect(screen.getByRole("button", { name: "Salvar design" })).toBeDisabled();
});

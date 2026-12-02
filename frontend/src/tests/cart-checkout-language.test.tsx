import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Cart from "../components/Cart";
import { LanguageProvider, useTranslation } from "../contexts/LanguageContext";

const checkoutCart = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const session = vi.hoisted(() => ({ publicId: "customer", role: "client" }));
vi.mock("../contexts/AuthContext", () => ({ useAuth: () => ({ session }) }));
vi.mock("../contexts/CartContext", () => ({
  useCart: () => ({ checkoutCart, refresh, cart: [{ id: "frame", quantity: 1, total: 159, customSpecs: {} }], subtotal: 159, status: "ready", saving: false }),
}));
vi.mock("../components/ThreePreview", () => ({ default: () => null }));

function LanguageControl() {
  const { setLanguage } = useTranslation();
  return <button onClick={() => setLanguage("pt")}>PT</button>;
}

beforeEach(() => {
  session.role = "client";
  checkoutCart.mockReset();
  refresh.mockReset().mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

it("shows the fulfillment instruction in English and Portuguese", () => {
  render(<LanguageProvider><LanguageControl /><Cart setView={vi.fn()} /></LanguageProvider>);
  expect(screen.getByText("Confirm delivery or pickup with the optician")).toBeInTheDocument();
  expect(screen.queryByText("cart-free-express")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "PT" }));
  expect(screen.getByText("Entrega ou retirada a combinar com a ótica")).toBeInTheDocument();
});

it("opens My orders only after the server confirms the simulated payment", async () => {
  const url = "http://localhost:5000/api/payments/simulated-checkout?billingId=existing";
  checkoutCart.mockResolvedValueOnce({ ok: true, isSimulated: true, checkoutUrl: url, billingId: "existing" });
  localStorage.setItem("opticus_token", "synthetic-test-token");
  let finishConfirmation!: (response: Response) => void;
  const confirmation = new Promise<Response>(resolve => { finishConfirmation = resolve; });
  vi.spyOn(globalThis, "fetch").mockImplementation(async input => (
    String(input) === url
      ? new Response("<p>Pix</p>", { headers: { "Content-Type": "text/html" } })
      : confirmation
  ));
  const setView = vi.fn();
  render(<LanguageProvider><Cart setView={setView} /></LanguageProvider>);
  fireEvent.click(screen.getByRole("button", { name: "PROCEED TO PIX PAYMENT" }));
  await screen.findByTitle("Your Pix billing");
  fireEvent.click(screen.getByRole("button", { name: "SIMULATE PIX PAYMENT" }));
  expect(setView).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
  finishConfirmation(new Response(null, { status: 204 }));
  await waitFor(() => expect(setView).toHaveBeenCalledWith("orders"));
  expect(refresh).toHaveBeenCalledOnce();
});

it("keeps the simulated checkout open when confirmation fails", async () => {
  const url = "http://localhost:5000/api/payments/simulated-checkout?billingId=existing";
  checkoutCart.mockResolvedValueOnce({ ok: true, isSimulated: true, checkoutUrl: url, billingId: "existing" });
  localStorage.setItem("opticus_token", "synthetic-test-token");
  vi.spyOn(globalThis, "fetch").mockImplementation(async input => (
    String(input) === url
      ? new Response("<p>Pix</p>", { headers: { "Content-Type": "text/html" } })
      : new Response(JSON.stringify({ type: "about:blank", title: "Service unavailable", status: 503 }), {
        status: 503, headers: { "Content-Type": "application/problem+json" },
      })
  ));
  const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
  const setView = vi.fn();
  render(<LanguageProvider><Cart setView={setView} /></LanguageProvider>);
  fireEvent.click(screen.getByRole("button", { name: "PROCEED TO PIX PAYMENT" }));
  await screen.findByTitle("Your Pix billing");
  fireEvent.click(screen.getByRole("button", { name: "SIMULATE PIX PAYMENT" }));
  await waitFor(() => expect(alert).toHaveBeenCalled());
  expect(setView).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
  expect(screen.getByTitle("Your Pix billing")).toBeInTheDocument();
});

it("shows confirmation to staff using the cart without opening the client-only orders page", async () => {
  session.role = "staff";
  const url = "http://localhost:5000/api/payments/simulated-checkout?billingId=existing";
  checkoutCart.mockResolvedValueOnce({ ok: true, isSimulated: true, checkoutUrl: url, billingId: "existing" });
  localStorage.setItem("opticus_token", "synthetic-test-token");
  vi.spyOn(globalThis, "fetch").mockImplementation(async input => (
    String(input) === url
      ? new Response("<p>Pix</p>", { headers: { "Content-Type": "text/html" } })
      : new Response(null, { status: 204 })
  ));
  const setView = vi.fn();
  render(<LanguageProvider><Cart setView={setView} /></LanguageProvider>);
  fireEvent.click(screen.getByRole("button", { name: "PROCEED TO PIX PAYMENT" }));
  await screen.findByTitle("Your Pix billing");
  fireEvent.click(screen.getByRole("button", { name: "SIMULATE PIX PAYMENT" }));
  expect(await screen.findByText("Test payment confirmed.")).toBeInTheDocument();
  expect(refresh).toHaveBeenCalledOnce();
  expect(setView).not.toHaveBeenCalled();
});

it("refreshes the same private checkout when the language changes", async () => {
  const url = "http://localhost:5000/api/payments/simulated-checkout?billingId=existing";
  checkoutCart.mockResolvedValueOnce({ ok: true, isSimulated: true, checkoutUrl: url, billingId: "existing" });
  localStorage.setItem("opticus_token", "synthetic-test-token");
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    expect(String(input)).toBe(url);
    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer synthetic-test-token");
    return new Response(`<p>${headers.get("Accept-Language")}</p>`, { headers: { "Content-Type": "text/html" } });
  });

  render(<LanguageProvider><LanguageControl /><Cart setView={vi.fn()} /></LanguageProvider>);
  fireEvent.click(screen.getByRole("button", { name: "PROCEED TO PIX PAYMENT" }));
  expect(await screen.findByTitle("Your Pix billing")).toHaveAttribute("srcdoc", "<p>en</p>");
  fireEvent.click(screen.getByRole("button", { name: "PT" }));
  await waitFor(() => expect(screen.getByTitle("Sua cobrança Pix")).toHaveAttribute("srcdoc", "<p>pt</p>"));
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(checkoutCart).toHaveBeenCalledTimes(1);
});

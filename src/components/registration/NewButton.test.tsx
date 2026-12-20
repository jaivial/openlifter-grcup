import React from "react";
import ReactDOM from "react-dom";
import { act, Simulate } from "react-dom/test-utils";
import { Provider } from "react-redux";
import configureMockStore from "redux-mock-store";
import NewButton from "./NewButton";
import { api } from "../../grcup/api";
import { ponerAlDia } from "../../grcup/tiempoReal";

jest.mock("../../grcup/api", () => ({ api: jest.fn().mockResolvedValue(undefined) }));
jest.mock("../../grcup/sync", () => ({
  getGrcup: () => ({ activo: true, competicion: { id: "c1" }, mesa: "Mesa de prueba" }),
}));
jest.mock("../../grcup/tiempoReal", () => ({ ponerAlDia: jest.fn() }));

it.each([true, false])("crea el atleta en el grupo esperado (alta rápida: %s)", async (rapido) => {
  jest.clearAllMocks();
  const div = document.createElement("div");
  document.body.appendChild(div);
  const store = configureMockStore()({
    language: "es",
    lifting: { day: 2, platform: 2, flight: "G" },
    meet: {
      grcupEtiquetaFlight: "grupo",
      grcupNumeracionFlight: "numeros",
      lengthDays: 2,
      platformsOnDays: [1, 2],
      divisions: [],
    },
  });
  act(() => {
    ReactDOM.render(
      <Provider store={store}>
        <NewButton rapido={rapido} />
      </Provider>,
      div,
    );
  });
  try {
    act(() => div.querySelector("button")!.click());
    const grupo = document.querySelector<HTMLSelectElement>("#alta-grupo");
    if (rapido) {
      expect(grupo).toBeNull();
      expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Grupo 7 · Día 2 · Tarima 2");
    } else {
      expect(grupo?.value).toBe("G");
      act(() => {
        grupo!.value = "H";
        Simulate.change(grupo!);
      });
    }
    const nombre = document.querySelector<HTMLInputElement>("#alta-nombre")!;
    act(() => {
      nombre.value = "Atleta de prueba";
      Simulate.change(nombre);
    });
    await act(async () => {
      Simulate.submit(nombre.form!);
    });
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith(
      "POST",
      "/api/admin/competiciones/c1/openlifter/entradas?mesa=Mesa%20de%20prueba",
      expect.objectContaining({ name: "Atleta de prueba", day: 2, platform: 2, flight: rapido ? "G" : "H" }),
    );
    expect(ponerAlDia).toHaveBeenCalledTimes(1);
  } finally {
    act(() => {
      ReactDOM.unmountComponentAtNode(div);
    });
    div.remove();
  }
});

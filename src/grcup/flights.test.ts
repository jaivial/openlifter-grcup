import { nombreFlights, textoFlight, valorFlight } from "./flights";
import { MeetState } from "../types/stateTypes";

const meet = (x: Partial<MeetState>) => x as MeetState;

describe("nombres de los flights", () => {
  it("por defecto: Flight con letras", () => {
    const n = nombreFlights(meet({}));
    expect(n).toEqual({ etiqueta: "flight", numeracion: "letras" });
    expect(valorFlight("C", n, "en")).toBe("C");
    expect(textoFlight("C", n, "es")).toBe("Flight C");
  });
  it("Grupo con números enteros: A = 1, N = 14", () => {
    const n = nombreFlights(meet({ grcupEtiquetaFlight: "grupo", grcupNumeracionFlight: "numeros" }));
    expect(valorFlight("A", n, "es")).toBe("1");
    expect(valorFlight("N", n, "es")).toBe("14");
    expect(textoFlight("I", n, "es")).toBe("Grupo 9");
    expect(textoFlight("I", n, "en")).toBe("Grupo 9");
  });
});

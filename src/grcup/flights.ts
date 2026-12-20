// vim: set ts=2 sts=2 sw=2 et:
//
// GR Cup fork: how the desk names its flights. The entries always keep OpenLifter's letter (A–P): this only changes
// what is shown — «Flight C» or «Grupo C», and letters (A, B…) or whole numbers (1, 2…; A = 1). Set on the server
// (PUT …/openlifter/meet/flights) from Meet Setup; every open desk gets it through …/cambios.

import { getString, localizeFlight } from "../logic/strings";
import { Flight, Language } from "../types/dataTypes";
import { MeetState } from "../types/stateTypes";

export type EtiquetaFlight = "flight" | "grupo";
export type NumeracionFlight = "letras" | "numeros";
export type NombreFlights = { etiqueta: EtiquetaFlight; numeracion: NumeracionFlight };

export const nombreFlights = (meet: MeetState): NombreFlights => ({
  etiqueta: meet.grcupEtiquetaFlight === "grupo" ? "grupo" : "flight",
  numeracion: meet.grcupNumeracionFlight === "numeros" ? "numeros" : "letras",
});

// The flight alone: «C» or «3».
export const valorFlight = (flight: Flight, n: NombreFlights, language: Language): string =>
  n.numeracion === "numeros" ? String(flight.charCodeAt(0) - 64) : localizeFlight(flight, language);

// The word for a flight: «Flight» (OpenLifter's own translation) or «Grupo».
export const palabraFlight = (n: NombreFlights, language: Language): string => {
  if (n.etiqueta === "grupo") return "Grupo"; // the word the meet uses, whatever the language
  return language === "es" ? "Flight" : getString("registration.flight-label", language);
};

// The flight with its word: «Flight C», «Grupo 3».
export const textoFlight = (flight: Flight, n: NombreFlights, language: Language): string => {
  if (n.etiqueta === "grupo" || language === "es")
    return palabraFlight(n, language) + " " + valorFlight(flight, n, language);
  return getString("lifting.footer-flight-template", language).replace("{flight}", valorFlight(flight, n, language));
};

// vim: set ts=2 sts=2 sw=2 et:
//
// GR Cup fork: Meet Setup card to name the flights «Flight» or «Grupo», with letters or whole numbers. Saved on the
// server (every desk of the meet follows it); the entries keep their letter, so no attempt or result changes.

import React from "react";
import { connect } from "react-redux";
import Form from "react-bootstrap/Form";
import FormGroup from "react-bootstrap/FormGroup";

import { updateMeet } from "../../actions/meetSetupActions";
import { api } from "../../grcup/api";
import { getGrcup } from "../../grcup/sync";
import { NombreFlights, nombreFlights } from "../../grcup/flights";
import { GlobalState } from "../../types/stateTypes";
import { Language } from "../../types/dataTypes";

interface StateProps {
  nombres: NombreFlights;
  language: Language;
}
interface DispatchProps {
  aplicar: (n: NombreFlights) => void;
}
type Props = StateProps & DispatchProps;

const GrcupFlights = (props: Props) => {
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const es = props.language === "es";
  const guardar = async (n: NombreFlights) => {
    setError("");
    const g = getGrcup();
    if (!g.competicion || !g.mesa) {
      props.aplicar(n); // without a GR Cup meet: only this browser
      return;
    }
    setGuardando(true);
    try {
      const r = await api<NombreFlights>(
        "PUT",
        `/api/admin/competiciones/${g.competicion.id}/openlifter/meet/flights?mesa=${encodeURIComponent(g.mesa)}`,
        n,
      );
      const actual = getGrcup();
      if (actual.mesa === g.mesa && actual.competicion?.id === g.competicion.id) props.aplicar(r);
    } catch (e) {
      setError(es ? "No se pudo guardar en GR Cup. Inténtalo de nuevo." : "Could not save it in GR Cup. Try again.");
    } finally {
      setGuardando(false);
    }
  };
  return (
    <fieldset disabled={guardando}>
      <Form.Row>
        <FormGroup className="col-md-6" controlId="grcup-flight-label">
          <Form.Label>{es ? "Nombre en el selector" : "Name in the selector"}</Form.Label>
          <Form.Control
            as="select"
            className="custom-select"
            value={props.nombres.etiqueta}
            onChange={(e) =>
              void guardar({ ...props.nombres, etiqueta: e.currentTarget.value === "grupo" ? "grupo" : "flight" })
            }
          >
            <option value="flight">Flight</option>
            <option value="grupo">Grupo</option>
          </Form.Control>
        </FormGroup>
        <FormGroup className="col-md-6" controlId="grcup-flight-numbering">
          <Form.Label>{es ? "Numeración" : "Numbering"}</Form.Label>
          <Form.Control
            as="select"
            className="custom-select"
            value={props.nombres.numeracion}
            onChange={(e) =>
              void guardar({ ...props.nombres, numeracion: e.currentTarget.value === "numeros" ? "numeros" : "letras" })
            }
          >
            <option value="letras">{es ? "Letras (A, B, C…)" : "Letters (A, B, C…)"}</option>
            <option value="numeros">{es ? "Números enteros (1, 2, 3…)" : "Whole numbers (1, 2, 3…)"}</option>
          </Form.Control>
        </FormGroup>
      </Form.Row>
      {error ? (
        <p role="alert" className="text-danger mb-0">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
};

const mapStateToProps = (state: GlobalState): StateProps => ({
  nombres: nombreFlights(state.meet),
  language: state.language,
});

const mapDispatchToProps = (dispatch: any): DispatchProps => ({
  aplicar: (n: NombreFlights) =>
    dispatch(updateMeet({ grcupEtiquetaFlight: n.etiqueta, grcupNumeracionFlight: n.numeracion })),
});

export default connect(mapStateToProps, mapDispatchToProps)(GrcupFlights);

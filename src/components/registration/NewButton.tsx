// vim: set ts=2 sts=2 sw=2 et:
//
// This file is part of OpenLifter, simple Powerlifting meet software.
// Copyright (C) 2019 The OpenPowerlifting Project.
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as
// published by the Free Software Foundation, either version 3 of the
// License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.
import React from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Modal from "react-bootstrap/Modal";

import { newRegistration } from "../../actions/registrationActions";
import { api } from "../../grcup/api";
import { nombreFlights, palabraFlight, textoFlight, valorFlight } from "../../grcup/flights";
import { getGrcup } from "../../grcup/sync";
import { ponerAlDia } from "../../grcup/tiempoReal";
import { assertFlight, assertSex } from "../../types/utils";
import { Entry, Flight, Sex } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

type Grupo = Pick<Entry, "day" | "platform" | "flight">;
const flights: Flight[] = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P"];

function AltaAtleta({ inicial, grupoFijo, cerrar }: { inicial: Grupo; grupoFijo: boolean; cerrar: () => void }) {
  const meet = useSelector((s: GlobalState) => s.meet);
  const language = useSelector((s: GlobalState) => s.language);
  const dispatch = useDispatch();
  const es = language === "es";
  const nombres = nombreFlights(meet);
  const [grupo, setGrupo] = React.useState(inicial);
  const [name, setName] = React.useState("");
  const [sex, setSex] = React.useState<Sex>("M");
  const [team, setTeam] = React.useState("");
  const [division, setDivision] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const [error, setError] = React.useState("");

  async function guardar(event: React.FormEvent) {
    event.preventDefault();
    if (guardando) return;
    if (!name.trim()) {
      setError(es ? "Escribe el nombre del atleta." : "Enter the lifter's name.");
      return;
    }
    const entrada: Partial<Entry> = {
      ...grupo,
      name: name.trim(),
      sex,
      team: team.trim(),
      events: ["SBD"],
      equipment: "Sleeves",
      divisions: division ? [division] : [],
    };
    setError("");
    setGuardando(true);
    try {
      const g = getGrcup();
      if (g.activo && g.competicion && g.mesa) {
        await api(
          "POST",
          `/api/admin/competiciones/${g.competicion.id}/openlifter/entradas?mesa=${encodeURIComponent(g.mesa)}`,
          entrada,
        );
        // Same incremental read used by the SSE listener. Other desks receive openlifter.mesa from the server.
        void ponerAlDia();
      } else {
        dispatch(newRegistration(entrada));
      }
      cerrar();
    } catch (e) {
      setError(e instanceof Error ? e.message : es ? "No se pudo añadir al atleta." : "Could not add the lifter.");
      setGuardando(false);
    }
  }

  return (
    <Modal
      show
      onHide={guardando ? undefined : cerrar}
      backdrop={guardando ? "static" : true}
      keyboard={!guardando}
      aria-labelledby="alta-atleta-titulo"
    >
      <Form onSubmit={guardar}>
        <Modal.Header closeButton={!guardando}>
          <Modal.Title id="alta-atleta-titulo">{es ? "Añadir atleta" : "Add lifter"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <fieldset disabled={guardando}>
            {grupoFijo ? (
              <p>
                {textoFlight(grupo.flight, nombres, language)} · {es ? "Día" : "Day"} {grupo.day} ·{" "}
                {es ? "Tarima" : "Platform"} {grupo.platform}
              </p>
            ) : (
              <Form.Row>
                <Form.Group className="col" controlId="alta-dia">
                  <Form.Label>{es ? "Día" : "Day"}</Form.Label>
                  <Form.Control
                    as="select"
                    value={grupo.day}
                    onChange={(e) => {
                      const day = Number(e.currentTarget.value);
                      setGrupo({
                        ...grupo,
                        day,
                        platform: Math.min(grupo.platform, meet.platformsOnDays[day - 1] || 1),
                      });
                    }}
                  >
                    {Array.from({ length: meet.lengthDays }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </Form.Control>
                </Form.Group>
                <Form.Group className="col" controlId="alta-tarima">
                  <Form.Label>{es ? "Tarima" : "Platform"}</Form.Label>
                  <Form.Control
                    as="select"
                    value={grupo.platform}
                    onChange={(e) => setGrupo({ ...grupo, platform: Number(e.currentTarget.value) })}
                  >
                    {Array.from({ length: meet.platformsOnDays[grupo.day - 1] || 1 }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </Form.Control>
                </Form.Group>
                <Form.Group className="col" controlId="alta-grupo">
                  <Form.Label>{palabraFlight(nombres, language)}</Form.Label>
                  <Form.Control
                    as="select"
                    value={grupo.flight}
                    onChange={(e) => {
                      const flight = e.currentTarget.value;
                      if (assertFlight(flight)) setGrupo({ ...grupo, flight });
                    }}
                  >
                    {flights.map((flight) => (
                      <option key={flight} value={flight}>
                        {valorFlight(flight, nombres, language)}
                      </option>
                    ))}
                  </Form.Control>
                </Form.Group>
              </Form.Row>
            )}
            <Form.Group controlId="alta-nombre">
              <Form.Label>{es ? "Nombre y apellidos" : "Full name"}</Form.Label>
              <Form.Control
                autoFocus
                required
                maxLength={200}
                value={name}
                onChange={(e) => setName(e.currentTarget.value)}
              />
            </Form.Group>
            <Form.Group controlId="alta-sexo">
              <Form.Label>{es ? "Sexo" : "Sex"}</Form.Label>
              <Form.Control
                as="select"
                value={sex}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  if (assertSex(value)) setSex(value);
                }}
              >
                <option value="M">{es ? "Masculino" : "Men"}</option>
                <option value="F">{es ? "Femenino" : "Women"}</option>
                <option value="Mx">{es ? "Mixto" : "Mixed"}</option>
              </Form.Control>
            </Form.Group>
            <Form.Group controlId="alta-club">
              <Form.Label>{es ? "Club" : "Team"}</Form.Label>
              <Form.Control maxLength={200} value={team} onChange={(e) => setTeam(e.currentTarget.value)} />
            </Form.Group>
            {meet.divisions.length > 0 && (
              <Form.Group controlId="alta-division">
                <Form.Label>{es ? "División" : "Division"}</Form.Label>
                <Form.Control as="select" value={division} onChange={(e) => setDivision(e.currentTarget.value)}>
                  <option value="">{es ? "Sin asignar" : "Unassigned"}</option>
                  {meet.divisions.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </Form.Control>
              </Form.Group>
            )}
          </fieldset>
          {error && (
            <p role="alert" className="text-danger mb-0">
              {error}
            </p>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" disabled={guardando} onClick={cerrar}>
            {es ? "Cancelar" : "Cancel"}
          </Button>
          <Button type="submit" disabled={guardando}>
            {guardando ? (es ? "Guardando…" : "Saving…") : es ? "Añadir atleta" : "Add lifter"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

export default function NewButton({ rapido = false }: { rapido?: boolean }) {
  const { day, platform, flight } = useSelector((s: GlobalState) => s.lifting);
  const es = useSelector((s: GlobalState) => s.language === "es");
  const [grupo, setGrupo] = React.useState<Grupo | null>(null);
  return (
    <>
      <Button
        className="mt-2"
        onClick={() => setGrupo({ day, platform, flight })}
        variant="primary"
        size={rapido ? "sm" : "lg"}
        block={!rapido}
      >
        {es ? "Añadir atleta" : "Add lifter"}
      </Button>
      {grupo && <AltaAtleta inicial={grupo} grupoFijo={rapido} cerrar={() => setGrupo(null)} />}
    </>
  );
}

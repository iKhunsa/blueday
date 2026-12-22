"use client";

import { useEffect, useState, type FormEvent } from "react";

const RUTA = "/api/arbol/entrar";

/** Pide la clave compartida; la primera vez, la crea. */
export default function Entrada({ alEntrar }: { alEntrar: () => void }) {
  const [configurado, setConfigurado] = useState(true);
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    fetch(RUTA)
      .then((r) => r.json())
      .then((d) => setConfigurado(d.configurado))
      .catch(() => setError("No se pudo conectar. Recarga la página."));
  }, []);

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    setEnviando(true);
    setError("");
    const respuesta = await fetch(RUTA, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clave }),
    }).catch(() => null);
    setEnviando(false);
    if (respuesta?.ok) alEntrar();
    else if (respuesta?.status === 429) setError("Demasiados intentos. Espera 15 minutos.");
    else setError(respuesta?.status === 401 ? "Esa no es la clave." : "No se pudo entrar. Prueba otra vez.");
  };

  return (
    <form onSubmit={enviar} className="mx-auto flex w-full max-w-xs flex-col gap-3 pt-24 text-center">
      <label htmlFor="clave" className="font-frase text-2xl italic">
        {configurado ? "La clave de nuestro árbol" : "Inventen la clave de su árbol"}
      </label>
      {!configurado && (
        <p className="text-sm text-[var(--texto-suave)]">Mínimo 6 caracteres. Se pide una vez en cada dispositivo.</p>
      )}
      <input
        id="clave"
        type="password"
        autoComplete={configurado ? "current-password" : "new-password"}
        minLength={6}
        maxLength={100}
        required
        value={clave}
        onChange={(e) => setClave(e.target.value)}
        className="min-h-11 rounded-full border border-white/25 bg-[#04102a]/70 px-5 text-center outline-none focus-visible:border-white/70"
      />
      <button type="submit" disabled={enviando} className="boton-arbol">
        {enviando ? "Entrando…" : "Entrar"}
      </button>
      <p role="alert" className="min-h-5 text-sm text-[#ffb4bb]">{error}</p>
    </form>
  );
}

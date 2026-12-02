import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  GraduationCap, Lock, LogOut, X, Loader2, CheckCircle2, AlertCircle,
  RefreshCw, Download, Search, BarChart3, MessageSquare, Users, Star, Trophy,
} from "lucide-react";

/* ───────── Supabase ───────── */
console.log("URL:", import.meta.env.VITE_SUPABASE_URL);
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);
const TABLA = "evaluaciones_docentes";

/* ───────── Cuestionario ───────── */
const SECCIONES = [
  { titulo: "Dominio del tema y planeación", preguntas: [
    ["q1", "El docente demuestra dominio del tema que imparte."],
    ["q2", "Presentó los criterios de evaluación al inicio del curso."],
    ["q3", "La clase tiene estructura y aprovecha bien el tiempo."],
    ["q4", "Utiliza ejemplos prácticos para explicar los temas."],
  ]},
  { titulo: "Metodología y claridad", preguntas: [
    ["q5", "Explica con claridad los contenidos."],
    ["q6", "Emplea recursos didácticos variados."],
    ["q7", "Adapta su explicación cuando un tema resulta difícil."],
    ["q8", "Fomenta el pensamiento crítico."],
  ]},
  { titulo: "Interacción y ambiente", preguntas: [
    ["q9", "Promueve la participación activa del grupo."],
    ["q10", "Resuelve las dudas de manera respetuosa."],
    ["q11", "Genera un ambiente de inclusión y confianza."],
    ["q12", "Es puntual al iniciar y terminar la clase."],
  ]},
  { titulo: "Evaluación y retroalimentación", preguntas: [
    ["q13", "Los exámenes son congruentes con los temas vistos."],
    ["q14", "Evalúa de forma justa, según los criterios acordados."],
    ["q15", "Entrega calificaciones y retroalimentación a tiempo."],
  ]},
];
const PREGUNTAS = SECCIONES.flatMap((s) => s.preguntas);
const ESCALA = ["Totalmente en desacuerdo", "En desacuerdo", "Neutral", "De acuerdo", "Totalmente de acuerdo"];

/* ───────── Utilidades ───────── */
const prom = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function moda(valores) {
  const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  valores.forEach((v) => { if (c[v] !== undefined) c[v]++; });
  let mejor = 1;
  for (let k = 2; k <= 5; k++) if (c[k] > c[mejor]) mejor = k;
  return { valor: valores.length ? mejor : null, frecuencia: c[mejor], conteo: c };
}

const PALABRAS_VACIAS = new Set(`a al algo algun alguna algunas alguno algunos ante antes aqui asi aun aunque bien cada casi como con contra cual cuales cuando cuanto de del desde donde dos el ella ellas ello ellos en entre era eran es esa esas ese eso esos esta estaba estan estar estas este esto estos fue fueron ha habia han hasta hay la las le les lo los mas me mi mis mucho muchos muy nada ni no nos nosotros nuestra nuestro o os otra otras otro otros para pero poco por porque que quien se sea ser si sido sin sobre solo son su sus tambien tan tanto te tiene tienen todo todos tu tus un una unas uno unos usted y ya yo puede pueden podria podrian seria sido siendo hace hacen hacer tener tengo tenemos creo cosas cosa forma manera parte veces vez mejor`.split(/\s+/));

function contarTerminos(textos, limite = 15) {
  const mapa = new Map();
  textos.forEach((t) => {
    (t || "").toLowerCase().replace(/[^\p{L}\s]/gu, " ").split(/\s+/).forEach((w) => {
      const k = norm(w);
      if (k.length < 3 || PALABRAS_VACIAS.has(k)) return;
      const e = mapa.get(k) || { palabra: w, n: 0 };
      e.n++; mapa.set(k, e);
    });
  });
  return [...mapa.values()].sort((a, b) => b.n - a.n).slice(0, limite);
}

function exportarCSV(filas) {
  const cab = ["id", "fecha", "asignatura", "docente", "carrera_grupo", ...PREGUNTAS.map(([k]) => k), "promedio", "comentario_positivo", "comentario_sugerencia"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lineas = filas.map((f) => [f.id, f.created_at, f.asignatura, f.docente, f.carrera_grupo,
    ...PREGUNTAS.map(([k]) => f.respuestas?.[k] ?? ""), f.promedio_individual, f.comentario_positivo, f.comentario_sugerencia].map(esc).join(","));
  const blob = new Blob(["\uFEFF" + [cab.join(","), ...lineas].join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `evaluaciones_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ───────── App ───────── */
export default function App() {
  const [session, setSession] = useState(null);
  const [cargandoSesion, setCargandoSesion] = useState(true);
  const [modal, setModal] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setCargandoSesion(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-teal-700" />
            <span className="font-semibold">Evaluación del Desempeño Docente</span>
          </div>
          {session ? (
            <button onClick={() => supabase.auth.signOut()} className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-stone-600 hover:bg-stone-100">
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </button>
          ) : (
            <button onClick={() => setModal(true)} className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-stone-400 hover:text-stone-600">
              <Lock className="h-3.5 w-3.5" /> Acceso Admin
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {cargandoSesion ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-teal-700" /></div>
        ) : session ? <Panel /> : <Formulario />}
      </main>

      {modal && !session && <LoginModal onClose={() => setModal(false)} />}
    </div>
  );
}

/* ───────── Login ───────── */
function LoginModal({ onClose }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const entrar = async () => {
    setCargando(true); setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setCargando(false);
    if (error) setError("Correo o contraseña incorrectos.");
    else onClose();
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Acceso administrador</h2>
          <button onClick={onClose} aria-label="Cerrar"><X className="h-5 w-5 text-stone-400" /></button>
        </div>
        <div className="space-y-3">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo"
            className="w-full rounded-md border border-stone-300 px-3 py-2 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña"
            onKeyDown={(e) => e.key === "Enter" && email && password && entrar()}
            className="w-full rounded-md border border-stone-300 px-3 py-2 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600" />
          {error && <p className="flex items-center gap-1.5 text-sm text-red-600"><AlertCircle className="h-4 w-4" />{error}</p>}
          <button onClick={entrar} disabled={cargando || !email || !password}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-teal-700 py-2 font-medium text-white hover:bg-teal-800 disabled:opacity-50">
            {cargando && <Loader2 className="h-4 w-4 animate-spin" />} Iniciar sesión
          </button>
        </div>
      </div>
    </div>
  );
}

/* ───────── Formulario de estudiantes ───────── */
function Formulario() {
  const vacio = { asignatura: "", docente: "", carrera_grupo: "", respuestas: {}, positivo: "", sugerencia: "" };
  const [f, setF] = useState(vacio);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);

  const contestadas = Object.keys(f.respuestas).length;
  const datosOk = f.asignatura.trim() && f.docente.trim() && f.carrera_grupo.trim();
  const completas = (datosOk ? 3 : [f.asignatura, f.docente, f.carrera_grupo].filter((x) => x.trim()).length) + contestadas;
  const progreso = Math.round((completas / 18) * 100);
  const puedeEnviar = datosOk && contestadas === 15;

  const enviar = async () => {
    setEnviando(true); setError("");
    const valores = PREGUNTAS.map(([k]) => f.respuestas[k]);
    const { error } = await supabase.from(TABLA).insert([{
      asignatura: f.asignatura.trim(),
      docente: f.docente.trim(),
      carrera_grupo: f.carrera_grupo.trim(),
      respuestas: f.respuestas,
      promedio_individual: Number(prom(valores).toFixed(2)),
      comentario_positivo: f.positivo.trim() || null,
      comentario_sugerencia: f.sugerencia.trim() || null,
    }]);
    setEnviando(false);
    if (error) setError("No se pudo enviar tu evaluación. Revisa tu conexión e inténtalo de nuevo.");
    else setListo(true);
  };

  if (listo) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-stone-200 bg-white p-8 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-teal-600" />
        <h2 className="mt-4 text-xl font-semibold">¡Gracias por tu evaluación!</h2>
        <p className="mt-2 text-stone-600">Tus respuestas se enviaron de forma anónima.</p>
        <button onClick={() => { setF(vacio); setListo(false); }}
          className="mt-6 rounded-md bg-teal-700 px-5 py-2 font-medium text-white hover:bg-teal-800">Evaluar otra materia</button>
      </div>
    );
  }

  const campo = "w-full rounded-md border border-stone-300 bg-white px-3 py-2 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600";

  return (
    <div className="space-y-6">
      <div className="sticky top-14.25 z-10 rounded-lg border border-stone-200 bg-white p-3">
        <div className="mb-1 flex justify-between text-sm"><span>Progreso</span><span className="font-medium">{progreso}%</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full bg-teal-600 transition-all" style={{ width: `${progreso}%` }} />
        </div>
      </div>

      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="mb-1 text-lg font-semibold">Datos generales</h2>
        <p className="mb-4 text-sm text-stone-500">Tu evaluación es anónima. Todos los campos son obligatorios.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-sm">Asignatura
            <input className={campo + " mt-1"} value={f.asignatura} onChange={(e) => setF({ ...f, asignatura: e.target.value })} />
          </label>
          <label className="text-sm">Docente a evaluar
            <input className={campo + " mt-1"} value={f.docente} onChange={(e) => setF({ ...f, docente: e.target.value })} />
          </label>
          <label className="text-sm">Carrera / Grupo
            <input className={campo + " mt-1"} value={f.carrera_grupo} onChange={(e) => setF({ ...f, carrera_grupo: e.target.value })} />
          </label>
        </div>
      </section>

      {SECCIONES.map((s) => (
        <section key={s.titulo} className="rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="mb-1 text-lg font-semibold">{s.titulo}</h2>
          <p className="mb-4 text-sm text-stone-500">1 = Totalmente en desacuerdo · 5 = Totalmente de acuerdo</p>
          <div className="space-y-5">
            {s.preguntas.map(([k, texto]) => (
              <div key={k}>
                <p className="mb-2 text-sm font-medium">{texto}</p>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" title={ESCALA[n - 1]} onClick={() => setF({ ...f, respuestas: { ...f.respuestas, [k]: n } })}
                      className={`h-10 flex-1 rounded-md border text-sm font-medium transition ${f.respuestas[k] === n
                        ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 hover:border-teal-500 hover:bg-teal-50"}`}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-semibold">Comentarios (opcionales)</h2>
        <label className="text-sm font-medium">¿Qué aspectos positivos destacas de la forma de enseñar del docente?
          <textarea rows={3} maxLength={2000} className={campo + " mt-1 font-normal"} value={f.positivo} onChange={(e) => setF({ ...f, positivo: e.target.value })} />
        </label>
        <label className="mt-4 block text-sm font-medium">¿Qué sugerencias harías para mejorar la dinámica o impartición de la clase?
          <textarea rows={3} maxLength={2000} className={campo + " mt-1 font-normal"} value={f.sugerencia} onChange={(e) => setF({ ...f, sugerencia: e.target.value })} />
        </label>
      </section>

      {error && <p className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4" />{error}</p>}
      <button onClick={enviar} disabled={!puedeEnviar || enviando}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 py-3 font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">
        {enviando && <Loader2 className="h-5 w-5 animate-spin" />}
        {enviando ? "Enviando…" : puedeEnviar ? "Enviar evaluación" : `Faltan ${18 - completas} campos obligatorios`}
      </button>
    </div>
  );
}

/* ───────── Panel administrativo ───────── */
function Panel() {
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [docente, setDocente] = useState("");
  const [asignatura, setAsignatura] = useState("");
  const [busqueda, setBusqueda] = useState("");

  const cargar = async () => {
    setCargando(true); setError("");
    const { data, error } = await supabase.from(TABLA).select("*").order("created_at", { ascending: false });
    if (error) setError("No se pudieron cargar los datos: " + error.message);
    else setDatos(data || []);
    setCargando(false);
  };
  useEffect(() => { cargar(); }, []);

  const docentes = useMemo(() => [...new Set(datos.map((d) => d.docente))].sort(), [datos]);
  const asignaturas = useMemo(() => [...new Set(datos.filter((d) => !docente || d.docente === docente).map((d) => d.asignatura))].sort(), [datos, docente]);
  const filtrados = useMemo(() => datos.filter((d) => (!docente || d.docente === docente) && (!asignatura || d.asignatura === asignatura)), [datos, docente, asignatura]);

  const todas = useMemo(() => filtrados.flatMap((d) => PREGUNTAS.map(([k]) => d.respuestas?.[k]).filter(Boolean)), [filtrados]);
  const global = useMemo(() => moda(todas), [todas]);
  const promedioGeneral = prom(filtrados.map((d) => Number(d.promedio_individual)));

  const porPregunta = useMemo(() => PREGUNTAS.map(([k, texto]) => {
    const v = filtrados.map((d) => d.respuestas?.[k]).filter(Boolean);
    const m = moda(v);
    return { k, texto, moda: m.valor, frecuencia: m.frecuencia, promedio: prom(v), n: v.length };
  }), [filtrados]);

  const positivos = useMemo(() => contarTerminos(filtrados.map((d) => d.comentario_positivo)), [filtrados]);
  const sugerencias = useMemo(() => contarTerminos(filtrados.map((d) => d.comentario_sugerencia)), [filtrados]);

  const comentarios = useMemo(() => {
    const q = norm(busqueda.trim());
    return filtrados.filter((d) => d.comentario_positivo || d.comentario_sugerencia)
      .filter((d) => !q || norm(`${d.comentario_positivo || ""} ${d.comentario_sugerencia || ""}`).includes(q));
  }, [filtrados, busqueda]);

  const sel = "rounded-md border border-stone-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <select className={sel} value={docente} onChange={(e) => { setDocente(e.target.value); setAsignatura(""); }}>
          <option value="">Todos los docentes</option>
          {docentes.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select className={sel} value={asignatura} onChange={(e) => setAsignatura(e.target.value)}>
          <option value="">Todas las asignaturas</option>
          {asignaturas.map((a) => <option key={a}>{a}</option>)}
        </select>
        <div className="ml-auto flex gap-2">
          <button onClick={cargar} className="flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm hover:bg-stone-100">
            <RefreshCw className={`h-4 w-4 ${cargando ? "animate-spin" : ""}`} /> Actualizar
          </button>
          <button onClick={() => exportarCSV(filtrados)} disabled={!filtrados.length}
            className="flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-2 text-sm text-white hover:bg-teal-800 disabled:opacity-50">
            <Download className="h-4 w-4" /> Exportar CSV
          </button>
        </div>
      </div>

      {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {cargando && !datos.length ? (
        <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-teal-700" /></div>
      ) : !filtrados.length ? (
        <p className="rounded-xl border border-dashed border-stone-300 p-10 text-center text-stone-500">No hay evaluaciones para esta selección.</p>
      ) : (<>
        <div className="grid gap-4 sm:grid-cols-3">
          <Kpi icono={Users} titulo="Evaluaciones recibidas" valor={filtrados.length} />
          <Kpi icono={Trophy} titulo="Calificación más dejada" valor={global.valor}
            nota={`${global.frecuencia} veces · ${((global.frecuencia / todas.length) * 100).toFixed(1)}%`} />
          <Kpi icono={Star} titulo="Promedio general" valor={promedioGeneral.toFixed(2)} nota="de 5.00" />
        </div>

        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><BarChart3 className="h-5 w-5 text-teal-700" />Distribución de calificaciones</h2>
          <div className="flex h-48 items-end gap-3">
            {[1, 2, 3, 4, 5].map((n) => {
              const pct = (global.conteo[n] / todas.length) * 100;
              return (
                <div key={n} className="flex h-full flex-1 flex-col items-center justify-end">
                  <span className="mb-1 text-xs font-medium">{pct.toFixed(1)}%</span>
                  <div className="w-full rounded-t bg-teal-600" style={{ height: `${Math.max(pct, 1) * 1.6}%` }} />
                  <span className="mt-1 text-sm">{n}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="overflow-x-auto rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold">Detalle por pregunta</h2>
          <table className="w-full min-w-150 text-sm">
            <thead><tr className="border-b text-left text-stone-500">
              <th className="py-2 pr-2 font-medium">Pregunta</th>
              <th className="px-2 font-medium">Respuesta más popular</th>
              <th className="px-2 font-medium">Promedio</th>
            </tr></thead>
            <tbody>
              {porPregunta.map((p) => (
                <tr key={p.k} className="border-b border-stone-100">
                  <td className="py-2 pr-2">{p.texto}</td>
                  <td className="px-2">{p.moda} <span className="text-stone-400">({p.frecuencia} de {p.n})</span></td>
                  <td className="px-2 font-medium">{p.promedio.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <Etiquetas titulo="Lo más mencionado: aspectos positivos" items={positivos} color="bg-teal-100 text-teal-800" />
          <Etiquetas titulo="Lo más mencionado: sugerencias" items={sugerencias} color="bg-amber-100 text-amber-800" />
        </div>

        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><MessageSquare className="h-5 w-5 text-teal-700" />Comentarios ({comentarios.length})</h2>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-stone-400" />
              <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar palabra clave"
                className="rounded-md border border-stone-300 py-2 pl-8 pr-3 text-sm focus:border-teal-600 focus:outline-none" />
            </div>
          </div>
          <ul className="space-y-3">
            {comentarios.map((d) => (
              <li key={d.id} className="rounded-lg bg-stone-50 p-3 text-sm">
                <p className="mb-1 text-xs text-stone-500">{d.docente} · {d.asignatura} · {new Date(d.created_at).toLocaleDateString("es-MX")}</p>
                {d.comentario_positivo && <p><span className="font-medium text-teal-700">Positivo:</span> {d.comentario_positivo}</p>}
                {d.comentario_sugerencia && <p><span className="font-medium text-amber-700">Sugerencia:</span> {d.comentario_sugerencia}</p>}
              </li>
            ))}
            {!comentarios.length && <li className="text-sm text-stone-500">Sin comentarios que coincidan.</li>}
          </ul>
        </section>
      </>)}
    </div>
  );
}

function Kpi({ icono: Icono, titulo, valor, nota }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5">
      <div className="flex items-center gap-2 text-sm text-stone-500"><Icono className="h-4 w-4 text-teal-700" />{titulo}</div>
      <p className="mt-2 text-3xl font-semibold">{valor ?? "—"}</p>
      {nota && <p className="text-sm text-stone-500">{nota}</p>}
    </div>
  );
}

function Etiquetas({ titulo, items, color }) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-5">
      <h3 className="mb-3 font-semibold">{titulo}</h3>
      {items.length ? (
        <div className="flex flex-wrap gap-2">
          {items.map((t) => (
            <span key={t.palabra} className={`rounded-full px-3 py-1 text-sm ${color}`}>
              {t.palabra} <span className="ml-1 font-semibold">{t.n}</span>
            </span>
          ))}
        </div>
      ) : <p className="text-sm text-stone-500">Sin datos suficientes.</p>}
    </section>
  );
}
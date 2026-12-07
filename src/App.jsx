import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  GraduationCap, Lock, LogOut, X, Loader2, CheckCircle2, AlertCircle, RefreshCw,
  Download, Search, MessageSquare, Users, Star, Trophy, BookOpen, Lightbulb,
  ClipboardCheck, ChevronLeft, ChevronRight, Plus, Trash2, Send, BarChart3, Check,
  Building2, MapPin, School,
} from "lucide-react";

/* ───────── Supabase ───────── */
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);
const TABLA = "evaluaciones_docentes";

/* ───────── Cuestionario ───────── */
const SECCIONES = [
  { titulo: "Dominio del tema y planeación", corto: "Dominio", icono: BookOpen, preguntas: [
    ["q1", "Demuestra dominio del tema que imparte."],
    ["q2", "Presentó los criterios de evaluación al inicio del curso."],
    ["q3", "La clase tiene estructura y aprovecha bien el tiempo."],
    ["q4", "Utiliza ejemplos prácticos para explicar los temas."],
  ]},
  { titulo: "Metodología y claridad", corto: "Metodología", icono: Lightbulb, preguntas: [
    ["q5", "Explica con claridad los contenidos."],
    ["q6", "Emplea recursos didácticos variados."],
    ["q7", "Adapta su explicación cuando un tema resulta difícil."],
    ["q8", "Fomenta el pensamiento crítico."],
  ]},
  { titulo: "Interacción y ambiente", corto: "Ambiente", icono: Users, preguntas: [
    ["q9", "Promueve la participación activa del grupo."],
    ["q10", "Resuelve las dudas de manera respetuosa."],
    ["q11", "Genera un ambiente de inclusión y confianza."],
    ["q12", "Es puntual al iniciar y terminar la clase."],
  ]},
  { titulo: "Evaluación y retroalimentación", corto: "Evaluación", icono: ClipboardCheck, preguntas: [
    ["q13", "Los exámenes son congruentes con los temas vistos."],
    ["q14", "Evalúa de forma justa, según los criterios acordados."],
    ["q15", "Entrega calificaciones y retroalimentación a tiempo."],
  ]},
];
const PREGUNTAS = SECCIONES.flatMap((s) => s.preguntas);
const PASOS = ["Sede", "Docente", ...SECCIONES.map((s) => s.corto), "Comentarios"];
const SEDES = [
  { nombre: "UTyPSG Tlacotepec", icono: Building2 },
  { nombre: "UTyPSG Extensión El Paraíso", icono: MapPin },
  { nombre: "UTyPSG Bachillerato", icono: School },
];
const NOMBRES_SEDES = SEDES.map((x) => x.nombre);
const ESCALA = ["Totalmente en desacuerdo", "En desacuerdo", "Neutral", "De acuerdo", "Totalmente de acuerdo"];

/* ───────── Utilidades ───────── */
const card = "rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(11,18,32,.04),0_12px_32px_-16px_rgba(11,18,32,.14)]";
const input = "w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-gold-500 focus:ring-4 focus:ring-gold-500/15";
const prom = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const iniciales = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();

function moda(valores) {
  const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  valores.forEach((v) => { if (c[v] !== undefined) c[v]++; });
  let mejor = 1;
  for (let k = 2; k <= 5; k++) if (c[k] > c[mejor]) mejor = k;
  return { valor: valores.length ? mejor : null, frecuencia: c[mejor], conteo: c };
}

const PALABRAS_VACIAS = new Set(`a al algo algun alguna algunas alguno algunos ante antes aqui asi aun aunque bien cada casi como con contra cual cuales cuando cuanto de del desde donde dos el ella ellas ello ellos en entre era eran es esa esas ese eso esos esta estaba estan estar estas este esto estos fue fueron ha habia han hasta hay la las le les lo los mas me mi mis mucho muchos muy nada ni no nos nosotros nuestra nuestro o os otra otras otro otros para pero poco por porque que quien se sea ser si sido sin sobre solo son su sus tambien tan tanto te tiene tienen todo todos tu tus un una unas uno unos usted y ya yo puede pueden podria podrian seria siendo hace hacen hacer tener tengo tenemos creo cosas cosa forma manera parte veces vez mejor`.split(/\s+/));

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
  const cab = ["id", "fecha", "sede", "docente", ...PREGUNTAS.map(([k]) => k), "promedio", "comentario_positivo", "comentario_sugerencia"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lineas = filas.map((f) => [f.id, f.created_at, f.sede, f.docente, ...PREGUNTAS.map(([k]) => f.respuestas?.[k] ?? ""),
    f.promedio_individual, f.comentario_positivo, f.comentario_sugerencia].map(esc).join(","));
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
    <div className="min-h-screen bg-ivory text-ink-900">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-900/95 text-white backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-gold-500/15 ring-1 ring-gold-400/40">
              <GraduationCap className="h-5 w-5 text-gold-400" />
            </span>
            <span className="font-display text-lg tracking-tight">Evaluación Docente</span>
          </div>
          {session ? (
            <button onClick={() => supabase.auth.signOut()} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-white/70 transition hover:bg-white/10 hover:text-white">
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </button>
          ) : (
            <button onClick={() => setModal(true)} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-white/40 transition hover:text-gold-300">
              <Lock className="h-3.5 w-3.5" /> Acceso Admin
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
        {cargandoSesion ? (
          <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-gold-600" /></div>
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
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setCargando(false);
    if (error) setError("Correo o contraseña incorrectos.");
    else onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink-900/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-sm animate-rise rounded-2xl bg-white p-7 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="font-display text-2xl">Acceso administrador</h2>
            <p className="mt-1 text-sm text-stone-500">Solo personal autorizado.</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-3">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo" className={input} />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña"
            onKeyDown={(e) => e.key === "Enter" && email && password && entrar()} className={input} />
          {error && <p className="flex items-center gap-1.5 text-sm text-red-600"><AlertCircle className="h-4 w-4" />{error}</p>}
          <button onClick={entrar} disabled={cargando || !email || !password}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink-900 py-3 font-medium text-white transition hover:bg-ink-700 disabled:opacity-50">
            {cargando && <Loader2 className="h-4 w-4 animate-spin" />} Iniciar sesión
          </button>
        </div>
      </div>
    </div>
  );
}

/* ───────── Escala de calificación ───────── */
function Pregunta({ id, texto, valor, onChange }) {
  return (
    <div id={`p-${id}`} className={`${card} p-5`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <p className="max-w-xl font-medium leading-snug">{texto}</p>
        <span className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${valor ? "bg-gold-500/15 text-gold-600" : "bg-stone-100 text-stone-400"}`}>
          {valor ? ESCALA[valor - 1] : "Sin responder"}
        </span>
      </div>
      <div className="flex gap-2 sm:gap-3" role="radiogroup" aria-label={texto}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={valor === n} title={ESCALA[n - 1]} onClick={() => onChange(n)}
            className={`h-12 flex-1 rounded-xl border text-base font-semibold transition-all duration-200 ${valor === n
              ? "scale-105 border-gold-500 bg-gold-500 text-ink-900 shadow-lg shadow-gold-500/30"
              : valor && n < valor ? "border-gold-400/50 bg-gold-500/10 text-gold-600"
              : "border-stone-200 bg-white text-stone-500 hover:-translate-y-0.5 hover:border-gold-400 hover:text-ink-900"}`}>
            {n}
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-stone-400">
        <span>1 · Totalmente en desacuerdo</span><span>5 · Totalmente de acuerdo</span>
      </div>
    </div>
  );
}

/* ───────── Formulario de estudiantes (asistente) ───────── */
function Formulario() {
  const [paso, setPaso] = useState(0);
  const [sede, setSede] = useState("");
  const [docentes, setDocentes] = useState(null);
  const [errDoc, setErrDoc] = useState("");
  const [docente, setDocente] = useState("");
  const [busq, setBusq] = useState("");
  const [resp, setResp] = useState({});
  const [positivo, setPositivo] = useState("");
  const [sugerencia, setSugerencia] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);

  useEffect(() => {
    if (!sede) return;
    let vigente = true;
    setDocentes(null); setErrDoc("");
    supabase.from("docentes").select("id,nombre").eq("activo", true).eq("sede", sede).order("nombre").then(({ data, error }) => {
      if (!vigente) return;
      if (error) setErrDoc("No se pudo cargar la lista de docentes.");
      setDocentes(data || []);
    });
    return () => { vigente = false; };
  }, [sede]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [paso, listo]);

  const ULTIMO = PASOS.length - 1;
  const total = 2 + PREGUNTAS.length;
  const hechas = (sede ? 1 : 0) + (docente ? 1 : 0) + Object.keys(resp).length;
  const pct = Math.round((hechas / total) * 100);
  const seccion = paso >= 2 && paso < ULTIMO ? SECCIONES[paso - 2] : null;
  const IconoSeccion = seccion?.icono;
  const faltan = seccion ? seccion.preguntas.filter(([k]) => !resp[k]).length : 0;
  const puedeAvanzar = paso === 0 ? !!sede : paso === 1 ? !!docente : seccion ? faltan === 0 : true;
  const pista = paso === 0 && !sede ? "Elige una sede para continuar"
    : paso === 1 && !docente ? "Elige a un docente para continuar"
    : faltan === 1 ? "Falta 1 pregunta" : faltan > 1 ? `Faltan ${faltan} preguntas` : "";
  const promedio = prom(Object.values(resp));

  const elegirSede = (x) => { if (x === sede) return; setSede(x); setDocente(""); setBusq(""); };

  const responder = (k, n) => {
    setResp((r) => ({ ...r, [k]: n }));
    const sig = seccion.preguntas.find(([q]) => q !== k && !resp[q]);
    if (sig) setTimeout(() => document.getElementById(`p-${sig[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 200);
  };

  const enviar = async () => {
    setEnviando(true); setError("");
    const { error } = await supabase.from(TABLA).insert([{
      sede,
      docente,
      respuestas: resp,
      promedio_individual: Number(promedio.toFixed(2)),
      comentario_positivo: positivo.trim() || null,
      comentario_sugerencia: sugerencia.trim() || null,
    }]);
    setEnviando(false);
    if (error) setError("No se pudo enviar tu evaluación. Revisa tu conexión e inténtalo de nuevo.");
    else setListo(true);
  };

  // Conserva la sede para evaluar a otro docente sin repetir el primer paso
  const reiniciar = () => {
    setDocente(""); setBusq(""); setResp({}); setPositivo(""); setSugerencia("");
    setPaso(1); setListo(false); setError("");
  };

  if (listo) {
    return (
      <div className={`${card} mx-auto max-w-md animate-rise p-10 text-center`}>
        <div className="mx-auto grid h-20 w-20 animate-pop place-items-center rounded-full bg-gold-500/15 ring-1 ring-gold-400/50">
          <Check className="h-10 w-10 text-gold-600" strokeWidth={2.5} />
        </div>
        <h2 className="mt-6 font-display text-3xl">Gracias por tu opinión</h2>
        <p className="mt-2 text-stone-500">Tu evaluación de <span className="font-medium text-ink-900">{docente}</span> ({sede}) se envió de forma anónima.</p>
        <button onClick={reiniciar} className="mt-8 w-full rounded-xl bg-ink-900 px-6 py-3 font-medium text-white transition hover:bg-ink-700">
          Evaluar a otro docente
        </button>
        <button onClick={() => { reiniciar(); setPaso(0); }} className="mt-3 w-full rounded-xl px-6 py-2.5 text-sm text-stone-500 transition hover:text-ink-900">
          Cambiar de sede
        </button>
      </div>
    );
  }

  const lista = (docentes || []).filter((d) => norm(d.nombre).includes(norm(busq)));

  return (
    <div className="mx-auto max-w-3xl">
      {paso === 0 && (
        <div className="mb-10 animate-rise text-center">
          <p className="text-xs font-medium uppercase tracking-[0.25em] text-gold-600">Evaluación anónima</p>
          <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Tu opinión construye mejores clases</h1>
          <p className="mx-auto mt-4 max-w-lg text-stone-500">Dura unos 3 minutos. Nadie sabrá quién respondió.</p>
        </div>
      )}

      <div className={`${card} sticky top-[68px] z-20 mb-8 p-4`}>
        <ol className="flex items-center">
          {PASOS.map((t, i) => (
            <li key={t} className="flex flex-1 items-center last:flex-none">
              <button disabled={i > paso} onClick={() => setPaso(i)} className="flex flex-col items-center gap-1 disabled:cursor-default" aria-label={t}>
                <span className={`grid h-8 w-8 place-items-center rounded-full text-xs font-semibold transition-all duration-300 ${i < paso ? "bg-gold-500 text-ink-900"
                  : i === paso ? "bg-ink-900 text-gold-300 ring-4 ring-gold-500/25" : "bg-stone-100 text-stone-400"}`}>
                  {i < paso ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span className={`hidden text-[11px] sm:block ${i === paso ? "font-medium text-ink-900" : "text-stone-400"}`}>{t}</span>
              </button>
              {i < PASOS.length - 1 && <span className={`mx-1 h-px flex-1 transition-colors duration-500 sm:mb-4 ${i < paso ? "bg-gold-500" : "bg-stone-200"}`} />}
            </li>
          ))}
        </ol>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-stone-100">
          <div className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-600 transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div key={paso} className="animate-rise space-y-4">
        {paso === 0 && (
          <>
            <h2 className="font-display text-2xl">¿Desde qué sede evalúas?</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {SEDES.map(({ nombre, icono: Icono }) => {
                const sel = sede === nombre;
                return (
                  <button key={nombre} onClick={() => elegirSede(nombre)}
                    className={`relative flex items-center gap-4 rounded-2xl border p-5 text-left transition-all duration-200 sm:flex-col sm:p-6 sm:text-center ${sel
                      ? "-translate-y-0.5 border-gold-500 bg-gold-500/10 shadow-md ring-2 ring-gold-500/40"
                      : "border-stone-200 bg-white hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-md"}`}>
                    <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl transition-colors ${sel ? "bg-gold-500 text-ink-900" : "bg-ink-900 text-gold-300"}`}>
                      <Icono className="h-7 w-7" />
                    </span>
                    <span className="flex-1 font-display text-lg leading-tight">{nombre}</span>
                    {sel && <CheckCircle2 className="h-5 w-5 shrink-0 text-gold-600 sm:absolute sm:right-3 sm:top-3" />}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {paso === 1 && (
          <>
            <div>
              <h2 className="font-display text-2xl">¿A qué docente quieres evaluar?</h2>
              <p className="mt-1 text-sm text-stone-500">Sede: <span className="font-medium text-ink-900">{sede}</span></p>
            </div>
            <div className="relative">
              <Search className="absolute left-4 top-3 h-4 w-4 text-stone-400" />
              <input value={busq} onChange={(e) => setBusq(e.target.value)} placeholder="Buscar por nombre" className={`${input} pl-10`} />
            </div>
            {errDoc && <p className="flex items-center gap-2 text-sm text-red-600"><AlertCircle className="h-4 w-4" />{errDoc}</p>}
            {docentes === null ? (
              <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-xl bg-stone-200/70" />)}</div>
            ) : !lista.length ? (
              <p className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-stone-500">
                {docentes.length ? "Ningún docente coincide con tu búsqueda." : "Aún no hay docentes registrados en esta sede."}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {lista.map((d) => {
                  const sel = docente === d.nombre;
                  return (
                    <button key={d.id} onClick={() => setDocente(d.nombre)}
                      className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all duration-200 ${sel
                        ? "-translate-y-0.5 border-gold-500 bg-gold-500/5 shadow-md ring-2 ring-gold-500/40"
                        : "border-stone-200 bg-white hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-md"}`}>
                      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full font-display text-sm font-semibold transition-colors ${sel ? "bg-gold-500 text-ink-900" : "bg-ink-900 text-gold-300"}`}>
                        {iniciales(d.nombre)}
                      </span>
                      <span className="flex-1 font-medium leading-snug">{d.nombre}</span>
                      {sel && <CheckCircle2 className="h-5 w-5 shrink-0 text-gold-600" />}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {seccion && (
          <>
            <div className="mb-2 flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink-900 text-gold-300"><IconoSeccion className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-2xl leading-tight">{seccion.titulo}</h2>
                <p className="text-sm text-stone-500">Evaluando a {docente}</p>
              </div>
            </div>
            {seccion.preguntas.map(([k, t]) => <Pregunta key={k} id={k} texto={t} valor={resp[k]} onChange={(n) => responder(k, n)} />)}
          </>
        )}

        {paso === ULTIMO && (
          <>
            <h2 className="font-display text-2xl">Cuéntanos un poco más <span className="text-base text-stone-400">(opcional)</span></h2>
            <div className={`${card} space-y-5 p-5`}>
              <label className="block text-sm font-medium">¿Qué aspectos positivos destacas de la forma de enseñar del docente?
                <textarea rows={3} maxLength={2000} value={positivo} onChange={(e) => setPositivo(e.target.value)} className={`${input} mt-2 font-normal`} />
                <span className="mt-1 block text-right text-xs font-normal text-stone-400">{positivo.length}/2000</span>
              </label>
              <label className="block text-sm font-medium">¿Qué sugerencias harías para mejorar la dinámica o impartición de la clase?
                <textarea rows={3} maxLength={2000} value={sugerencia} onChange={(e) => setSugerencia(e.target.value)} className={`${input} mt-2 font-normal`} />
                <span className="mt-1 block text-right text-xs font-normal text-stone-400">{sugerencia.length}/2000</span>
              </label>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-gradient-to-br from-ink-900 to-ink-700 p-5 text-white">
              <div>
                <p className="text-xs uppercase tracking-widest text-white/50">Resumen · {sede}</p>
                <p className="mt-1 font-display text-lg">{docente}</p>
              </div>
              <div className="text-right">
                <p className="font-display text-3xl text-gold-300">{promedio.toFixed(1)}</p>
                <p className="text-xs text-white/50">promedio de tus respuestas</p>
              </div>
            </div>
            {error && <p className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4" />{error}</p>}
          </>
        )}
      </div>

      {/* Barra de acciones siempre visible (también en móvil) */}
      <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mt-8 rounded-2xl border border-white/70 bg-white/80 p-3 shadow-[0_10px_30px_-12px_rgba(10,25,21,0.45)] backdrop-blur-xl">
        {pista && paso < ULTIMO && <p className="mb-2 text-center text-xs text-stone-500">{pista}</p>}
        <div className="flex items-center gap-3">
          <button onClick={() => setPaso(paso - 1)} disabled={paso === 0}
            className="flex items-center gap-1.5 rounded-xl px-4 py-3 text-sm font-medium text-stone-500 transition hover:bg-stone-200/60 disabled:hidden">
            <ChevronLeft className="h-4 w-4" /> Anterior
          </button>
          {paso < ULTIMO ? (
            <button onClick={() => setPaso(paso + 1)} disabled={!puedeAvanzar}
              className="ml-auto flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink-900 px-6 py-3 font-medium text-white transition hover:bg-ink-700 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none">
              Siguiente <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button onClick={enviar} disabled={enviando}
              className="ml-auto flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 px-7 py-3 font-semibold text-ink-900 shadow-lg shadow-gold-500/30 transition hover:brightness-105 disabled:opacity-60 sm:flex-none">
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {enviando ? "Enviando…" : "Enviar evaluación"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────── Panel administrativo ───────── */
function Panel() {
  const [datos, setDatos] = useState([]);
  const [docentes, setDocentes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [vista, setVista] = useState("resultados");
  const [sede, setSede] = useState("");
  const [docente, setDocente] = useState("");

  const cargar = async () => {
    setCargando(true); setError("");
    const [ev, dc] = await Promise.all([
      supabase.from(TABLA).select("*").order("created_at", { ascending: false }),
      supabase.from("docentes").select("*").order("nombre"),
    ]);
    if (ev.error || dc.error) setError("No se pudieron cargar los datos: " + (ev.error || dc.error).message);
    setDatos(ev.data || []); setDocentes(dc.data || []);
    setCargando(false);
  };
  useEffect(() => { cargar(); }, []);

  const tab = (id, txt, Icono) => (
    <button onClick={() => setVista(id)} className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${vista === id ? "bg-ink-900 text-white shadow" : "text-stone-500 hover:bg-stone-200/60"}`}>
      <Icono className="h-4 w-4" />{txt}
    </button>
  );

  return (
    <div className="animate-rise space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.25em] text-gold-600">Panel administrativo</p>
          <h1 className="font-display text-3xl">{vista === "resultados" ? "Resultados" : "Docentes"}</h1>
        </div>
        <div className="flex gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-stone-200">
          {tab("resultados", "Resultados", BarChart3)}
          {tab("docentes", "Docentes", Users)}
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {cargando && !datos.length && !docentes.length ? (
        <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-gold-600" /></div>
      ) : vista === "resultados" ? (
        <Resultados datos={datos} docentes={docentes} sede={sede} setSede={setSede} docente={docente} setDocente={setDocente} cargar={cargar} cargando={cargando} />
      ) : (
        <GestionDocentes docentes={docentes} datos={datos} onCambio={cargar} />
      )}
    </div>
  );
}

function Resultados({ datos, docentes, sede, setSede, docente, setDocente, cargar, cargando }) {
  const [busqueda, setBusqueda] = useState("");
  const deSede = useMemo(() => datos.filter((d) => !sede || d.sede === sede), [datos, sede]);
  const nombres = useMemo(() => [...new Set([...docentes.filter((d) => !sede || d.sede === sede).map((d) => d.nombre), ...deSede.map((d) => d.docente)])].sort(), [docentes, deSede, sede]);
  const filtrados = useMemo(() => deSede.filter((d) => !docente || d.docente === docente), [deSede, docente]);

  const todas = useMemo(() => filtrados.flatMap((d) => PREGUNTAS.map(([k]) => d.respuestas?.[k]).filter(Boolean)), [filtrados]);
  const global = useMemo(() => moda(todas), [todas]);
  const promedioGeneral = prom(filtrados.map((d) => Number(d.promedio_individual)));
  const maxC = Math.max(...[1, 2, 3, 4, 5].map((n) => global.conteo[n]), 1);

  const porPregunta = useMemo(() => PREGUNTAS.map(([k, texto]) => {
    const v = filtrados.map((d) => d.respuestas?.[k]).filter(Boolean);
    const m = moda(v);
    return { k, texto, moda: m.valor, frecuencia: m.frecuencia, promedio: prom(v), n: v.length };
  }), [filtrados]);

  const porSeccion = useMemo(() => SECCIONES.map((s) => ({
    titulo: s.corto,
    promedio: prom(porPregunta.filter((p) => s.preguntas.some(([k]) => k === p.k) && p.n).map((p) => p.promedio)),
  })), [porPregunta]);

  const ranking = useMemo(() => {
    const g = {};
    deSede.forEach((d) => { (g[`${d.sede}|${d.docente}`] ||= { nombre: d.docente, sede: d.sede, v: [] }).v.push(Number(d.promedio_individual)); });
    return Object.values(g).map((x) => ({ nombre: x.nombre, sede: x.sede, n: x.v.length, promedio: prom(x.v) })).sort((a, b) => b.promedio - a.promedio);
  }, [deSede]);

  const positivos = useMemo(() => contarTerminos(filtrados.map((d) => d.comentario_positivo)), [filtrados]);
  const sugerencias = useMemo(() => contarTerminos(filtrados.map((d) => d.comentario_sugerencia)), [filtrados]);
  const comentarios = useMemo(() => {
    const q = norm(busqueda.trim());
    return filtrados.filter((d) => d.comentario_positivo || d.comentario_sugerencia)
      .filter((d) => !q || norm(`${d.comentario_positivo || ""} ${d.comentario_sugerencia || ""}`).includes(q));
  }, [filtrados, busqueda]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <select className={`${input} !w-auto min-w-48`} value={sede} onChange={(e) => { setSede(e.target.value); setDocente(""); }}>
          <option value="">Todas las sedes</option>
          {NOMBRES_SEDES.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select className={`${input} !w-auto min-w-64`} value={docente} onChange={(e) => setDocente(e.target.value)}>
          <option value="">Todos los docentes</option>
          {nombres.map((n) => <option key={n}>{n}</option>)}
        </select>
        <div className="ml-auto flex gap-2">
          <button onClick={cargar} className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm transition hover:border-gold-400">
            <RefreshCw className={`h-4 w-4 ${cargando ? "animate-spin" : ""}`} /> Actualizar
          </button>
          <button onClick={() => exportarCSV(filtrados)} disabled={!filtrados.length}
            className="flex items-center gap-1.5 rounded-xl bg-ink-900 px-4 py-2.5 text-sm text-white transition hover:bg-ink-700 disabled:opacity-40">
            <Download className="h-4 w-4" /> Exportar CSV
          </button>
        </div>
      </div>

      {!filtrados.length ? (
        <p className="rounded-2xl border border-dashed border-stone-300 p-12 text-center text-stone-500">Aún no hay evaluaciones para esta selección.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Kpi icono={Users} titulo="Evaluaciones recibidas" valor={filtrados.length} />
            <Kpi icono={Trophy} titulo="Calificación más dejada" valor={global.valor}
              nota={`${global.frecuencia} veces · ${((global.frecuencia / todas.length) * 100).toFixed(1)}%`} />
            <Kpi icono={Star} titulo="Promedio general" valor={promedioGeneral.toFixed(2)} nota="de 5.00" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className={`${card} p-6`}>
              <h2 className="mb-5 font-display text-xl">Distribución de calificaciones</h2>
              <div className="flex h-44 items-end gap-3">
                {[1, 2, 3, 4, 5].map((n) => {
                  const c = global.conteo[n];
                  return (
                    <div key={n} className="group flex h-full flex-1 flex-col justify-end text-center">
                      <span className="mb-1 text-xs font-medium opacity-60 transition group-hover:opacity-100">{((c / todas.length) * 100).toFixed(1)}%</span>
                      <div className={`rounded-t-lg transition-all duration-700 ${n === global.valor ? "bg-gradient-to-t from-gold-600 to-gold-400" : "bg-ink-700/80 group-hover:bg-ink-700"}`}
                        style={{ height: `${Math.max((c / maxC) * 80, 3)}%` }} title={`${c} respuestas`} />
                      <span className="mt-2 text-sm font-medium">{n}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className={`${card} p-6`}>
              <h2 className="mb-5 font-display text-xl">Promedio por dimensión</h2>
              <div className="space-y-4">
                {porSeccion.map((s) => (
                  <div key={s.titulo}>
                    <div className="mb-1 flex justify-between text-sm"><span>{s.titulo}</span><span className="font-semibold">{s.promedio.toFixed(2)}</span></div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-stone-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-600 transition-all duration-700" style={{ width: `${(s.promedio / 5) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className={`${card} p-6`}>
            <h2 className="mb-1 font-display text-xl">Ranking de docentes</h2>
            <p className="mb-4 text-sm text-stone-500">Haz clic en un docente para ver su detalle.</p>
            <div className="space-y-2">
              {ranking.map((r, i) => (
                <button key={`${r.sede}|${r.nombre}`} onClick={() => { if (docente === r.nombre && sede === r.sede) setDocente(""); else { setSede(r.sede); setDocente(r.nombre); } }}
                  className={`flex w-full items-center gap-4 rounded-xl p-3 text-left transition ${docente === r.nombre && (!sede || sede === r.sede) ? "bg-gold-500/10 ring-1 ring-gold-500/40" : "hover:bg-stone-50"}`}>
                  <span className="w-6 text-center font-display text-lg text-gold-600">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.nombre}{!sede && <span className="ml-2 text-xs font-normal text-stone-400">{r.sede}</span>}</span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-stone-100">
                      <span className="block h-full rounded-full bg-ink-800 transition-all duration-700" style={{ width: `${(r.promedio / 5) * 100}%` }} />
                    </span>
                  </span>
                  <span className="text-right"><span className="block font-semibold">{r.promedio.toFixed(2)}</span><span className="text-xs text-stone-400">{r.n} eval.</span></span>
                </button>
              ))}
            </div>
          </section>

          <section className={`${card} overflow-x-auto p-6`}>
            <h2 className="mb-4 font-display text-xl">Detalle por pregunta</h2>
            <table className="w-full min-w-[620px] text-sm">
              <thead><tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wider text-stone-400">
                <th className="py-2 pr-2 font-medium">Pregunta</th><th className="px-2 font-medium">Más popular</th><th className="px-2 font-medium">Promedio</th>
              </tr></thead>
              <tbody>
                {porPregunta.map((p) => (
                  <tr key={p.k} className="border-b border-stone-100 transition hover:bg-stone-50">
                    <td className="py-2.5 pr-2">{p.texto}</td>
                    <td className="px-2">{p.moda} <span className="text-stone-400">({p.frecuencia} de {p.n})</span></td>
                    <td className="px-2">
                      <div className="flex items-center gap-2">
                        <span className="w-9 font-semibold">{p.promedio.toFixed(2)}</span>
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-stone-100"><span className="block h-full bg-gold-500" style={{ width: `${(p.promedio / 5) * 100}%` }} /></span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <Etiquetas titulo="Lo más mencionado: aspectos positivos" items={positivos} color="bg-gold-500/15 text-gold-600" />
            <Etiquetas titulo="Lo más mencionado: sugerencias" items={sugerencias} color="bg-ink-900/10 text-ink-800" />
          </div>

          <section className={`${card} p-6`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-display text-xl"><MessageSquare className="h-5 w-5 text-gold-600" />Comentarios ({comentarios.length})</h2>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar palabra clave" className={`${input} !w-64 pl-9`} />
              </div>
            </div>
            <ul className="space-y-3">
              {comentarios.map((d) => (
                <li key={d.id} className="rounded-xl bg-stone-50 p-4 text-sm">
                  <p className="mb-2 text-xs text-stone-400">{d.docente} · {d.sede} · {new Date(d.created_at).toLocaleDateString("es-MX")}</p>
                  {d.comentario_positivo && <p><span className="font-semibold text-gold-600">Positivo:</span> {d.comentario_positivo}</p>}
                  {d.comentario_sugerencia && <p className="mt-1"><span className="font-semibold text-ink-700">Sugerencia:</span> {d.comentario_sugerencia}</p>}
                </li>
              ))}
              {!comentarios.length && <li className="text-sm text-stone-500">Sin comentarios que coincidan.</li>}
            </ul>
          </section>
        </>
      )}
    </>
  );
}

/* ───────── Gestión de docentes ───────── */
function GestionDocentes({ docentes, datos, onCambio }) {
  const [nombre, setNombre] = useState("");
  const [sede, setSede] = useState(NOMBRES_SEDES[0]);
  const [ver, setVer] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [err, setErr] = useState("");

  const agregar = async () => {
    const n = nombre.trim().replace(/\s+/g, " ");
    if (n.length < 2) return;
    setGuardando(true); setErr("");
    const { error } = await supabase.from("docentes").insert([{ nombre: n, sede }]);
    setGuardando(false);
    if (error) setErr(error.code === "23505" ? "Ese docente ya está registrado en esa sede." : "No se pudo guardar: " + error.message);
    else { setNombre(""); onCambio(); }
  };
  const alternar = async (d) => {
    const { error } = await supabase.from("docentes").update({ activo: !d.activo }).eq("id", d.id);
    if (error) setErr(error.message); else onCambio();
  };
  const eliminar = async (d) => {
    if (!window.confirm(`¿Eliminar a ${d.nombre}? Las evaluaciones ya recibidas se conservan.`)) return;
    const { error } = await supabase.from("docentes").delete().eq("id", d.id);
    if (error) setErr(error.message); else onCambio();
  };

  return (
    <div className="space-y-5">
      <section className={`${card} p-5`}>
        <h2 className="mb-3 font-display text-xl">Agregar docente</h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && agregar()}
            placeholder="Nombre completo del docente" className={input} />
          <select value={sede} onChange={(e) => setSede(e.target.value)} aria-label="Sede" className={`${input} sm:!w-56`}>
            {NOMBRES_SEDES.map((x) => <option key={x}>{x}</option>)}
          </select>
          <button onClick={agregar} disabled={guardando || nombre.trim().length < 2}
            className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 px-6 py-2.5 font-semibold text-ink-900 transition hover:brightness-105 disabled:opacity-50">
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Agregar
          </button>
        </div>
        {err && <p className="mt-3 flex items-center gap-1.5 text-sm text-red-600"><AlertCircle className="h-4 w-4" />{err}</p>}
      </section>

      <div className="flex flex-wrap gap-2">
        {["", ...NOMBRES_SEDES].map((x) => (
          <button key={x} onClick={() => setVer(x)}
            className={`rounded-full px-4 py-1.5 text-sm transition ${ver === x ? "bg-ink-900 text-white" : "bg-white text-stone-500 hover:text-ink-900"}`}>
            {x || "Todas"} <span className="opacity-60">{docentes.filter((d) => !x || d.sede === x).length}</span>
          </button>
        ))}
      </div>

      <section className={`${card} divide-y divide-stone-100`}>
        {!docentes.length && <p className="p-10 text-center text-stone-500">Aún no hay docentes. Agrega el primero para que los estudiantes puedan evaluarlo.</p>}
        {docentes.filter((d) => !ver || d.sede === ver).map((d) => {
          const mios = datos.filter((x) => x.docente === d.nombre && x.sede === d.sede);
          return (
            <div key={d.id} className="flex flex-wrap items-center gap-4 p-4">
              <span className={`grid h-11 w-11 place-items-center rounded-full font-display text-sm font-semibold ${d.activo ? "bg-ink-900 text-gold-300" : "bg-stone-200 text-stone-400"}`}>{iniciales(d.nombre)}</span>
              <div className="min-w-0 flex-1">
                <p className={`truncate font-medium ${d.activo ? "" : "text-stone-400"}`}>{d.nombre}</p>
                <p className="text-xs text-stone-400">{d.sede} · {mios.length} evaluaciones{mios.length ? ` · promedio ${prom(mios.map((x) => Number(x.promedio_individual))).toFixed(2)}` : ""}</p>
              </div>
              <button onClick={() => alternar(d)} role="switch" aria-checked={d.activo} aria-label={`Visible para estudiantes: ${d.nombre}`}
                className={`flex items-center gap-2 text-xs ${d.activo ? "text-gold-600" : "text-stone-400"}`}>
                <span className={`relative h-6 w-11 rounded-full transition-colors ${d.activo ? "bg-gold-500" : "bg-stone-300"}`}>
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${d.activo ? "left-[22px]" : "left-0.5"}`} />
                </span>
                {d.activo ? "Visible" : "Oculto"}
              </button>
              <button onClick={() => eliminar(d)} aria-label={`Eliminar a ${d.nombre}`} className="rounded-lg p-2 text-stone-400 transition hover:bg-red-50 hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
}

/* ───────── Componentes pequeños ───────── */
function Kpi({ icono: Icono, titulo, valor, nota }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-ink-900 to-ink-700 p-5 text-white shadow-[0_12px_32px_-16px_rgba(11,18,32,.5)]">
      <div className="flex items-center gap-2 text-sm text-white/60"><Icono className="h-4 w-4 text-gold-400" />{titulo}</div>
      <p className="mt-3 font-display text-4xl text-gold-300">{valor ?? "—"}</p>
      {nota && <p className="mt-1 text-sm text-white/50">{nota}</p>}
    </div>
  );
}

function Etiquetas({ titulo, items, color }) {
  return (
    <section className={`${card} p-6`}>
      <h3 className="mb-4 font-display text-lg">{titulo}</h3>
      {items.length ? (
        <div className="flex flex-wrap gap-2">
          {items.map((t) => (
            <span key={t.palabra} className={`rounded-full px-3 py-1 text-sm transition hover:scale-105 ${color}`}>
              {t.palabra} <span className="ml-1 font-semibold">{t.n}</span>
            </span>
          ))}
        </div>
      ) : <p className="text-sm text-stone-500">Sin datos suficientes.</p>}
    </section>
  );
}

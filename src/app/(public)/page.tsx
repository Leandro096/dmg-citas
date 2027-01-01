import Image from "next/image";
import { Navbar } from "@/components/landing/Navbar";
import { RevealObserver } from "@/components/landing/RevealObserver";
import { Icon } from "@/components/ui/Icon";
import { DOCTOR } from "@/lib/booking";
import { CONTACT, whatsappLink } from "@/lib/site";

const label = "text-sm font-semibold text-roseBrand-700 dark:text-roseBrand-200";
const h2 = "mt-3 text-4xl leading-tight text-roseBrand-900 sm:text-5xl dark:text-white";
const muted = "text-roseBrand-800/80 dark:text-[#eadde0]/75";
const ring = "focus-visible:ring-2 focus-visible:ring-roseBrand-600 focus-visible:ring-offset-2 focus-visible:outline-none";
const wrap = "mx-auto max-w-7xl px-5 sm:px-8 lg:px-10";
const cta = `inline-flex items-center justify-center gap-2 rounded-full bg-roseBrand-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-roseBrand-700 ${ring}`;

// Servicios que la doctora publica en su Instagram.
const SERVICES = [
  { icon: "lucide:heart-pulse", title: "Nutrición clínica", text: "Planes personalizados según tu estado de salud, tus análisis y tu rutina." },
  { icon: "lucide:scale", title: "Composición corporal", text: "Evaluación con plicómetro para saber cuánto es músculo, cuánto es grasa y cómo cambia con el plan." },
  { icon: "lucide:dumbbell", title: "Nutrición deportiva", text: "Alimentación para entrenar mejor, ganar masa muscular y rendir sin extremos." },
  { icon: "lucide:users", title: "Charlas y jornadas", text: "Programas para empresas, colegios y clubes deportivos. Pide tu propuesta." },
];

const STEPS = [
  { n: "1", title: "Conocerte", text: "Conversamos sobre tus hábitos, antecedentes, objetivos, rutina y relación con la alimentación." },
  { n: "2", title: "Evaluarte", text: "Analizamos la información relevante para entender dónde estás y qué necesitas." },
  { n: "3", title: "Diseñar", text: "Creamos una estrategia nutricional personalizada, práctica y compatible con tu día a día." },
  { n: "4", title: "Acompañarte", text: "Revisamos avances, resolvemos obstáculos y ajustamos el plan cuando sea necesario." },
];

/** Anillo de marca: disco sólido con un aro segmentado, como los arcos de sus publicaciones. */
function RingMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={`-rotate-90 ${className}`} aria-hidden="true">
      <circle cx="50" cy="50" r="46" stroke="#1b7f7e" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="70 219" />
      <circle cx="50" cy="50" r="46" stroke="#f8cfe2" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="110 179" strokeDashoffset="-86" />
      <circle cx="50" cy="50" r="46" stroke="#c72f7a" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="40 249" strokeDashoffset="-212" />
    </svg>
  );
}

export default function LandingPage() {
  const wa = whatsappLink();

  return (
    <div className="landing min-h-screen overflow-x-clip text-roseBrand-900 dark:text-[#f8edef]">
      <RevealObserver />
      <noscript><style>{`.reveal{opacity:1!important;transform:none!important}`}</style></noscript>
      <Navbar />

      <main>
        {/* ============ HERO ============ */}
        <section id="inicio" className="relative overflow-hidden pt-28">
          <div className={`${wrap} relative grid items-end gap-10 pt-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:pt-14`}>
            <div className="pb-10 lg:pb-24">
              <p className={label}>Dra. Mirian Galán · Nutrióloga clínica y deportiva</p>
              <h1 className="mt-5 max-w-3xl text-[3.25rem] leading-[1] text-roseBrand-900 sm:text-6xl lg:text-[5.25rem] dark:text-[#fff7f8]">
                Mucho más que recibir una dieta.
              </h1>
              <p className={`mt-6 max-w-xl text-base leading-7 sm:text-lg sm:leading-8 ${muted}`}>
                Planes de nutrición personalizados para cuidar tu salud, mejorar tu composición corporal y rendir mejor, en consulta presencial u online.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a href={wa} className={cta}>
                  <Icon icon="lucide:message-circle" className="h-4 w-4" />Agendar por WhatsApp
                </a>
                <a href="#servicios" className={`inline-flex items-center justify-center rounded-full border border-roseBrand-200 bg-white/70 px-6 py-3.5 text-sm font-semibold text-roseBrand-800 transition-colors hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-[#f7e9ec] dark:hover:bg-white/10 ${ring}`}>
                  Ver servicios
                </a>
              </div>
            </div>

            <div className="hero-in relative mx-auto w-full max-w-[440px] lg:ml-auto" style={{ animationDelay: "120ms" }}>
              <div className="absolute inset-x-[2%] bottom-0 aspect-square">
                <div className="absolute inset-[3%] rounded-full bg-roseBrand-600" />
                <RingMark className="absolute inset-0 h-full w-full" />
              </div>
              <Image src="/doctora.png" alt="Dra. Mirian Galán, nutrióloga" width={631} height={957} priority sizes="(min-width: 1024px) 440px, 90vw"
                className="relative mx-auto h-auto w-[84%]" />
            </div>
          </div>
        </section>

        {/* ============ SOBRE MÍ ============ */}
        <section id="sobre-mi" className={`defer-render ${wrap} py-24 lg:py-32`}>
          <div className="grid items-center gap-14 lg:grid-cols-[.82fr_1.18fr] lg:gap-24">
            <div className="reveal relative mx-auto w-full max-w-md">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-roseBrand-600 text-white">
                <RingMark className="absolute -right-1/4 -top-1/4 h-[90%] w-[90%] opacity-90" />
                <div className="absolute inset-x-8 bottom-8">
                  <p className="font-display text-4xl font-bold leading-tight">Tu salud, primero.</p>
                  <p className="mt-2 text-base text-white/85">Sin extremos. Sin culpa.</p>
                </div>
              </div>
            </div>

            <div className="reveal">
              <p className={label}>Sobre la doctora</p>
              <h2 className={`${h2} max-w-2xl`}>Comer mejor no significa dejar de disfrutar.</h2>
              <div className={`mt-6 max-w-2xl space-y-4 text-base leading-7 ${muted}`}>
                <p>
                  Soy la <strong className="font-semibold text-roseBrand-800 dark:text-[#f5e8eb]">{DOCTOR.name}</strong>, nutrióloga clínica y deportiva. Mi objetivo es ayudarte a construir una alimentación que tenga sentido para tu cuerpo, tus objetivos y tu rutina.
                </p>
                <p>Trabajo desde un enfoque individualizado, práctico y basado en evidencia. No se trata de seguir una dieta perfecta, sino de encontrar una estrategia que puedas mantener en el tiempo.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ============ SERVICIOS ============ */}
        <section id="servicios" className="defer-render bg-roseBrand-100/60 py-24 sm:py-28 dark:bg-white/[.025]">
          <div className={wrap}>
            <div className="reveal max-w-2xl">
              <p className={label}>Servicios</p>
              <h2 className={h2}>Nutrición que se adapta a ti.</h2>
              <p className={`mt-5 text-base leading-7 ${muted}`}>Cada proceso parte de tus necesidades reales. Elegimos el camino según tu estado de salud, tus objetivos y tu estilo de vida.</p>
            </div>
            <ul className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2">
              {SERVICES.map((s) => (
                <li key={s.title} className="reveal flex gap-5 border-t border-roseBrand-600/25 pt-6">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-roseBrand-600 text-white"><Icon icon={s.icon} className="h-5 w-5" /></span>
                  <div>
                    <h3 className="font-display text-xl font-bold">{s.title}</h3>
                    <p className={`mt-2 text-base leading-7 ${muted}`}>{s.text}</p>
                    <a href={whatsappLink(`Hola Dra. Galán, me gustaría información sobre ${s.title.toLowerCase()}.`)} className={`mt-3 inline-flex items-center gap-1 rounded text-sm font-semibold text-roseBrand-700 hover:underline dark:text-roseBrand-200 ${ring}`}>
                      Consultar por WhatsApp
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ============ ENFOQUE ============ */}
        <section id="proceso" className={`defer-render ${wrap} py-24 lg:py-32`}>
          <div className="grid gap-14 lg:grid-cols-[.75fr_1.25fr] lg:gap-24">
            <div className="reveal">
              <p className={label}>Mi enfoque</p>
              <h2 className={h2}>Un plan para tu vida real.</h2>
              <p className={`mt-5 text-base leading-7 ${muted}`}>Tu alimentación no debería competir con tu vida. Por eso cada consulta busca convertir la nutrición en decisiones sencillas y sostenibles.</p>
            </div>
            <ol className="space-y-3">
              {STEPS.map((s) => (
                <li key={s.n} className="reveal flex gap-5 rounded-2xl border border-roseBrand-200 bg-white/60 p-5 dark:border-white/10 dark:bg-white/[.025]">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-roseBrand-600 text-sm font-bold text-white">{s.n}</span>
                  <div>
                    <h3 className="font-display text-lg font-bold">{s.title}</h3>
                    <p className={`mt-1 text-base leading-7 ${muted}`}>{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ============ CONTACTO ============ */}
        <section id="contacto" className={`defer-render ${wrap} pb-24 lg:pb-32`}>
          <div className="relative overflow-hidden rounded-[2rem] bg-roseBrand-600 px-6 py-12 text-white sm:px-10 lg:px-16 lg:py-16">
            <RingMark className="absolute -right-24 -top-24 h-80 w-80 opacity-60" />
            <div className="relative grid gap-12 lg:grid-cols-[1fr_.8fr] lg:items-center">
              <div className="reveal">
                <h2 className="max-w-2xl text-4xl leading-tight sm:text-5xl">Tu nutrición puede empezar con una conversación.</h2>
                <p className="mt-5 max-w-xl text-base leading-7 text-white/90">Escríbenos por WhatsApp, cuéntanos qué estás buscando y coordinamos tu cita en la modalidad que mejor se adapte a ti.</p>
                <div className="mt-7">
                  <a href={wa} className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-roseBrand-700 transition-colors hover:bg-roseBrand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                    <Icon icon="lucide:message-circle" className="h-4 w-4" /> Escribir por WhatsApp
                  </a>
                </div>
              </div>

              <div className="reveal space-y-3">
                {[["lucide:building-2", "Consulta presencial"], ["lucide:video", "Consulta online"]].map(([i, t]) => (
                  <a key={t} href={whatsappLink(`Hola Dra. Galán, me gustaría agendar una ${t.toLowerCase()}.`)}
                    className="flex items-center justify-between rounded-2xl bg-white/15 p-4 transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                    <span className="flex items-center gap-3"><Icon icon={i} className="h-5 w-5" /><span className="font-medium">{t}</span></span>
                    <Icon icon="lucide:chevron-right" className="h-4 w-4" />
                  </a>
                ))}
                <p className="flex items-center gap-2 pt-1 text-sm text-white/85"><Icon icon="lucide:clock-3" className="h-4 w-4" /> La doctora confirma el horario contigo.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ============ FOOTER ============ */}
      <footer className="border-t border-roseBrand-200 bg-white/50 dark:border-white/10 dark:bg-white/[.02]">
        <div className={`${wrap} py-10`}>
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-roseBrand-600 text-white">
                  <svg width="20" height="20" viewBox="0 0 22 22" fill="none" className="-rotate-90" aria-hidden="true"><circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="30 50" /><circle cx="11" cy="11" r="8" stroke="#8fe3df" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="12 50" strokeDashoffset="-34" /></svg>
                </span>
                <span className="font-semibold">{DOCTOR.name}</span>
              </div>
              <p className={`mt-3 max-w-sm text-sm leading-6 ${muted}`}>Nutrición clínica y deportiva · Consultas presenciales y online.</p>
            </div>
            <nav aria-label="Pie de página" className={`flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium ${muted}`}>
              {[["#inicio", "Inicio"], ["#sobre-mi", "Sobre mí"], ["#servicios", "Servicios"], ["#contacto", "Contacto"]].map(([h, t]) => (
                <a key={h} href={h} className={`rounded py-1 hover:text-roseBrand-700 ${ring}`}>{t}</a>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              {[["lucide:instagram", "Instagram", CONTACT.instagram], ["simple-icons:tiktok", "TikTok", CONTACT.tiktok], ["lucide:message-circle", "WhatsApp", wa]].map(([i, n, h]) => (
                <a key={n} href={h} aria-label={n} target="_blank" rel="noreferrer" className={`flex h-11 w-11 items-center justify-center rounded-full border border-roseBrand-200 text-roseBrand-700 transition-colors hover:bg-roseBrand-100 dark:border-white/10 dark:text-roseBrand-200 dark:hover:bg-white/5 ${ring}`}>
                  <Icon icon={i} className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
          <div className={`mt-8 flex flex-col gap-2 border-t border-roseBrand-200 pt-6 text-xs sm:flex-row sm:items-center sm:justify-between dark:border-white/10 ${muted}`}>
            <p>© 2027 {DOCTOR.name}. Todos los derechos reservados.</p>
            <p>La información de este sitio no sustituye una evaluación profesional individual.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

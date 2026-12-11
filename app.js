// App del celular de Cloaca Máxima Digital (11/12/2026).
// Ingreso con «nombre y apellido» + contraseña (Supabase Auth), cambio obligatorio de contraseña la primera vez,
// y descarga de la plataforma desde un depósito privado (sólo con sesión). La plataforma queda guardada en el
// teléfono y sólo se vuelve a bajar cuando cambia la versión publicada.
"use strict";
const C = window.CMD_CONFIG;
const CACHE_PLAT = "cmd-plataforma";
const $ = id => document.getElementById(id);
const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON,
  {auth: {persistSession: true, autoRefreshToken: true, storageKey: "cmd-sesion"}});

// «Juan Pérez» → «juan.perez@…» (misma regla que administrar_usuarios.py)
function correo(nombre) {
  const s = nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "");
  return s + "@" + C.DOMINIO_USUARIOS;
}
function ver(id) {
  for (const p of ["p-ingreso", "p-cambio", "p-carga"]) $(p).hidden = p !== id;
  const plat = id === null;
  $("vista").style.display = plat ? "block" : "none";
  $("menu-btn").style.display = plat ? "block" : "none";
  if (!plat) $("menu").style.display = "none";
}
const nombreDe = u => (u && u.user_metadata && u.user_metadata.nombre) || "";

// ---------- ingreso ----------
$("f-ingreso").addEventListener("submit", async ev => {
  ev.preventDefault();
  const b = ev.target.querySelector("button"); b.disabled = true; $("e-ingreso").textContent = "";
  const nombre = $("nombre").value.trim();
  try {
    const {data, error} = await sb.auth.signInWithPassword({email: correo(nombre), password: $("clave").value});
    if (error) {
      $("e-ingreso").textContent = /invalid/i.test(error.message) ? "Nombre o contraseña incorrectos."
        : /banned|disabled/i.test(error.message) ? "Este usuario está bloqueado."
        : /fetch|network/i.test(error.message) ? "Sin conexión. Probá de nuevo cuando tengas señal." : error.message;
      return;
    }
    $("clave").value = "";
    seguir(data.user);
  } finally { b.disabled = false; }
});

function seguir(user) {
  if (user.user_metadata && user.user_metadata.debe_cambiar) return pedirCambio(user, true);
  cargar(false);
}

// ---------- cambio de contraseña ----------
let cambioObligatorio = false;
function pedirCambio(user, obligatorio) {
  cambioObligatorio = obligatorio;
  $("cambio-quien").textContent = nombreDe(user);
  $("cambio-motivo").hidden = !obligatorio;
  $("cambio-cancelar").hidden = obligatorio;
  $("c1").value = $("c2").value = ""; $("e-cambio").textContent = "";
  ver("p-cambio");
}
$("cambio-cancelar").addEventListener("click", () => ver(null));
$("f-cambio").addEventListener("submit", async ev => {
  ev.preventDefault();
  const a = $("c1").value, b2 = $("c2").value;
  if (a.length < 8) return void ($("e-cambio").textContent = "Tiene que tener 8 caracteres o más.");
  if (a !== b2) return void ($("e-cambio").textContent = "Las dos no coinciden.");
  const b = ev.target.querySelector("button.principal"); b.disabled = true;
  try {
    const {error} = await sb.auth.updateUser({password: a, data: {debe_cambiar: false}});
    if (error) {
      $("e-cambio").textContent = /different|same/i.test(error.message) ? "Tiene que ser distinta de la que te pasaron."
        : /weak|short/i.test(error.message) ? "Es muy débil: probá una más larga." : error.message;
      return;
    }
    if (cambioObligatorio) cargar(false); else { ver(null); alert("Contraseña cambiada."); }
  } finally { b.disabled = false; }
});

// ---------- descarga y guardado de la plataforma ----------
async function urlFirmada(path) {
  const {data, error} = await sb.storage.from(C.BUCKET).createSignedUrl(path, 120);
  if (error) throw error;
  return data.signedUrl;
}
async function hayGuardada() {
  if (!("caches" in window)) return false;
  return !!(await (await caches.open(CACHE_PLAT)).match("plataforma.html"));
}
function progreso(txt, frac) {
  $("carga-txt").textContent = txt;
  if (frac != null) $("carga-barra").style.width = Math.round(frac * 100) + "%";
}
async function cargar(avisarSiNoHay) {
  ver("p-carga"); $("e-carga").textContent = ""; $("carga-reintentar").hidden = $("carga-salir").hidden = true;
  progreso("Buscando la última versión…", 0.02);
  let remota = null;
  try { remota = await (await fetch(await urlFirmada("version.json"), {cache: "no-store"})).json(); } catch (e) { remota = null; }
  const local = localStorage.getItem("cmd-version"), guardada = await hayGuardada();
  try {
    if (remota && (remota.version !== local || !guardada)) await descargar(remota);
    else if (!remota && !guardada) throw new Error("Sin conexión y sin una copia guardada en este teléfono.");
    else if (avisarSiNoHay && remota) alert("Ya tenés la última versión (" + remota.fecha + ").");
    await mostrar();
  } catch (e) {
    $("e-carga").textContent = e.message || String(e);
    $("carga-reintentar").hidden = $("carga-salir").hidden = false;
  }
}
$("carga-reintentar").addEventListener("click", () => cargar(false));
$("carga-salir").addEventListener("click", salir);

async function descargar(v) {
  const mb = (v.bytes_gz / 1e6).toLocaleString("es-AR", {maximumFractionDigits: 1});
  progreso(`Bajando la plataforma (${mb} MB, sólo esta vez)…`, 0.03);
  const r = await fetch(await urlFirmada(v.archivo), {cache: "no-store"});
  if (!r.ok) throw new Error("No se pudo bajar la plataforma (" + r.status + ").");
  const lector = r.body.getReader(), partes = []; let n = 0;
  for (;;) {
    const {done, value} = await lector.read(); if (done) break;
    partes.push(value); n += value.length;
    progreso(`Bajando la plataforma… ${(n / 1e6).toFixed(1)} de ${mb} MB`, 0.03 + 0.9 * Math.min(1, n / v.bytes_gz));
  }
  progreso("Descomprimiendo…", 0.95);
  const html = await new Response(new Blob(partes).stream().pipeThrough(new DecompressionStream("gzip"))).blob();
  if (html.size < 1e6) throw new Error("La descarga llegó incompleta. Probá de nuevo.");
  const cache = await caches.open(CACHE_PLAT);
  await cache.put("plataforma.html", new Response(html, {headers: {"Content-Type": "text/html; charset=utf-8"}}));
  localStorage.setItem("cmd-version", v.version);
  localStorage.setItem("cmd-version-fecha", v.fecha);
}

async function mostrar() {
  progreso("Abriendo…", 1);
  const f = $("vista");
  // con service worker listo se abre por dirección propia; si no está (navegador que no lo permite, o tarda más de
  // 3 s), se abre directo desde lo guardado: anda igual, sólo que sin la dirección «plataforma.html»
  const listo = "serviceWorker" in navigator
    ? await Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 3000))])
    : false;
  if (listo) {
    f.src = "plataforma.html?v=" + encodeURIComponent(localStorage.getItem("cmd-version") || "") + location.hash;
  } else {
    const r = await (await caches.open(CACHE_PLAT)).match("plataforma.html");
    f.src = URL.createObjectURL(await r.blob()) + location.hash;
  }
  ver(null);
  const {data} = await sb.auth.getSession();
  const u = data.session && data.session.user;
  $("menu-quien").textContent = (nombreDe(u) || "") + " · versión del " + (localStorage.getItem("cmd-version-fecha") || "?");
}

// ---------- menú ----------
$("menu-btn").addEventListener("click", () => {
  const m = $("menu"); m.style.display = m.style.display === "block" ? "none" : "block";
});
let pedidoInstalar = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); pedidoInstalar = e; $("menu-instalar").hidden = false; });
$("menu").addEventListener("click", async e => {
  const a = e.target.closest("button") && e.target.closest("button").dataset.a; if (!a) return;
  $("menu").style.display = "none";
  if (a === "actualizar") cargar(true);
  if (a === "clave") { const {data} = await sb.auth.getUser(); pedirCambio(data.user, false); }
  if (a === "instalar" && pedidoInstalar) { pedidoInstalar.prompt(); pedidoInstalar = null; $("menu-instalar").hidden = true; }
  if (a === "salir" && confirm("¿Salir? La plataforma se borra de este teléfono hasta que vuelvas a entrar.")) salir();
});
async function salir() {
  try { await sb.auth.signOut(); } catch (e) {}
  try { await caches.delete(CACHE_PLAT); } catch (e) {}
  localStorage.removeItem("cmd-version"); localStorage.removeItem("cmd-version-fecha");
  location.replace(location.pathname);
}

// ---------- arranque ----------
(async () => {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  const {data} = await sb.auth.getSession();
  if (!data.session) {
    // sin sesión: si no hay señal y quedó una copia (no se tocó «Salir»), se deja ver la copia
    if (!navigator.onLine && await hayGuardada()) return mostrar();
    return ver("p-ingreso");
  }
  if (navigator.onLine) {
    // con señal se confirma contra el servidor: si el usuario fue bloqueado o borrado, se cierra y se borra la copia
    const {data: d, error} = await sb.auth.getUser();
    if (error && error.status && error.status >= 400 && error.status < 500) return salir();
    if (d && d.user) return seguir(d.user);
  }
  seguir(data.session.user);
})();

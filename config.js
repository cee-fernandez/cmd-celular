// Datos públicos del proyecto de Supabase (la «anon key» es pública por diseño: sola no abre nada,
// porque el registro libre está apagado y el depósito sólo se lee con sesión iniciada).
window.CMD_CONFIG = {
  SUPABASE_URL: "https://huuukugcfejerzxmzvwu.supabase.co",
  SUPABASE_ANON: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh1dXVrdWdjZmVqZXJ6eG16dnd1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5OTY2NTYsImV4cCI6MjExMjU3MjY1Nn0.tJkV-uhcL4oMZXVMGSH9g5AhRO3ei3QXA7ZwEuFpy74",
  BUCKET: "plataforma",
  // el «usuario» es el nombre y apellido; por dentro Supabase necesita un correo, que se arma así y nunca recibe mails
  DOMINIO_USUARIOS: "usuarios.cmd-dircas.app"
};

/**
 * Deployment-mode flags.
 *
 * EcoTank ships in two modes:
 *  - **Lightweight (default):** a fully static client. No backend, no API key, no
 *    network calls. The deterministic engine gives intelligent recommendations,
 *    auto-design, conflicts, and the year-long simulation — all offline and free.
 *  - **Full (opt-in):** set `VITE_BACKEND=1` at build time AND deploy the server.
 *    This lights up the optional AI layer (server-proxied Anthropic) and saved
 *    designs. Even then, AI is opt-in per session (the toggle defaults off).
 *
 * Anthropic is the ONLY paid dependency for AI; RAG (Voyage) is a separate
 * explicit add-on and is never required.
 */
export const BACKEND_ENABLED = ['1', 'true'].includes(
  String(import.meta.env.VITE_BACKEND ?? '').toLowerCase(),
);

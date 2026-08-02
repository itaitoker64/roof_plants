/**
 * Native build configuration.
 *
 * On the web the page and /api/analyze share an origin, so a relative fetch
 * works. In the Android app the origin is https://localhost, which has no /api
 * route — the analysis features would fail until this points at the deployment.
 *
 *   window.RG_API_BASE = "https://your-deployment.vercel.app";
 *
 * Leaving it empty is valid: the plant log itself reads from the bundled
 * plants.json and works offline. Only the AI analysis needs this.
 */
window.RG_API_BASE = "";

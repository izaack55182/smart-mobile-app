import { PDF_LOGO_DATA_URI } from './pdf-logo';

// Módulo puro (sin módulos nativos): arma el HTML de los PDF. Así se puede probar fuera del teléfono.

/** Escapa texto de usuario (nombres, motivos, notas) antes de meterlo en el HTML del PDF. */
export const esc = (v: string | number | null | undefined) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const BASE_CSS = `
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #1c1917; font-size: 10.5px; margin: 0; padding: 26px 28px 0; }
  .head { display:flex; justify-content:space-between; align-items:center; border:1px solid #d6d3d1; border-radius: 12px; padding: 12px 16px; margin-bottom: 14px; }
  .head img { height: 34px; display:block; } .head .brand { font-size: 20px; font-weight:700; color:#255c4b; }
  .head .meta { text-align:right; font-size: 10px; color:#57534e; line-height: 1.5; } .head .meta b { display:block; font-size: 11px; letter-spacing:.5px; color:#255c4b; text-transform: uppercase; }
  .kpis { display:flex; flex-wrap:wrap; gap: 8px; margin-bottom: 4px; }
  .kpi { width: calc(25% - 6px); border:1px solid #d6d3d1; border-radius: 10px; padding: 8px 10px; }
  .kpi small { display:block; color:#57534e; font-size: 9px; margin-bottom: 3px; } .kpi b { font-size: 15px; }
  .kpi.hl { background:#255c4b; border-color:#255c4b; color:#fff; } .kpi.hl small { color: rgba(255,255,255,.8); }
  h2 { font-size: 12px; margin: 16px 0 6px; color:#255c4b; page-break-after: avoid; break-after: avoid; }
  .sub { color:#78716c; font-size: 9px; margin: -3px 0 6px; }
  .cols { display:flex; gap: 14px; align-items:flex-start; } .cols > section { flex:1; }
  table { width:100%; border-collapse: collapse; border:1px solid #d6d3d1; border-radius: 8px; overflow:hidden; }
  th { background:#f0f5f3; color:#255c4b; font-size: 9px; font-weight:700; text-align:left; padding: 6px 7px; border-bottom:1px solid #d6d3d1; }
  td { padding: 5px 7px; border-bottom: 1px solid #ececea; vertical-align: top; }
  tr:last-child td { border-bottom: 0; } td.n, th.n { text-align:right; white-space:nowrap; }
  td.nw { white-space: nowrap; }
  tr { page-break-inside: avoid; break-inside: avoid; } thead { display: table-header-group; }
  tr.total td { background:#f0f5f3; font-weight:700; border-top:1px solid #d6d3d1; }
  .muted { color:#78716c; } .pos { color:#047857; } .neg { color:#b91c1c; } .tag { color:#7c3aed; font-size: 9.5px; }
  .items div { margin-bottom: 2px; } .items .ex { color:#7c3aed; }
  .badge { display:inline-block; border-radius: 99px; padding: 1px 7px; font-size: 9px; font-weight:600; background:#ecfdf5; color:#047857; white-space:nowrap; }
  .badge.warn { background:#fffbeb; color:#b45309; } .badge.bad { background:#fef2f2; color:#b91c1c; } .badge.swap { background:#f5f3ff; color:#6d28d9; }
  .note { background:#f5f5f4; border-radius:8px; padding:8px 10px; color:#57534e; margin-top:8px; font-size:10px; }
  .foot { margin-top: 12px; margin-bottom: 0; padding: 8px 0 2px; page-break-inside: avoid; break-inside: avoid; page-break-before: avoid; break-before: avoid; border-top: 2px solid #255c4b; display:flex; line-height: 1.2; justify-content:space-between; color:#78716c; font-size: 9px; }
  section.keep { page-break-inside: avoid; break-inside: avoid; }
  h1 { font-size: 20px; margin: 0 0 2px; }
`;

/** Sección con título; `keep` evita que se parta entre hojas (para listas muy largas usar false). */
export const pdfSection = (title: string, inner: string, keep = true, subtitle?: string) =>
  `<section class="${keep ? 'keep' : ''}"><h2>${esc(title)}</h2>${subtitle ? `<div class="sub">${esc(subtitle)}</div>` : ''}${inner}</section>`;

/** Envuelve el cuerpo en el documento HTML: encabezado con logo, estilos y pie. */
export function pdfDocument(opts: { title: string; heading: string; lines?: string[]; body: string }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>
  <div class="head"><img src="${PDF_LOGO_DATA_URI}" alt="Smart Mobile" />
    <div class="meta"><b>${esc(opts.heading)}</b>${(opts.lines ?? []).map((l) => `<div>${esc(l)}</div>`).join('')}</div></div>
  ${opts.body}
  <div class="foot"><span>Smart Mobile</span><span>${esc(opts.title)}</span></div>
  </body></html>`;
}

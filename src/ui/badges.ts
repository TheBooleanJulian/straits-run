/**
 * A badge for each made-up make: its initials in one of a few plain shapes. All our own: none follows a real maker's emblem, in shape,
 * colour or lettering, and they are only shown in menus, never on a vehicle.
 */
const SHAPES = ['M24 3 43 14v20L24 45 5 34V14z', 'M5 6h38v22c0 9-9 14-19 17C14 42 5 37 5 28z', 'M24 3 45 24 24 45 3 24z', 'M10 5h28l7 19-7 19H10L3 24z', 'M6 10h36v28H6z', 'M24 4 45 40H3z'];
const NS = 'http://www.w3.org/2000/svg';
export function initials(make: string) { const w = make.split(/[\s-]+/); return (w.length > 1 ? w[0][0] + w[1][0] : make.slice(0, 2)).toUpperCase(); }
export function badge(make: string): SVGSVGElement {
  let h = 0; for (const c of make) h = (h * 31 + c.charCodeAt(0)) >>> 0; const k = h % SHAPES.length, svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'), t = document.createElementNS(NS, 'text');
  svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('aria-hidden', 'true'); p.setAttribute('d', SHAPES[k]); t.setAttribute('x', '24'); t.setAttribute('y', k === 5 ? '36' : '30'); t.setAttribute('text-anchor', 'middle'); t.textContent = initials(make); svg.append(p, t); return svg;
}

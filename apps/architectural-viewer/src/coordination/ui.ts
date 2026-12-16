import { createElement, type IconNode } from 'lucide'
export const icon = (n: IconNode) => createElement(n).outerHTML
export const escapeHTML = (text: string | number) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const button = (
  id: string,
  name: string,
  pressed?: boolean,
  label?: string,
  glyph?: IconNode,
) =>
  `<button data-cmd="${escapeHTML(id)}" ${pressed === undefined ? '' : 'aria-pressed="' + pressed + '"'} ${label ? 'title="' + escapeHTML(label) + '" aria-label="' + escapeHTML(label) + '"' : ''}>${glyph ? icon(glyph) : ''}${escapeHTML(name)}</button>`
export const opts = (id: string, title: string, values: Record<string, string>, active: string) =>
  `<div><label for="${escapeHTML(id)}">${escapeHTML(title)}</label><select id="${escapeHTML(id)}" data-key="${escapeHTML(id)}">${Object.entries(
    values,
  )
    .map(
      ([k, v]) =>
        `<option value="${escapeHTML(k)}" ${k === active ? 'selected' : ''}>${escapeHTML(v)}</option>`,
    )
    .join('')}</select></div>`
export const bar = (values: Record<string, string>, chosen: string, prefix = '') =>
  '<div class="sp-gates">' +
  Object.entries(values)
    .map(([k, v]) => button(prefix + k, v, k === chosen))
    .join('') +
  '</div>'
export const pair = (a: string, x: string | number, b: string, y: string | number) =>
  `<div class="sp-metrics"><div><small>${escapeHTML(a)}</small><strong>${escapeHTML(x)}</strong></div><div><small>${escapeHTML(b)}</small><strong>${escapeHTML(y)}</strong></div></div>`
export const rows = (v: Record<string, string | number>) =>
  '<dl>' +
  Object.entries(v)
    .map(([k, n]) => `<div><dt>${escapeHTML(k)}</dt><dd>${escapeHTML(n)}</dd></div>`)
    .join('') +
  '</dl>'
export const note = (s: string, flag = false) =>
  `<div class="${flag ? 'sp-note' : 'sp-sub'}">${escapeHTML(s)}</div>`
export const eyebrow = (s: string) => `<div class="sp-eyebrow">${escapeHTML(s)}</div>`
export const nextPair = (s: string) =>
  `<div class="co-nav">${button('prev', '←', undefined, 'Previous item')}<strong>${escapeHTML(s)}</strong>${button('next', '→', undefined, 'Next item')}</div>`
export const num = (x: number, n = 1) => x.toFixed(n)
export const m = (x: number) => x.toFixed(2) + ' m'
export const mwh = (x: number) => num(x / 1000) + ' MWh'
export const keys = (values: string[]) => Object.fromEntries(values.map((v) => [v, v]))
export type Screen = {
  title: string
  subtitle: string
  panel: string
  rail?: string
  download: () => string
  filename: string
}

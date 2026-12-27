import { document, escape, type HomepageHeader } from '../base/run-site'
import { identity } from '../identity'
import run from './run.json'

export const runLink = '<a class="lp-action" href="/run">Run Lapel</a>'
const logo = '<a href="/" class="lp-word"><img src="/brand/mark.svg" alt="" width="40" height="40">Lapel</a>'
const source = `<a href="${escape(run.repository)}">GitHub</a>`

export function header(active: 'docs' | 'run' | 'home' | 'other' = 'other'): HomepageHeader {
  const docs = active === 'docs' ? ' aria-current="page"' : ''
  const action = active === 'run' ? '' : runLink
  return {
    html: `<header class="lp-head">${logo}
      <nav aria-label="Site"><a href="/docs"${docs}>Docs</a>${source}${action}</nav>
    </header>`,
    styles: ['/lapel/site.css'],
  }
}

export function editorialPage(options: {
  title: string
  summary: string
  page: 'home' | 'docs'
  content: string
  contract: boolean
}) {
  const { title, summary, page, content, contract } = options
  const top = header(page)
  const footer = `<footer class="lp-foot">${logo}
    <nav aria-label="Footer">${page === 'home' ? '<a href="/docs">Docs</a>' : '<a href="/run">Run Lapel</a>'}
    ${contract ? '<a href="/contract">Contract</a>' : ''}${source}</nav>
  </footer>`
  const head = '<link rel="preload" as="font" type="font/woff2" crossorigin href="/brand/fonts/source-serif-4/source-serif-4-latin-opsz-normal.woff2">'
    + (page === 'docs' ? '<script src="/lapel/guides.js" defer></script>' : '')
  return document({ ...identity, band: undefined }, title, summary, '',
    `${top.html}<main class="lp-${page}">${content}</main>${footer}`, '',
    [...top.styles, `/lapel/${page}.css`], head)
}

// The public site is static. The reader and queue live in the installation.
import { contractPageHtml } from '../base/contract-page'
import { hostingPageHtml } from '../base/hosting-page'
import { runPageHtml, siteNotFoundHtml, type RunData, type SiteBuild, type SiteContext } from '../base/run-site'
import { identity } from '../identity'
import { runPricing } from '../base/run-pricing'
import { guidePages } from './docs'
import { home } from './home'
import { header } from './shell'
import run from './run.json'

export function sitePages({ contract, hosting }: Partial<SiteContext> = {}): SiteBuild {
  const data: RunData = { ...run, pricing: runPricing }
  return {
    pages: [
      { path: '/', html: home(Boolean(contract)) },
      ...guidePages(data, hosting !== undefined, Boolean(contract)),
      { path: '/run', html: runPageHtml(identity, data, contract, header('run')) },
      ...(hosting !== undefined ? [{ path: '/docs/hosting', html: hostingPageHtml(identity, data, hosting, contract, header('docs')) }] : []),
      ...(contract ? [{ path: '/contract', html: contractPageHtml(identity, data, contract, header()) }] : []),
      { path: '/404', html: siteNotFoundHtml(identity, data, contract, header()) },
    ],
    assets: ['rer-theme.css', 'fonts', 'brand', 'lapel'],
  }
}

import escapeHTML from 'escape-html'
import {type Request} from 'express'

export function linkWarningContents(
  req: Request,
  opts: {
    type: 'warn' | 'block'
    link: string
  },
): string {
  const warn = opts.type === 'warn'
  const destination = escapeHTML(opts.link)
  const title = req.__(warn ? 'Warning' : 'Blocked Link')
  const message = req.__(
    warn
      ? 'This link may violate PARA’s Community Guidelines. Proceed with caution.'
      : 'This link has been disabled because it violates PARA’s Community Guidelines.',
  )

  return `
    <div class="warning-icon" aria-hidden="true">⚠️</div>
    <h1>${escapeHTML(title)}</h1>
    <p class="warning-text">${escapeHTML(message)}</p>
    <div class="blocked-site">
      <p class="site-url">${destination}</p>
    </div>
    <div class="button-group">
      <a class="button primary" href="/">${escapeHTML(req.__('Return to PARA'))}</a>
      ${
        warn
          ? `<a class="button secondary" rel="noreferrer" href="${destination}">${escapeHTML(req.__('Continue Anyway'))}</a>`
          : ''
      }
    </div>
  `
}

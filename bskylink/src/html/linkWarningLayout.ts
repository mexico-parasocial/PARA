import escapeHTML from 'escape-html'

export function linkWarningLayout(
  title: string,
  containerContents: string,
): string {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta
          http-equiv="Cache-Control"
          content="no-store, no-cache, must-revalidate, max-age=0" />
        <meta http-equiv="Pragma" content="no-cache" />
        <meta http-equiv="Expires" content="0" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="referrer" content="no-referrer" />
        <meta name="application-name" content="PARA" />
        <title>${escapeHTML(title)}</title>
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          body {
            font-family:
              -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial,
              sans-serif;
            background-color: #ffffff;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
          }
          .container {
            width: 100%;
            max-width: 360px;
            text-align: center;
          }
          .warning-icon {
            font-size: 32px;
            margin-bottom: 16px;
          }
          h1 {
            font-size: 24px;
            font-weight: 600;
            margin-bottom: 12px;
            color: #000000;
          }
          .warning-text {
            font-size: 15px;
            color: #536471;
            line-height: 1.5;
            margin-bottom: 24px;
            padding: 0 8px;
          }
          .blocked-site {
            background-color: #f7f9fa;
            border-radius: 12px;
            padding: 16px;
            margin-bottom: 24px;
            text-align: left;
            word-break: break-all;
          }
          .site-url {
            font: 0.875rem ui-monospace, monospace;
            color: #536471;
            word-break: break-all;
            display: block;
            text-align: center;
          }
          .button-group {
            display: grid;
            gap: 8px;
          }
          .button {
            border-radius: 999px;
            padding: 12px 24px;
            font-weight: 600;
            text-decoration: none;
            transition: background-color 0.2s;
          }
          .button:focus-visible {
            outline: 2px solid #005bd1;
            outline-offset: 3px;
          }
          .primary {
            background-color: #005bd1;
            color: #fff;
          }
          .primary:hover {
            background-color: #004aa9;
          }
          .secondary {
            color: #334155;
          }
          .secondary:hover {
            background-color: #f1f5f9;
          }
          @media (max-width: 480px) {
            .warning-text {
              padding: 0 10px;
            }
            .blocked-site {
              padding: 8px;
            }
          }
        </style>
      </head>
      <body>
        <main class="container">${containerContents}</main>
      </body>
    </html>
  `
}

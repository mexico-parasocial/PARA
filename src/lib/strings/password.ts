/** An explicit hyphen must match the email code format. */
const RESET_CODE_REGEX = /^(?:[A-Z0-9]+|[A-Z0-9]{5}-[A-Z0-9]{5})$/i

export function checkAndFormatResetCode(code: string): string | false {
  const fixed = code.trim().toUpperCase()
  if (!RESET_CODE_REGEX.test(fixed)) return false

  // Insert the email separator at submission. Numeric TOTP codes keep their zeros.
  return fixed.length === 10 ? `${fixed.slice(0, 5)}-${fixed.slice(5)}` : fixed
}

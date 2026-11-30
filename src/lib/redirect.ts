/** Only allow same-site relative redirects (e.g. after sign-in). */
export const safeRedirect = (target: string | undefined) =>
  target && target.startsWith('/') && !target.startsWith('//') ? target : '/dashboard'

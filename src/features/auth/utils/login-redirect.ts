const knownProtectedPaths = new Set([
  '/',
  '/users',
  '/users/',
  '/users/profile',
])

export function resolveSafeLoginRedirect(
  candidate?: string,
  origin = typeof window === 'undefined'
    ? 'http://localhost'
    : window.location.origin,
): string {
  if (!candidate || candidate.startsWith('//') || candidate.includes('\\')) {
    return '/'
  }

  try {
    const destination = new URL(candidate, origin)
    if (
      destination.origin !== origin ||
      !['http:', 'https:'].includes(destination.protocol) ||
      destination.username ||
      destination.password
    ) {
      return '/'
    }

    const path = destination.pathname
    const pathKey = path === '/users/' ? '/users' : path
    if (
      path === '/login' ||
      path.startsWith('/login/') ||
      !knownProtectedPaths.has(pathKey)
    ) {
      return '/'
    }

    return path + destination.search + destination.hash
  } catch {
    return '/'
  }
}

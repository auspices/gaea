// Some cached Atlas originals lack CORS headers. Relay only public files,
// never credentials, upstream redirects or executable response headers.
export default async function atlasOriginal(request: Request) {
  const { pathname } = new URL(request.url)
  const path = pathname.slice('/__atlas-original'.length)
  if (request.method !== 'GET' || !/^\/\d+\/[^/]+$/.test(path))
    return new Response(null, { status: 404 })

  const upstream = await fetch('https://static.atlas.auspic.es' + path, {
    signal: request.signal,
    redirect: 'error',
    credentials: 'omit',
  })
  if (!upstream.ok) return new Response(null, { status: upstream.status })
  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': 'attachment',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'",
    },
  })
}

export const config = { path: '/__atlas-original/*' }

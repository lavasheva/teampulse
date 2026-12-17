import { INestApplication, ValidationPipe } from '@nestjs/common'
import { raw, static as serveStatic, type Request, type Response, type NextFunction } from 'express'
import { join } from 'node:path'

export function configureApp(app: INestApplication) {
  // Enabled only for deployment behind the single private Caddy proxy.
  if (process.env.TRUST_PROXY_HOPS === '1') app.getHttpAdapter().getInstance().set('trust proxy', 1)
  // Register before Nest's JSON parser: signatures are checked against the original bytes.
  app.use('/api/webhooks/github', raw({ type: 'application/json', limit: '2mb' }))
  app.setGlobalPrefix('api')
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173', credentials: true })
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
  // Authenticated responses and invitation tokens must not enter shared caches.
  app.use((_req: unknown, res: { setHeader(name: string, value: string): void }, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    next()
  })

  // Optional same-origin static UI for platforms that expose only one web service.
  const webRoot = process.env.TEAMPULSE_WEB_ROOT
  if (webRoot) {
    const assets = serveStatic(join(webRoot, 'assets'), { index: false, redirect: false,
      setHeaders: res => res.setHeader('Cache-Control', 'public, max-age=31536000, immutable') })
    const web = serveStatic(webRoot, { index: false, redirect: false })
    app.use((req: Request, res: Response, next: NextFunction) => {
      const path = req.path.toLowerCase()
      if (path === '/api' || path.startsWith('/api/') || !['GET', 'HEAD'].includes(req.method)) return next()
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('X-Frame-Options', 'DENY')
      if (path.startsWith('/assets/')) {
        req.url = req.url.slice('/assets'.length)
        return assets(req, res, error => { if (error) return next(error); res.sendStatus(404) })
      }
      web(req, res, error => {
        if (error || req.path.split('/').at(-1)?.includes('.') || !req.accepts('html')) return next(error)
        res.sendFile(join(webRoot, 'index.html'), { cacheControl: false }, failure => { if (failure) next(failure) })
      })
    })
  }
}

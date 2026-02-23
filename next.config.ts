import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  eslint: {
    ignoreDuringBuilds: true,
  },
  webpack: (config) => {
    // pdfjs-dist v5 solo distribuye .mjs (no hay build CJS).
    // Webpack 5 trata .mjs como ESM y añade __webpack_require__.r(exports),
    // que falla porque pdf.mjs ya es un bundle webpack pre-compilado.
    // Solución doble:
    //   1) Excluir pdfjs-dist de cualquier regla ESM existente (incluyendo oneOf)
    //   2) Agregar regla explícita con javascript/auto (last wins)

    function excludePdfjsFromRule(rule: any) {
      if (!rule?.test) return
      const testStr: string = rule.test.source ?? rule.test.toString()
      if (!testStr.includes('mjs') && !testStr.includes('m?js')) return
      const orig = rule.exclude
      rule.exclude = (resourcePath: string) => {
        if (resourcePath.includes('pdfjs-dist')) return true
        if (!orig) return false
        if (typeof orig === 'function') return orig(resourcePath)
        if (orig instanceof RegExp) return orig.test(resourcePath)
        if (Array.isArray(orig)) {
          return orig.some((e: any) =>
            e instanceof RegExp ? e.test(resourcePath)
            : typeof e === 'function' ? e(resourcePath)
            : false
          )
        }
        return false
      }
    }

    for (const rule of config.module.rules) {
      if (!rule) continue
      excludePdfjsFromRule(rule)
      if ((rule as any).oneOf) (rule as any).oneOf.forEach(excludePdfjsFromRule)
    }

    config.module.rules.push({
      test: /\.mjs$/,
      include: (resourcePath: string) => resourcePath.includes('pdfjs-dist'),
      type: 'javascript/auto',
      resolve: { fullySpecified: false },
    })

    // Evitar que webpack intente resolver `canvas` (dependencia opcional de pdfjs)
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
    }
    return config
  },
}

export default nextConfig

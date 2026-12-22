import type { NextConfig } from 'next'

// Exportación estática: el sistema se publica como archivos en el hosting (Hostinger)
// con la API en PHP (public/api) y los datos en MySQL. Las cabeceras de seguridad van en public/.htaccess.
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
}

export default nextConfig

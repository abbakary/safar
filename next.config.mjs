/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  allowedDevOrigins: [
    '**.europe-west1.run.app',
    '**.run.app',
    'ais-dev-x7ywvlmouamm6fuc5us4tb-469315001009.europe-west1.run.app',
  ],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig

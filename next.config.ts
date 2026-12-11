import withPWAInit from 'next-pwa'
import defaultCache from 'next-pwa/cache'

const isDev =
  process.env.NODE_ENV === 'development'

const withPWA = withPWAInit({

  dest: 'public',

  disable: isDev,

  // The App Router registers the generated worker from the root layout.
  register: false,

  skipWaiting: true,

  runtimeCaching: [
    {
      urlPattern: ({ request }: { request: Request }) =>
        request.headers.has('authorization') || request.headers.has('apikey'),
      handler: 'NetworkOnly',
    },
    ...defaultCache,
  ],

})

const nextConfig = {

  reactStrictMode: false,

}

export default withPWA(nextConfig)

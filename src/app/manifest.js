export default function manifest() {
  return {
    name: 'PBS Bisu',
    short_name: 'PBS',
    description: 'Ecommerce Site for BISU',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      {
        src: '/logo.png',
        sizes: '500x500',
        type: 'image/png',
        purpose: 'any maskable'
      }
    ],
  }
}

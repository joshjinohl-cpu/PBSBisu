export default function manifest() {
  return {
    name: 'PBS Bisu',
    short_name: 'PBS',
    description: 'Ecommerce Site for BISU',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      {
        src: '/logo.png',
        sizes: 'any',
        type: 'image/png',
        purpose: 'any maskable'
      }
    ],
  }
}

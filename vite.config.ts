import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Local development configuration:
//    docker and Kubernetes will use an Nginx reverse proxy
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/users': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },

      // Content service (TODO)

      // Progress service (TODO)

      // Recommendations service (TODO)
    },
  },
})

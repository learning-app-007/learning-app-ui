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

      '/api/content': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
      },

      '/api/progress': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
      },

      '/api/recommendations': {
        target: 'http://127.0.0.1:8003',
        changeOrigin: true,
      },
    },
  },
})

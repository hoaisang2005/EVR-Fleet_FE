import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'node:url'

const sourceDirectory = fileURLToPath(new URL('./src', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': sourceDirectory,
      '@components': path.join(sourceDirectory, 'components'),
      '@pages': path.join(sourceDirectory, 'pages'),
      '@services': path.join(sourceDirectory, 'services'),
      '@utils': path.join(sourceDirectory, 'utils'),
      '@contexts': path.join(sourceDirectory, 'contexts'),
      '@assets': path.join(sourceDirectory, 'assets'),
    },
  },
})

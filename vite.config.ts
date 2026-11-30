import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { phoneCamera } from './vite-plugins/phoneCamera'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), phoneCamera()],
})

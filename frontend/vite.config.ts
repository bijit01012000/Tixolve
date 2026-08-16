import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // sockjs-client (used by the notifications STOMP transport) references the
  // Node-style `global` object, which Vite doesn't define in the browser.
  // Alias it to `globalThis` so the bundle runs without a "global is not defined" error.
  define: {
    global: 'globalThis',
  },
})

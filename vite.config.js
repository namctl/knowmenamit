import { defineConfig } from 'vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderIndex, writeStaticAssets } from './scripts/render.mjs'

const contentDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'content')

export default defineConfig({
  plugins: [
    {
      name: 'content-pipeline',
      buildStart() {
        writeStaticAssets()
      },
      configureServer(server) {
        writeStaticAssets()
        server.watcher.add(contentDir)
        server.watcher.on('change', (file) => {
          if (file.startsWith(contentDir)) {
            writeStaticAssets()
            server.ws.send({ type: 'full-reload' })
          }
        })
      },
      transformIndexHtml(html) {
        return renderIndex(html)
      },
    },
  ],
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: { three: ['three'], gsap: ['gsap'] },
      },
    },
  },
})

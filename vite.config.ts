import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import obfuscator from 'vite-plugin-javascript-obfuscator';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      base: './',
      server: {
        port: 3000,
        host: '0.0.0.0',
        proxy: {
          '/api/groq': {
            target: 'https://api.groq.com',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api\/groq/, '/openai/v1/chat/completions')
          }
        }
      },
      build: {
        target: 'esnext', // Use modern JS features supported by Electron (Chromium)
        minify: 'esbuild', // Faster minification
        reportCompressedSize: false, // Speed up build
        rollupOptions: {
            output: {
                manualChunks: {
                    vendor: ['react', 'react-dom', 'lucide-react'],
                    charts: ['recharts', 'apexcharts', 'react-apexcharts'],
                    utils: ['xlsx', 'jspdf', 'jspdf-autotable']
                }
            }
        }
      },
      plugins: [
        react(),
        // Obfuscator: Optimized for Performance (Production Only)
        mode === 'production' ? obfuscator({
          compact: true,
          controlFlowFlattening: false, // DISABLED: Heavy performance cost
          deadCodeInjection: false,     // DISABLED: Increases bundle size dramatically
          debugProtection: false,
          disableConsoleOutput: true,
          identifierNamesGenerator: 'hexadecimal',
          log: false,
          numbersToExpressions: false,  // DISABLED: Minor perf hit
          renameGlobals: false,
          selfDefending: false,         // DISABLED: Can cause freezing/crashes
          simplify: true,
          splitStrings: true,
          splitStringsChunkLength: 10,
          stringArray: true,
          stringArrayCallsTransform: false, // DISABLED: heavy runtime cost
          stringArrayEncoding: ['base64'],
          stringArrayIndexShift: true,
          stringArrayRotate: true,
          stringArrayShuffle: true,
          stringArrayWrappersCount: 1,
          stringArrayThreshold: 0.5,    // REDUCED: Balance security/perf
          transformObjectKeys: false,   // DISABLED: safely
          unicodeEscapeSequence: false
        }) : []
      ],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});

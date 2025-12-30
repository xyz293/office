import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import * as path from 'path';
import {resolve} from 'path';
import dts from "vite-plugin-dts";

export default defineConfig({
  plugins: [
    react(),
    dts({
      outDir: './dist',
      insertTypesEntry: true, // 生成类型入口
      include: ['src/**/*'],// 包含所有源文件
      // 添加路径解析配置
      compilerOptions: {
        allowImportingTsExtensions: true
      }
    })
  ],
  resolve: {
    // 确保 Vite 能解析 .tsx 文件
    extensions: ['.tsx', '.ts', '.js', '.jsx'],
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@public': path.resolve(__dirname, './public'),
    },
  },
  build: {
    lib: {
      entry: resolve('./src/index.ts'), // 组件库入口
      name: 'IPNGasDesign', // 全局变量名
      fileName: (format) => `index.${format}.js`
    },
    rollupOptions: {
      // 外部化依赖，避免打包进库
      external: ['react', 'react-dom', 'antd', '@ant-design/icons', 'react/jsx-runtime'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          antd: 'antd',
          '@ant-design/icons': 'icons',
          'react/jsx-runtime': 'jsxRuntime'
        },
        preserveModules: false
      }
    },
    cssCodeSplit: true,
    sourcemap: true,
    minify: false
  },
  css: {
    preprocessorOptions: {
      less: {
        javascriptEnabled: true,
        additionalData: `@import "src/styles/theme.less";`
      }
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5000,
    open: true, // 可选，启动后自动打开浏览器
    proxy: {},
  }
})
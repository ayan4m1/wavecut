import terser from '@rollup/plugin-terser';
import typescript from '@rollup/plugin-typescript';
import { nodeExternals } from 'rollup-plugin-node-externals';

export default {
  input: './src/index.ts',
  output: {
    dir: './lib',
    format: 'esm'
  },
  plugins: [nodeExternals(), typescript(), terser()]
};

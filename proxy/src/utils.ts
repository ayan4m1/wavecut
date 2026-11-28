// import { createRequire } from 'node:module';

// import { getLogger } from './logging.ts';

// function packageVersion(): string {
//   try {
//     const { version } = createRequire(import.meta.url)('../package.json') as {
//       version: string;
//     };

//     return version;
//   } catch {
//     // the User-Agent is cosmetic, so never let a missing manifest halt startup
//     return 'unknown';
//   }
// }

// const log = getLogger('utils');
// const userAgent = `wavecut-cors-proxy/${packageVersion()} (+https://github.com/ayan4m1/wavecut)`;

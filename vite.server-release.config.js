import config from './vite.config.js'
export default {...config,build:{...config.build,copyPublicDir:false,outDir:'../deploy/mapplus-20261113/build',emptyOutDir:true}}

import { defineConfig,devices } from '@playwright/test'
export default defineConfig({
 testDir:'./tests/browser',
 fullyParallel:true,
 workers:2,
 use:{
  baseURL:'http://127.0.0.1:4173/sap-mentoring-lab/',
  launchOptions:process.env.SAP_CHROMIUM_PATH?{executablePath:process.env.SAP_CHROMIUM_PATH}:undefined,
 },
 projects:[{name:'desktop',use:{...devices['Desktop Chrome']}},{name:'mobile',use:{...devices['Pixel 7']}}],
 webServer:{
  command:'npm run preview -- --host 127.0.0.1 --bypass-lock --base /sap-mentoring-lab/',
  url:'http://127.0.0.1:4173/sap-mentoring-lab/',
  reuseExistingServer:!process.env.CI,
 },
})

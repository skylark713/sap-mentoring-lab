import { defineConfig,devices } from '@playwright/test'
export default defineConfig({
 testDir:'./tests/browser',
 fullyParallel:true,
 workers:2,
 use:{
  baseURL:'http://127.0.0.1:4173/sap-mentoring-lab/',
  launchOptions:process.env.SAP_CHROMIUM_PATH?{executablePath:process.env.SAP_CHROMIUM_PATH}:undefined,
 },
 projects:[
  {name:'desktop-1366',use:{...devices['Desktop Chrome'],viewport:{width:1366,height:768}}},
  {name:'desktop-1440',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:900}}},
  {name:'desktop-1680',use:{...devices['Desktop Chrome'],viewport:{width:1680,height:900}}},
  {name:'desktop-1920',use:{...devices['Desktop Chrome'],viewport:{width:1920,height:1080}}},
  {name:'tablet',use:{...devices['iPad Mini'],browserName:'chromium'}},
  {name:'mobile',use:{...devices['Pixel 7']}},
 ],
 webServer:{
  command:'npm run preview -- --host 127.0.0.1 --bypass-lock --base /sap-mentoring-lab/',
  url:'http://127.0.0.1:4173/sap-mentoring-lab/',
  reuseExistingServer:!process.env.CI,
 },
})

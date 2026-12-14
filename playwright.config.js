import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./e2e',
  reporter:'list',
  retries:0,
  use:{baseURL:'http://127.0.0.1:4191',acceptDownloads:true},
  webServer:{command:'node scripts/serve-evidence.mjs',env:{PORT:'4191'},url:'http://127.0.0.1:4191/',reuseExistingServer:false},
  projects:[{name:'escritorio',use:{viewport:{width:1366,height:840}}},{name:'movil',use:{viewport:{width:390,height:844}}}]
});

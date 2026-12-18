import {test,expect} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
const out='.superpowers/migracao-final/publicas'
test('landing pública 375/1440 auditada no documento exibido no iframe',async({page})=>{
 await page.goto('/')
 await expect(page.getByTitle('Selekta Cakes')).toHaveAttribute('src','/selekta-cakes-landing.html')
 await page.goto('/selekta-cakes-landing.html')
 for(const width of [375,1440]) {
  await page.setViewportSize({width,height:width===375?812:1000});await page.evaluate(()=>document.fonts.ready)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
  expect(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))).toEqual([])
  await page.screenshot({path:`${out}/landing-${width}.png`,fullPage:true,animations:'disabled'})
 }
})
test('biblioteca protegida e redirecionamento por perfil preservados',async({page})=>{
 await page.goto('/design-system');await expect(page).toHaveURL(/\/login/)
 expect((await page.request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 await page.goto('/sistema');await expect(page).toHaveURL('/admin/dashboard')
 await page.goto('/design-system')
 for(const width of [375,1440]) {
  await page.setViewportSize({width,height:width===375?812:1000});await page.evaluate(()=>document.fonts.ready)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
  expect(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([])
  await page.screenshot({path:`${out}/design-system-${width}.png`,fullPage:true,animations:'disabled',style:'nextjs-portal{display:none!important}'})
 }
})

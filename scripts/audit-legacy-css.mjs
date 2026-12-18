import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import postcss from 'postcss'
import ts from 'typescript'
const out='.superpowers/migracao-final';fs.mkdirSync(out,{recursive:true})
const orphan=['src/components/PedidoList.tsx','src/components/PedidoForm.tsx','src/components/InternalHeader.tsx','src/components/InternalNav.tsx']
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name).replaceAll('\\','/')])
const source=walk('src').filter(f=>/\.(jsx?|tsx?)$/.test(f)&&!orphan.includes(f)).map(f=>({file:f,text:fs.readFileSync(f,'utf8')}))
const unused=['label','input','btn-primary','btn-secondary','btn-danger','route-company','toolbar','form-grid','table-wrap','badge','actions','error-msg','page-header']
// Class tokens only; sc-* class names are intentionally distinct.
function classes(file) {
 const result=[];const root=ts.createSourceFile(file.file,file.text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
 function visit(node) {
  if(ts.isJsxAttribute(node)&&node.name.getText(root)==='className'&&node.initializer) {
   if(ts.isStringLiteral(node.initializer))result.push(...node.initializer.text.split(/\s+/))
   else if(ts.isJsxExpression(node.initializer)&&node.initializer.expression){
    const value=node.initializer.expression
    if(ts.isStringLiteral(value)||ts.isNoSubstitutionTemplateLiteral(value))result.push(...value.text.split(/\s+/))
    else if(ts.isTemplateExpression(value)){result.push(...value.head.text.split(/\s+/));for(const part of value.templateSpans)result.push(...part.literal.text.split(/\s+/))}
   }
  }
  ts.forEachChild(node,visit)
 }
 visit(root);return result
}
const classMap=source.map(file=>({...file,classes:classes(file)}))
const consumers=token=>classMap.filter(f=>f.classes.includes(token)).map(f=>f.file)
const couponSources=source.filter(f=>['src/features/gestao/Coupon.jsx','src/features/gestao/Brand.jsx'].includes(f.file))
const tagProof=['h1','h2','input','select','main'].map(tag=>({tag,consumers:couponSources.filter(f=>new RegExp('<'+tag+'(?:\\s|>)').test(f.text)).map(f=>f.file)}))
if(tagProof.some(row=>row.consumers.length))throw Error('Legacy tag still used by coupon')
const proof=unused.map(token=>({token,consumers:consumers(token)}))
for(const row of proof)if(row.consumers.length)throw Error('Consumer retained: '+JSON.stringify(row))
const removed=[]
const unusedTagSelectors=['.gestao h1','.gestao h2','.gestao input','.gestao select','.gestao .bg-brand-50','.gestao main.max-w-lg','.gestao main.max-w-2xl',".gestao [style*='grid-template-columns']"]
for(const file of ['src/features/gestao/styles.css','src/app/globals.css']) {
 const root=postcss.parse(execFileSync('git',['show',`a1dc5e8:${file}`],{encoding:'utf8'}))
 root.walkRules(rule=>{
  // Never modify any print at-rule, even if its selector appears unused.
  let parent=rule.parent;while(parent){if(parent.type==='atrule'&&parent.params?.includes('print'))return;parent=parent.parent}
  const safe=rule.selector.split(',').every(selector=>unused.some(token=>new RegExp('\\.'+token+'(?![\\w-])').test(selector))||unusedTagSelectors.includes(selector.trim()))
  if(safe){removed.push({file,selector:rule.selector});rule.remove()}
 })
 root.walkAtRules(rule=>{if(rule.nodes&&!rule.nodes.length)rule.remove()})
 const cleaned=root.toString()
  .replace('Compatibilidade apenas para telas ainda não migradas. Não usar em componentes novos.','Compatibilidade exclusiva do cupom protegido. As telas operacionais usam o design system.')
  .replace('/* Botões grandes para toque mobile */','/* A classe card ainda é consumida pelo cupom protegido. */')
 fs.writeFileSync(file,cleaned)
}
// Only definitions/self-contained dead chain remain: no entrypoint imports these modules.
const orphanProof=orphan.map(file=>({file,consumers:source.filter(f=>f.text.includes('@/components/'+path.basename(file,'.tsx'))||f.text.includes("'./"+path.basename(file,'.tsx')+"'")).map(f=>f.file)}))
if(orphanProof.some(x=>x.consumers.length))throw Error('Orphan module still imported')
fs.writeFileSync(`${out}/css-consumers.json`,JSON.stringify({proof,tagProof,removed,orphanProof,print:'all print at-rules preserved'},null,2))
console.log(JSON.stringify({removedRules:removed.length,orphanProof},null,2))

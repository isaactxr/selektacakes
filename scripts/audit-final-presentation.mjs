import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import {execFileSync} from 'node:child_process'
import postcss from 'postcss'
const base='.superpowers/migracao-final';fs.mkdirSync(base,{recursive:true})
const print=css=>{const blocks=[];postcss.parse(css).walkAtRules('media',node=>{if(node.params==='print')blocks.push(node.toString())});return blocks}
const immutable=['src/features/gestao/Coupon.jsx','src/features/gestao/Brand.jsx','src/features/gestao/coupon-print.css','src/features/gestao/print-scope.css']
const printProof=[]
for(const file of [...immutable,'src/features/gestao/styles.css','src/components/design-system/components.css']){
 const before=execFileSync('git',['show',`a1dc5e8:${file}`],{encoding:'utf8'}).replaceAll('\r\n','\n')
 const now=fs.readFileSync(file,'utf8').replaceAll('\r\n','\n')
 const same=immutable.includes(file)?before===now:JSON.stringify(print(before))===JSON.stringify(print(now))
 if(!same)throw Error('Impressão mudou: '+file)
 printProof.push({file,comparison:immutable.includes(file)?'whole file':'all print blocks',identical:true})
}
fs.writeFileSync(`${base}/print-preservation.json`,JSON.stringify({against:'a1dc5e8',files:printProof},null,2))
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name).replaceAll('\\','/')])
const sources=walk('src').filter(f=>/\.(jsx?|tsx?)$/.test(f))
const findings=[]
for(const file of sources){const text=fs.readFileSync(file,'utf8');for(const [kind,re]of [['currencyLabel',/label[=:]\s*["'][^"'\n]*\(R\$\)/g],['oldComponent',/\bInternal(?:Header|Nav)\b/g],['magenta',/#(?:ff00ff|d946ef|ec4899|db2777|e91e63)\b/gi]])for(const match of text.matchAll(re))findings.push({file,kind,line:text.slice(0,match.index).split('\n').length,text:match[0]})}
if(findings.length)throw Error(JSON.stringify(findings))
const routes=walk('src/app').filter(f=>/\/page\.(tsx|jsx)$/.test(f)).map(f=>f.replace('src/app','').replace(/\/page\.(tsx|jsx)$/,'')||'/')
fs.writeFileSync(`${base}/route-audit.json`,JSON.stringify({routes,findings,exceptions:['Landing pública mantém desenho de marketing próprio, com correções ARIA/foco.','Menu pertence ao AppShell DS móvel; InternalHeader removido.','Dashboard e Admin são nomes aprovados; marcas Google Maps, Waze e WhatsApp mantidas.','ISO em estado/payload/input escondido não é texto apresentado; datas exibidas usam helpers.','Cupom preserva textos, telefone e plurais originais por contrato de impressão.','Chave Pix é dado sem tipo discriminado; não inferir CPF versus telefone para alterar sua apresentação.'],physicalPaper:'pendente'},null,2))
console.log(`PASS: ${routes.length} rotas inventariadas, 6 provas de impressão, zero sobras bloqueantes.`)

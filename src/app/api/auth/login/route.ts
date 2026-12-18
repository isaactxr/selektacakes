import { NextRequest, NextResponse } from 'next/server'
import crypto from 'node:crypto'
import {getDatabase} from '@/lib/gestao/database'
import {
  SESSION_COOKIE_NAME,
  autenticarUsuario,
  criarSessao,
  getSessionCookieOptions,
} from '@/lib/auth'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const usuario = typeof body?.usuario === 'string' ? body.usuario.trim().toLowerCase() : ''
  const senha = typeof body?.senha === 'string' ? body.senha : ''

  if (!usuario || !senha) {
    return NextResponse.json({ erro: 'Informe usuario e senha.' }, { status: 400 })
  }

  const db=await getDatabase()
  const chave=crypto.createHash('sha256').update(usuario).digest('hex')
  const attempt=(await db.query("INSERT INTO gestao.login_tentativas(chave,quantidade) VALUES($1,1) ON CONFLICT(chave) DO UPDATE SET quantidade=CASE WHEN gestao.login_tentativas.janela<now()-interval '15 minutes' THEN 1 ELSE gestao.login_tentativas.quantidade+1 END,janela=CASE WHEN gestao.login_tentativas.janela<now()-interval '15 minutes' THEN now() ELSE gestao.login_tentativas.janela END RETURNING quantidade",[chave])).rows[0]
  if(attempt.quantidade>10)return NextResponse.json({erro:'Muitas tentativas. Aguarde 15 minutos.'},{status:429})
  const autenticado = await autenticarUsuario(usuario, senha)
  if (!autenticado) {
    return NextResponse.json({ erro: 'Usuario ou senha invalidos.' }, { status: 401 })
  }

  const token = await criarSessao(autenticado.id)
  await db.query('DELETE FROM gestao.login_tentativas WHERE chave=$1',[chave])
  const expiraEm = new Date()
  expiraEm.setDate(expiraEm.getDate() + 7)

  const res = NextResponse.json({ usuario: autenticado })
  res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(expiraEm))
  const company=(await db.query('SELECT empresa_id FROM gestao.usuarios_empresas WHERE usuario_id=$1 ORDER BY empresa_id LIMIT 1',[autenticado.id])).rows[0]?.empresa_id
  res.cookies.set('gestao_empresa',company||'',{sameSite:'lax',path:'/',secure:process.env.NODE_ENV==='production'})
  return res
}

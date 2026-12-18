// Unified persistence facade. Legacy JSON/Supabase data is read only by migration tools.
import {getDatabase} from '@/lib/gestao/database'
import {saveUser,deleteUser} from '@/lib/gestao/auth-repository'
import type {Usuario,SessaoUsuario} from '@/types'
export async function lerUsuarios(options?:{incluirInativos?:boolean}):Promise<Usuario[]> {
 const db=await getDatabase();return (await db.query(`SELECT payload FROM gestao.usuarios ${options?.incluirInativos?'':'WHERE ativo'} ORDER BY usuario`)).rows.map(x=>x.payload)
}
export async function salvarUsuario(user:Usuario){return saveUser(await getDatabase(),user)}
export async function excluirUsuario(id:string){return deleteUser(await getDatabase(),id)}
export async function salvarUsuarios(users:Usuario[]){for(const u of users)await salvarUsuario(u)}
export async function buscarUsuarioPorUsuario(login:string):Promise<Usuario|null>{const db=await getDatabase();return (await db.query('SELECT payload FROM gestao.usuarios WHERE usuario=$1 AND ativo',[login.trim().toLowerCase()])).rows[0]?.payload||null}
export async function lerSessoes():Promise<SessaoUsuario[]>{const db=await getDatabase();return (await db.query('SELECT payload FROM gestao.sessoes WHERE expira_em>now()')).rows.map(x=>x.payload)}
export async function criarSessaoPersistida(s:SessaoUsuario){const db=await getDatabase();await db.query('INSERT INTO gestao.sessoes(id,usuario_id,token_hash,expira_em,payload) VALUES($1,$2,$3,$4,$5)',[s.id,s.usuarioId,s.tokenHash,s.expiraEm,s])}
export async function removerSessaoPorTokenHash(hash:string){const db=await getDatabase();await db.query('DELETE FROM gestao.sessoes WHERE token_hash=$1',[hash])}
export async function removerSessoesPorUsuarioId(id:string){const db=await getDatabase();await db.query('DELETE FROM gestao.sessoes WHERE usuario_id=$1',[id])}
export async function removerSessoesExpiradas(){const db=await getDatabase();await db.query('DELETE FROM gestao.sessoes WHERE expira_em<=now()')}

'use client'

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { formatDate } from '@/lib/formatters'
import type { PerfilUsuario } from '@/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  PageHeader,
  Skeleton,
  StatCard,
  Toast,
  useConfirmation,
} from '@/components/design-system/components'

type UsuarioAdmin = {
  id: string
  nome: string
  usuario: string
  perfil: PerfilUsuario
  ativo: boolean
  criadoEm: string
  atualizadoEm: string
}

type UsuarioAtual = {
  id: string
  nome: string
  usuario: string
  perfil: PerfilUsuario
}

type Feedback = { tipo: 'ok' | 'erro'; msg: string } | null

type FormUsuario = {
  nome: string
  usuario: string
  perfil: PerfilUsuario
  ativo: boolean
  senha: string
  confirmacaoSenha: string
}

const FORM_USUARIO_INICIAL: FormUsuario = {
  nome: '',
  usuario: '',
  perfil: 'entregador',
  ativo: true,
  senha: '',
  confirmacaoSenha: '',
}

function formatarData(dataIso: string): string { return formatDate(dataIso) }

function perfilLabel(perfil: PerfilUsuario): string {
  return perfil === 'admin' ? 'Administrador' : 'Entregador'
}

async function lerErro(res: Response): Promise<string> {
  const data = await res.json().catch(() => null)
  return data?.erro ?? data?.error ?? 'Nao foi possivel concluir a operacao.'
}

export default function UsuariosPage() {
  const { confirm, dialog: confirmationDialog } = useConfirmation()
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [usuarioAtual, setUsuarioAtual] = useState<UsuarioAtual | null>(null)
  const [busca, setBusca] = useState('')
  const [perfilFiltro, setPerfilFiltro] = useState<'todos' | PerfilUsuario>(
    'todos',
  )
  const [statusFiltro, setStatusFiltro] = useState<
    'todos' | 'ativos' | 'inativos'
  >('todos')
  const [mostrarForm, setMostrarForm] = useState(false)
  const [form, setForm] = useState<FormUsuario>(FORM_USUARIO_INICIAL)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({
    nome: '',
    usuario: '',
    perfil: 'entregador' as PerfilUsuario,
  })
  const [senhaId, setSenhaId] = useState<string | null>(null)
  const [senhaForm, setSenhaForm] = useState({
    senha: '',
    confirmacaoSenha: '',
  })
  const [salvando, setSalvando] = useState(false)

  const mostrarFeedback = (tipo: 'ok' | 'erro', msg: string) => {
    setFeedback({ tipo, msg })
    setTimeout(() => setFeedback(null), 3500)
  }

  const carregarUsuarios = useCallback(async () => {
    try {
      const res = await fetch('/api/usuarios')
      if (!res.ok) throw new Error(await lerErro(res))
      const data = await res.json()
      setUsuarios(data)
    } catch (error) {
      mostrarFeedback(
        'erro',
        error instanceof Error ? error.message : 'Erro ao carregar usuarios.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  const carregarUsuarioAtual = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me')
      if (!res.ok) return
      const data = await res.json()
      setUsuarioAtual(data.usuario)
    } catch {
      setUsuarioAtual(null)
    }
  }, [])

  useEffect(() => {
    carregarUsuarioAtual()
    carregarUsuarios()
  }, [carregarUsuarioAtual, carregarUsuarios])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return usuarios.filter((usuario) => {
      const texto = `${usuario.nome} ${usuario.usuario}`.toLowerCase()
      if (termo && !texto.includes(termo)) return false
      if (perfilFiltro !== 'todos' && usuario.perfil !== perfilFiltro)
        return false
      if (statusFiltro === 'ativos' && !usuario.ativo) return false
      if (statusFiltro === 'inativos' && usuario.ativo) return false
      return true
    })
  }, [usuarios, busca, perfilFiltro, statusFiltro])

  const totalAdmins = usuarios.filter(
    (usuario) => usuario.perfil === 'admin',
  ).length
  const totalEntregadores = usuarios.filter(
    (usuario) => usuario.perfil === 'entregador',
  ).length
  const totalAtivos = usuarios.filter((usuario) => usuario.ativo).length
  const totalInativos = usuarios.length - totalAtivos

  async function handleCriar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSalvando(true)
    try {
      const res = await fetch('/api/usuarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) throw new Error(await lerErro(res))
      mostrarFeedback('ok', 'Usuario criado com sucesso.')
      setForm(FORM_USUARIO_INICIAL)
      setMostrarForm(false)
      await carregarUsuarios()
    } catch (error) {
      mostrarFeedback(
        'erro',
        error instanceof Error ? error.message : 'Erro ao criar usuario.',
      )
    } finally {
      setSalvando(false)
    }
  }

  function iniciarEdicao(usuario: UsuarioAdmin) {
    setEditandoId(usuario.id)
    setSenhaId(null)
    setEditForm({
      nome: usuario.nome,
      usuario: usuario.usuario,
      perfil: usuario.perfil,
    })
  }

  async function handleEditar(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    setSalvando(true)
    try {
      const res = await fetch(`/api/usuarios/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      })
      if (!res.ok) throw new Error(await lerErro(res))
      mostrarFeedback('ok', 'Usuario atualizado.')
      setEditandoId(null)
      await carregarUsuarios()
    } catch (error) {
      mostrarFeedback(
        'erro',
        error instanceof Error ? error.message : 'Erro ao editar usuario.',
      )
    } finally {
      setSalvando(false)
    }
  }

  async function handleStatus(usuario: UsuarioAdmin) {
    const proximoStatus = !usuario.ativo
    const textoAcao = proximoStatus ? 'reativar' : 'desativar'
    if (
      !proximoStatus &&
      !(await confirm(
        'Desativar este usuario? As sessoes ativas dele serao encerradas.',
      ))
    )
      return

    setSalvando(true)
    try {
      const res = await fetch(`/api/usuarios/${usuario.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ativo: proximoStatus }),
      })
      if (!res.ok) throw new Error(await lerErro(res))
      mostrarFeedback(
        'ok',
        `Usuario ${proximoStatus ? 'reativado' : 'desativado'} com sucesso.`,
      )
      await carregarUsuarios()
    } catch (error) {
      mostrarFeedback(
        'erro',
        error instanceof Error
          ? error.message
          : `Erro ao ${textoAcao} usuario.`,
      )
    } finally {
      setSalvando(false)
    }
  }

  async function handleExcluir(usuario: UsuarioAdmin) {
    if (
      !(await confirm(
        `Excluir o usuario ${usuario.nome}? Esta acao remove o cadastro e encerra as sessoes dele.`,
      ))
    )
      return

    setSalvando(true)
    try {
      const res = await fetch(`/api/usuarios/${usuario.id}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error(await lerErro(res))
      mostrarFeedback('ok', 'Usuario excluido.')
      await carregarUsuarios()
    } catch (error) {
      mostrarFeedback(
        'erro',
        error instanceof Error ? error.message : 'Erro ao excluir usuario.',
      )
    } finally {
      setSalvando(false)
    }
  }

  async function handleSenha(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    setSalvando(true)
    try {
      const res = await fetch(`/api/usuarios/${id}/senha`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(senhaForm),
      })
      if (!res.ok) throw new Error(await lerErro(res))
      mostrarFeedback(
        'ok',
        'Senha redefinida. As sessoes do usuario foram encerradas.',
      )
      setSenhaId(null)
      setSenhaForm({ senha: '', confirmacaoSenha: '' })
      await carregarUsuarios()
    } catch (error) {
      mostrarFeedback(
        'erro',
        error instanceof Error ? error.message : 'Erro ao redefinir senha.',
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="sc-stack">
      <PageHeader
        title="Usuários"
        subtitle="Cuide dos acessos internos da Selekta Cakes."
        actions={
          <Button onClick={() => setMostrarForm((valor) => !valor)}>
            {mostrarForm ? 'Fechar cadastro' : '+ Novo usuário'}
          </Button>
        }
      />
      {feedback && (
        <Toast
          tone={feedback.tipo === 'ok' ? 'success' : 'danger'}
          onClose={() => setFeedback(null)}
        >
          {feedback.msg}
        </Toast>
      )}

      <div className="sc-kpi-grid sc-kpi-grid--five">
        <StatCard label="Total de usuários" value={String(usuarios.length)} />
        <StatCard label="Administradores" value={String(totalAdmins)} />
        <StatCard label="Entregadores" value={String(totalEntregadores)} />
        <StatCard label="Ativos" value={String(totalAtivos)} tone="success" />
        <StatCard label="Inativos" value={String(totalInativos)} />
      </div>
      <p className="sc-caption">
        Alterações sensíveis encerram as sessões afetadas.
      </p>

      {mostrarForm && (
        <Card className="sc-stack">
          <h2 className="sc-section-title">Novo usuário</h2>
          <form onSubmit={handleCriar} className="sc-stack">
            <div className="sc-filter-grid">
              <Field
                label="Nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                required
              />
              <Field
                label="Usuário"
                value={form.usuario}
                onChange={(e) => setForm({ ...form, usuario: e.target.value })}
                required
              />
              <Field
                as="select"
                label="Perfil"
                value={form.perfil}
                onChange={(e) =>
                  setForm({ ...form, perfil: e.target.value as PerfilUsuario })
                }
              >
                <option value="entregador">Entregador</option>
                <option value="admin">Administrador</option>
              </Field>
              <Field
                as="select"
                label="Status inicial"
                value={form.ativo ? 'ativo' : 'inativo'}
                onChange={(e) =>
                  setForm({ ...form, ativo: e.target.value === 'ativo' })
                }
              >
                <option value="ativo">Ativo</option>
                <option value="inativo">Inativo</option>
              </Field>
              <Field
                label="Senha inicial"
                type="password"
                minLength={8}
                value={form.senha}
                onChange={(e) => setForm({ ...form, senha: e.target.value })}
                required
              />
              <Field
                label="Confirmar senha"
                type="password"
                minLength={8}
                value={form.confirmacaoSenha}
                onChange={(e) =>
                  setForm({ ...form, confirmacaoSenha: e.target.value })
                }
                required
              />
            </div>
            <div className="sc-actions">
              <Button type="submit" disabled={salvando} loading={salvando}>
                {salvando ? 'Salvando...' : 'Cadastrar usuário'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMostrarForm(false)}
              >
                Cancelar
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="sc-stack">
        <h2 className="sc-section-title">Encontrar usuários</h2>
        <div className="sc-filter-grid">
          <Field
            label="Busca"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome ou usuário"
          />
          <Field
            as="select"
            label="Perfil"
            value={perfilFiltro}
            onChange={(e) =>
              setPerfilFiltro(e.target.value as 'todos' | PerfilUsuario)
            }
          >
            <option value="todos">Todos</option>
            <option value="admin">Administrador</option>
            <option value="entregador">Entregador</option>
          </Field>
          <Field
            as="select"
            label="Status"
            value={statusFiltro}
            onChange={(e) =>
              setStatusFiltro(e.target.value as 'todos' | 'ativos' | 'inativos')
            }
          >
            <option value="todos">Todos</option>
            <option value="ativos">Ativos</option>
            <option value="inativos">Inativos</option>
          </Field>
        </div>
      </Card>

      {loading ? (
        <Card>
          <Skeleton label="Carregando usuários" />
        </Card>
      ) : filtrados.length === 0 ? (
        <Card>
          <EmptyState
            title={
              usuarios.length === 0
                ? 'Vamos organizar os acessos?'
                : 'Nenhum usuário com esses filtros'
            }
            description={
              usuarios.length === 0
                ? 'Cadastre um usuário para dar acesso à equipe.'
                : 'Tente outro nome ou limpe os filtros para ver a equipe.'
            }
            action={
              usuarios.length === 0 ? (
                <Button onClick={() => setMostrarForm(true)}>
                  Novo usuário
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setBusca('')
                    setPerfilFiltro('todos')
                    setStatusFiltro('todos')
                  }}
                >
                  Limpar filtros
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="sc-grid">
          {filtrados.map((usuario) => (
            <Card key={usuario.id} className="sc-stack sc-item-card">
              {(() => {
                const ehUsuarioAtual = usuarioAtual?.id === usuario.id

                return editandoId === usuario.id ? (
                  <form
                    onSubmit={(event) => handleEditar(event, usuario.id)}
                    className="sc-stack"
                  >
                    <h2 className="sc-section-title">Editar usuário</h2>
                    <Field
                      label="Nome"
                      value={editForm.nome}
                      onChange={(e) =>
                        setEditForm({ ...editForm, nome: e.target.value })
                      }
                      required
                    />
                    <Field
                      label="Usuário"
                      value={editForm.usuario}
                      onChange={(e) =>
                        setEditForm({ ...editForm, usuario: e.target.value })
                      }
                      required
                    />
                    <Field
                      as="select"
                      label="Perfil"
                      value={editForm.perfil}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          perfil: e.target.value as PerfilUsuario,
                        })
                      }
                    >
                      <option value="admin">Administrador</option>
                      <option value="entregador">Entregador</option>
                    </Field>
                    <div className="sc-actions">
                      <Button
                        type="submit"
                        disabled={salvando}
                        loading={salvando}
                      >
                        Salvar
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setEditandoId(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="sc-stack">
                      <div className="sc-actions">
                        <h2 className="sc-section-title break-words min-w-0">
                          {usuario.nome}
                        </h2>
                        {ehUsuarioAtual && <Badge>Você</Badge>}
                        <Badge tone={usuario.ativo ? 'success' : 'neutral'}>
                          {usuario.ativo ? 'Ativo' : 'Inativo'}
                        </Badge>
                        <Badge
                          tone={
                            usuario.perfil === 'admin' ? 'brand' : 'neutral'
                          }
                        >
                          {perfilLabel(usuario.perfil)}
                        </Badge>
                      </div>
                      <p className="sc-caption break-words min-w-0">
                        @{usuario.usuario}
                      </p>
                    </div>
                    <div className="sc-detail-grid">
                      <div>
                        <p className="sc-caption">Criado em</p>
                        <p className="sc-caption">
                          {formatarData(usuario.criadoEm)}
                        </p>
                      </div>
                      <div>
                        <p className="sc-caption">Atualizado em</p>
                        <p className="sc-caption">
                          {formatarData(usuario.atualizadoEm)}
                        </p>
                      </div>
                    </div>

                    {senhaId === usuario.id && (
                      <form
                        onSubmit={(event) => handleSenha(event, usuario.id)}
                        className="sc-stack sc-panel"
                      >
                        <h3 className="sc-section-title">Redefinir senha</h3>
                        <Field
                          label="Nova senha"
                          type="password"
                          minLength={8}
                          value={senhaForm.senha}
                          onChange={(e) =>
                            setSenhaForm({
                              ...senhaForm,
                              senha: e.target.value,
                            })
                          }
                          required
                        />
                        <Field
                          label="Confirmar nova senha"
                          type="password"
                          minLength={8}
                          value={senhaForm.confirmacaoSenha}
                          onChange={(e) =>
                            setSenhaForm({
                              ...senhaForm,
                              confirmacaoSenha: e.target.value,
                            })
                          }
                          required
                        />
                        <div className="sc-actions">
                          <Button
                            type="submit"
                            disabled={salvando}
                            loading={salvando}
                          >
                            Redefinir
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setSenhaId(null)}
                          >
                            Cancelar
                          </Button>
                        </div>
                      </form>
                    )}

                    {ehUsuarioAtual && (
                      <p className="sc-caption">
                        Autoexclusão e autodesativação ficam bloqueadas por
                        segurança.
                      </p>
                    )}

                    <div className="sc-actions sc-user-actions sc-card-footer">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={salvando}
                        onClick={() => iniciarEdicao(usuario)}
                      >
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={salvando}
                        onClick={() => {
                          setSenhaId(usuario.id)
                          setEditandoId(null)
                          setSenhaForm({ senha: '', confirmacaoSenha: '' })
                        }}
                      >
                        Senha
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={salvando || (ehUsuarioAtual && usuario.ativo)}
                        onClick={() => handleStatus(usuario)}
                      >
                        {usuario.ativo ? 'Desativar' : 'Reativar'}
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        disabled={salvando || ehUsuarioAtual}
                        onClick={() => handleExcluir(usuario)}
                      >
                        Excluir
                      </Button>
                    </div>
                  </>
                )
              })()}
            </Card>
          ))}
        </div>
      )}
      {confirmationDialog}
    </div>
  )
}

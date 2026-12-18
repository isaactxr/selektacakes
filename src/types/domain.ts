export type EmpresaId = string
export type MoneyCents = number
export type ContextoEmpresa = {
  empresaId: EmpresaId
  usuarioId: string
  perfil: 'admin' | 'entregador'
}
export type Registro = Record<string, any> // Boundary for legacy JSON; validated at domain entry points.
export type Empresa = { id: string; nome: string; slug: string }

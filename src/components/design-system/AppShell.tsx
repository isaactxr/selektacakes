'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  ArrowLeft,
  CakeSlice,
  ChartNoAxesCombined,
  Menu,
  Package,
  Palette,
  ShoppingBag,
  Truck,
  Users,
  ShoppingCart,
  Receipt,
  Landmark,
  CalendarCheck,
  FileSpreadsheet,
  Ticket,
  CalendarDays,
  UserRoundCog,
  History,
  Building2,
  Mail,
  ContactRound,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Modal } from './components'

export type NavItem = {
  group: string
  href: string
  label: string
  icon: LucideIcon
}
export const adminNavigation: NavItem[] = [
  {
    group: 'Visão geral',
    href: '/admin/dashboard',
    label: 'Dashboard',
    icon: ChartNoAxesCombined,
  },
  {
    group: 'Comercial',
    href: '/admin',
    label: 'Pedidos e vendas',
    icon: ShoppingBag,
  },
  {
    group: 'Comercial',
    href: '/admin/clientes',
    label: 'Clientes',
    icon: Users,
  },
  {
    group: 'Comercial',
    href: '/admin/produtos',
    label: 'Produtos e preços',
    icon: CakeSlice,
  },
  {
    group: 'Operação',
    href: '/admin/rotas',
    label: 'Entregas e rotas',
    icon: Truck,
  },
  {
    group: 'Operação',
    href: '/admin/estoque',
    label: 'Estoque',
    icon: Package,
  },
  {
    group: 'Operação',
    href: '/admin/compras',
    label: 'Compras',
    icon: ShoppingCart,
  },
  {
    group: 'Financeiro',
    href: '/admin/custos',
    label: 'Custos',
    icon: Receipt,
  },
  {
    group: 'Financeiro',
    href: '/admin/conciliacao',
    label: 'Conciliação bancária',
    icon: Landmark,
  },
  {
    group: 'Financeiro',
    href: '/admin/fechamentos',
    label: 'Fechamentos',
    icon: CalendarCheck,
  },
  {
    group: 'Equipe',
    href: '/admin/funcionarios',
    label: 'Funcionários',
    icon: ContactRound,
  },
  {
    group: 'Equipe',
    href: '/admin/folha',
    label: 'Folha',
    icon: FileSpreadsheet,
  },
  {
    group: 'Equipe',
    href: '/admin/envelopes',
    label: 'Envelopes',
    icon: Mail,
  },
  {
    group: 'Equipe',
    href: '/admin/vales',
    label: 'Vales',
    icon: Ticket,
  },
  {
    group: 'Equipe',
    href: '/admin/diarias',
    label: 'Diárias',
    icon: CalendarDays,
  },
  {
    group: 'Administração',
    href: '/admin/usuarios',
    label: 'Usuários e permissões',
    icon: UserRoundCog,
  },
  {
    group: 'Administração',
    href: '/admin/historico',
    label: 'Histórico',
    icon: History,
  },
  {
    group: 'Administração',
    href: '/admin/empresas',
    label: 'Empresas',
    icon: Building2,
  },
]
export function Navigation({ items = adminNavigation }: { items?: NavItem[] }) {
  const pathname = usePathname()
  return (
    <nav className="sc-navigation" aria-label="Navegação principal">
      {Array.from(new Set(items.map((x) => x.group))).map((group) => (
        <div className="sc-nav-group" key={group}>
          <p className="sc-nav-label">{group}</p>
          {items
            .filter((x) => x.group === group)
            .map(({ href, label, icon: Icon }) => (
              <Link
                className="sc-nav-link"
                href={href}
                key={href}
                aria-current={
                  pathname === href ||
                  (href !== '/admin' && pathname.startsWith(`${href}/`))
                    ? 'page'
                    : undefined
                }
                onClick={(e) => e.currentTarget.closest('dialog')?.close()}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            ))}
        </div>
      ))}
    </nav>
  )
}
export function AppShell({
  children,
  userName,
  companyPicker,
  footer,
  items = adminNavigation,
  showDesignSystem = false,
}: {
  children: ReactNode
  userName: string
  companyPicker?: ReactNode
  footer?: ReactNode
  items?: NavItem[]
  showDesignSystem?: boolean
}) {
  const visibleItems = items.filter(
    (item) => item.href !== '/design-system' || showDesignSystem,
  )
  const brand = (
    <Link className="sc-brand" href="/admin/dashboard">
      <CakeSlice size={27} aria-hidden="true" />
      <span>
        Selekta Cakes<small>CONFEITARIA ARTESANAL</small>
      </span>
    </Link>
  )
  const content = (
    <>
      <div className="sc-sidebar-head">
        {brand}
        {companyPicker}
      </div>
      <Navigation items={visibleItems} />
      <div className="sc-sidebar-footer">
        <span className="sc-caption">{userName}</span>
        {footer}
      </div>
    </>
  )
  return (
    <div className="sc-root sc-shell">
      <a className="sc-skip" href="#sc-main">
        Pular para o conteúdo
      </a>
      <aside className="sc-sidebar">{content}</aside>
      <div className="sc-mobile-bar">
        {brand}
        <Modal
          title="Navegação"
          drawer
          trigger={
            <>
              <Menu size={20} />
              Menu
            </>
          }
        >
          {content}
        </Modal>
      </div>
      <main className="sc-main" id="sc-main" tabIndex={-1}>
        <div className="sc-content">{children}</div>
      </main>
    </div>
  )
}
export const designNavigation: NavItem[] = [
  ...adminNavigation,
  {
    group: 'Biblioteca visual',
    href: '/design-system',
    label: 'Design system',
    icon: Palette,
  },
]
export function BackToSystem() {
  return (
    <Link className="sc-back-link" href="/admin/dashboard">
      <ArrowLeft size={16} aria-hidden="true" />
      Voltar ao sistema
    </Link>
  )
}

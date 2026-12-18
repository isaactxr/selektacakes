'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Download,
  Package,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react'
import { AppShell, BackToSystem, designNavigation } from './AppShell'
import {
  Accordion,
  CurrencyField,
  DateField,
  Badge,
  Button,
  Callout,
  Card,
  Checkbox,
  DataTable,
  EmptyState,
  Field,
  MonthField,
  FileUpload,
  Modal,
  PageHeader,
  Skeleton,
  StatCard,
  Switch,
  Toast,
  type Tone,
} from './components'

const palette = [
  ['Creme', 'cream', '#F7F3EE'],
  ['Vinho', 'wine', '#8E3B58'],
  ['Ameixa', 'plum', '#3A1F2B'],
  ['Rosé', 'rose', '#C45C7E'],
  ['Superfície', 'white', '#FFFFFF'],
  ['Borda', 'border', '#EADFD8'],
  ['Rosé suave', 'rose-soft', '#F8E6EC'],
  ['Texto', 'text', '#2B1B22'],
  ['Secundário', 'muted', '#7A6A71'],
  ['Sucesso', 'success', '#2F7D5B'],
  ['Alerta', 'warning', '#C9821F'],
  ['Erro', 'error', '#B3363F'],
]
function Section({
  number,
  title,
  children,
  description,
}: {
  number: string
  title: string
  children: ReactNode
  description?: string
}) {
  return (
    <Card>
      <div className="sc-section-heading">
        <span className="sc-section-number">{number}</span>
        <div>
          <h2 className="sc-section-title">{title}</h2>
          {description && <p className="sc-description">{description}</p>}
        </div>
      </div>
      {children}
    </Card>
  )
}
export default function DesignSystemDemo({ userName }: { userName: string }) {
  const [notifications, setNotifications] = useState(true)
  const [demoDate, setDemoDate] = useState('2026-11-07')
  const [demoMoney, setDemoMoney] = useState('1234.56')
  const [demoExpanded, setDemoExpanded] = useState(false)
  const [demoMonth, setDemoMonth] = useState('2026-11')
  const [toast, setToast] = useState<{ text: string; tone: Tone } | null>({
    text: 'Tudo pronto! Sua alteração foi salva.',
    tone: 'success',
  })
  return (
    <AppShell
      userName={userName}
      items={designNavigation}
      showDesignSystem
      footer={<BackToSystem />}
    >
      <PageHeader
        eyebrow="SELEKTA · BIBLIOTECA VISUAL"
        title="Um toque de cuidado em cada detalhe"
        subtitle="Design system · Confeitaria elegante. Uma base acolhedora para o dia a dia da Selekta Cakes."
        actions={
          <Button
            onClick={() =>
              document
                .getElementById('sc-foundations')
                ?.scrollIntoView({ behavior: 'smooth' })
            }
          >
            <Sparkles size={16} aria-hidden="true" />
            Explorar componentes
          </Button>
        }
      />
      <Callout>
        Esta é uma demonstração com dados fictícios dos componentes usados nas telas do sistema.
      </Callout>
      <div id="sc-foundations">
        <Section
          number="01"
          title="As cores da nossa confeitaria"
          description="Vinho, rosé e creme. Tons de apoio com fundos suaves e contraste legível."
        >
          <div className="sc-swatches">
            {palette.map(([name, token, hex]) => (
              <div className="sc-swatch" key={token}>
                <div
                  className="sc-swatch-color"
                  style={
                    { '--swatch': `rgb(var(--sc-${token}))` } as CSSProperties
                  }
                />
                <div className="sc-swatch-info">
                  <strong>{name}</strong>
                  <span className="sc-caption">{hex}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="sc-description">
            O amarelo de alerta usa texto mais escuro nos badges para atender ao
            contraste AA.
          </p>
        </Section>
      </div>
      <div className="sc-grid">
        <Section number="02" title="Tipografia com personalidade">
          <div className="sc-type-sample">
            <span className="sc-caption">
              Playfair Display · 28px · título de página
            </span>
            <p className="sc-page-title">Feito com carinho</p>
          </div>
          <div className="sc-type-sample">
            <span className="sc-caption">
              Playfair Display · 20px · título de seção
            </span>
            <p className="sc-section-title">
              Pequenos detalhes, grandes sabores
            </p>
          </div>
          <div className="sc-type-sample">
            <span className="sc-caption">Inter · 14px · corpo</span>
            <p>Clareza para cuidar dos pedidos e do seu negócio.</p>
          </div>
          <div className="sc-type-sample">
            <span className="sc-caption">Inter · 12px · legenda</span>
            <p className="sc-caption">
              Atualizado hoje · Todos os valores em reais
            </p>
          </div>
          <div className="sc-type-sample">
            <span className="sc-caption">Inter · números tabulares</span>
            <p className="sc-stat-value">R$ 12.450,00</p>
          </div>
        </Section>
        <Section
          number="03"
          title="Ritmo e forma"
          description="Uma escala de 4px para dar espaço ao que importa."
        >
          <div className="sc-stack">
            <div className="sc-space-sample">
              {[4, 8, 12, 16, 24, 32].map((n) => (
                <div key={n}>
                  <div
                    className="sc-space-bar"
                    style={{ '--space': `${n}px` } as CSSProperties}
                  />
                  <span className="sc-caption">{n}px</span>
                </div>
              ))}
            </div>
            <Card>
              <h3 className="sc-section-title">Superfícies leves</h3>
              <p className="sc-description">
                Cards com raio de 14px, borda delicada e sombra suave.
              </p>
            </Card>
            <div className="sc-row">
              <Button variant="secondary">Raio de 10px</Button>
              <Badge>Badge · 999px</Badge>
            </div>
            <p className="sc-caption">
              Breakpoints: 640 · 1024 · 1280px
              <br />
              Área de conteúdo: até 1280px · Alvos de toque: 44px
            </p>
          </div>
        </Section>
      </div>
      <Section
        number="04"
        title="Botões e seus estados"
        description="Variantes consistentes. Hover e foco também aparecem fixos para facilitar a comparação."
      >
        <div className="sc-stack">
          {(['primary', 'secondary', 'ghost', 'danger'] as const).map(
            (variant, index) => (
              <div key={variant}>
                <p className="sc-label">
                  {['Primário', 'Secundário', 'Terciário', 'Perigoso'][index]}
                </p>
                <div className="sc-state-grid">
                  {[
                    'Normal',
                    'Hover',
                    'Foco',
                    'Desabilitado',
                    'Carregando',
                    'Com ícone',
                  ].map((state, i) => (
                    <div className="sc-state-cell" key={state}>
                      <span className="sc-caption">{state}</span>
                      <Button
                        variant={variant}
                        disabled={i === 3}
                        loading={i === 4}
                        previewState={
                          i === 1 ? 'hover' : i === 2 ? 'focus' : undefined
                        }
                        onClick={() =>
                          setToast({
                            text: 'Exemplo de ação concluída.',
                            tone: 'success',
                          })
                        }
                      >
                        {i === 5 && <Plus size={16} aria-hidden="true" />}
                        {variant === 'danger' ? 'Excluir' : 'Salvar'}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ),
          )}
        </div>
      </Section>
      <Section
        number="05"
        title="Formulários que acolhem"
        description="Labels visíveis, instruções claras e foco em rosé. Você pode interagir com os exemplos."
      >
        <div className="sc-grid">
          <DateField label="Data em português" value={demoDate} onChange={(e) => setDemoDate(e.target.value)} />
          <CurrencyField min="0" label="Valor em reais" value={demoMoney} onChange={(e) => setDemoMoney(e.target.value)} />
          <Accordion title="Resumo semanal" summary="R$ 1.234,56" expanded={demoExpanded} onToggle={() => setDemoExpanded(!demoExpanded)}><p>Conteúdo do período selecionado.</p></Accordion>
          <Field
            label="Nome do produto"
            placeholder="Ex.: Bolo de cenoura"
            hint="Normal · texto de apoio abaixo do campo."
          />
          <Field
            label="Campo em hover"
            placeholder="Passe o cursor ou edite"
            previewState="hover"
          />
          <Field
            label="Campo em foco"
            defaultValue="Bolo de chocolate"
            previewState="focus"
          />
          <Field
            label="Campo desabilitado"
            defaultValue="Somente para consulta"
            disabled
          />
          <Field
            label="Preço de venda"
            defaultValue=""
            placeholder="R$ 0,00"
            error="Informe um valor para continuar."
            inputMode="decimal"
          />
          <Field label="Categoria" as="select" defaultValue="bolos">
            <option value="bolos">Bolos artesanais</option>
            <option value="doces">Doces e sobremesas</option>
            <option value="outros">Outros</option>
          </Field>
          <Field
            label="Observações"
            as="textarea"
            placeholder="Conte algum detalhe especial do pedido…"
          />
          <div className="sc-stack">
            <Checkbox label="Receber novidades de produtos" defaultChecked />
            <Checkbox label="Incluir itens inativos" />
            <Checkbox label="Opção indisponível" disabled />
            <Switch
              label="Notificações de estoque"
              checked={notifications}
              onChange={setNotifications}
            />
            <Switch
              label="Notificação indisponível"
              checked={false}
              onChange={() => {}}
              disabled
            />
          </div>
          <FileUpload
            label="Anexo do pedido"
            onFiles={(files) =>
              setToast({
                text: `${files.length} arquivo selecionado. Nenhum envio foi realizado.`,
                tone: 'success',
              })
            }
          />
          <FileUpload
            label="Arquivo com pendência"
            error="Exemplo de erro: selecione um arquivo válido."
          />
        </div>
      </Section>
      <Section
        number="06"
        title="Indicadores com clareza"
        description="Rótulos discretos e números tabulares para uma leitura rápida."
      >
        <div className="sc-grid sc-stat-grid">
          <StatCard
            label="Vendas do mês"
            value="R$ 12.450,00"
            detail="Exemplo de indicador neutro"
            icon={<CircleIcon />}
          />
          <StatCard
            label="Recebimentos"
            value="R$ 8.920,00"
            detail="Entradas confirmadas · exemplo"
            tone="success"
            icon={<ArrowUpRight size={20} />}
          />
          <StatCard
            label="Saldo em aberto"
            value="−R$ 1.280,00"
            detail="Saídas previstas · exemplo"
            tone="danger"
            icon={<ArrowDownRight size={20} />}
          />
        </div>
      </Section>
      <Section
        number="07"
        title="Tabelas e status"
        description="Cabeçalhos em creme, linhas suaves e valores alinhados à direita. No celular, deslize a tabela."
      >
        <div className="sc-stack">
          <DataTable
            caption="Produtos · dados de demonstração"
            columns={[
              { key: 'name', label: 'Produto' },
              { key: 'category', label: 'Categoria' },
              { key: 'status', label: 'Status' },
              { key: 'value', label: 'Valor', numeric: true },
            ]}
            rows={[
              {
                name: 'Bolo de cenoura',
                category: 'Bolos',
                status: <Badge tone="success">Ativo</Badge>,
                value: 'R$ 48,00',
              },
              {
                name: 'Brigadeiro artesanal',
                category: 'Doces',
                status: <Badge tone="warning">Estoque baixo</Badge>,
                value: 'R$ 6,50',
              },
              {
                name: 'Torta de frutas',
                category: 'Tortas',
                status: <Badge tone="neutral">Inativo</Badge>,
                value: 'R$ 125,00',
              },
            ]}
          />
          <div className="sc-row">
            <Badge tone="success">Ativo</Badge>
            <Badge tone="brand">Admin</Badge>
            <Badge tone="neutral">Inativo</Badge>
            <Badge tone="warning">Estoque baixo</Badge>
            <Badge tone="warning">Próximo do vencimento</Badge>
            <Badge tone="danger">Vencido</Badge>
          </div>
        </div>
      </Section>
      <div className="sc-grid">
        <Section number="08" title="Espaço para começar">
          <EmptyState
            icon={<Package size={28} />}
            title="Seu estoque começa por aqui"
            description="Cadastre o primeiro insumo para acompanhar quantidades e preparar novas delícias."
            action={
              <Button
                onClick={() =>
                  setToast({
                    text: 'Este é um exemplo de ação do estado vazio.',
                    tone: 'neutral',
                  })
                }
              >
                <Plus size={16} aria-hidden="true" />
                Novo insumo
              </Button>
            }
          />
        </Section>
        <Section
          number="09"
          title="Carregamento tranquilo"
          description="Skeletons preservam a estrutura enquanto o conteúdo chega."
        >
          <div className="sc-stack">
            <Skeleton />
            <Button loading>Carregando produtos</Button>
            <Callout tone="warning">
              Há itens próximos do vencimento. Confira o estoque quando puder.
            </Callout>
          </div>
        </Section>
      </div>
      <Section
        number="10"
        title="Diálogos e feedback"
        description="O diálogo mantém o foco e fecha com Escape. As notificações são anunciadas por leitores de tela."
      >
        <div className="sc-stack">
          <div className="sc-row">
            <Modal title="Tudo pronto para continuar?" trigger="Abrir diálogo">
              <p className="sc-description">
                Este é um exemplo de diálogo. Os dados do sistema não serão
                alterados.
              </p>
              <Field label="Nome de exemplo" placeholder="Digite aqui" />
              <Callout>
                Pressione Escape ou use o botão Fechar para voltar.
              </Callout>
            </Modal>
            <Button
              variant="secondary"
              onClick={() =>
                setToast({
                  text: 'Tudo pronto! Sua alteração foi salva.',
                  tone: 'success',
                })
              }
            >
              <Check size={16} aria-hidden="true" />
              Feedback de sucesso
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                setToast({
                  text: 'Não foi possível concluir. Tente novamente.',
                  tone: 'danger',
                })
              }
            >
              Feedback de erro
            </Button>
          </div>
          {toast && (
            <Toast tone={toast.tone} onClose={() => setToast(null)}>
              {toast.text}
            </Toast>
          )}
        </div>
      </Section>
      <Section
        number="11"
        title="Cabeçalho e ações"
        description="Título, contexto e ações seguem a mesma estrutura em qualquer tela."
      >
        <PageHeader
          title="Pedidos da confeitaria"
          subtitle="Organize cada entrega com cuidado."
          actions={
            <>
              <Button
                variant="secondary"
                onClick={() =>
                  setToast({
                    text: 'Exemplo de exportação. Nenhum arquivo foi gerado.',
                    tone: 'neutral',
                  })
                }
              >
                <Download size={16} aria-hidden="true" />
                Exportar
              </Button>
              <Button
                onClick={() =>
                  setToast({
                    text: 'Exemplo de criação de pedido.',
                    tone: 'neutral',
                  })
                }
              >
                <Plus size={16} aria-hidden="true" />
                Novo pedido
              </Button>
            </>
          }
        />
        <div className="sc-grid" style={{ marginTop: 'var(--sc-space-6)' }}>
          <Field
            label="Buscar pedidos"
            placeholder="Nome, produto ou número"
            type="search"
          />
          <MonthField
            label="Período"
            value={demoMonth}
            onChange={setDemoMonth}
          />
        </div>
      </Section>
      <p className="sc-caption">
        Selekta Cakes · Biblioteca de componentes · Etapa 1<br />
        Abra esta página no celular para experimentar o menu em gaveta.
      </p>
    </AppShell>
  )
}
function CircleIcon() {
  return <Search size={20} aria-hidden="true" />
}

# Limpeza do CSS — primeira entrega da Etapa 2

O CSS legado só se aplica ao contêiner .gestao das telas ainda não migradas. Dashboard, Estoque e Usuários usam exclusivamente a biblioteca sc.

## Regras de layout removidas sem consumidores

- `:root`
- `*`
- `body`
- `.layout`
- `.sidebar`
- `.brand`
- `.company-picker`
- `.company-picker span`
- `.company-picker select`
- `.nav-group`
- `.nav-group-title`
- `.sidebar nav a`
- `.sidebar nav a.active`
- `.sidebar nav a:hover`
- `.nav-icon`
- `.sidebar nav a.active .nav-icon`
- `.content`
- `.gestao .sidebar`
- `.gestao .content`
- `.gestao .sidebar-user`
- `.gestao .mobile-menu`
- `.gestao.layout`
- `.gestao .sidebar.menu-open`
- `.gestao .company-picker select`
- `.route-company`
- `.route-company select`
- `.gestao .content [style*='grid-template-columns']`

## Regras agora restritas a .gestao

- `.brand-logo`
- `.brand-logo img`
- `.brand-logo-compact img`
- `h2`
- `.cards`
- `.card`
- `.card .label`
- `.card .value`
- `table`
- `th`
- `td`
- `form.inline-form`
- `form.inline-form label`
- `input`
- `select`
- `button`
- `button:hover`
- `button.secondary`
- `.error-msg`
- `.actions button`
- `.selekta-cake-logo`
- `.selekta-cake-logo img`
- `.selekta-cake-logo-fallback.hidden`
- `.selekta-cake-logo-fallback`
- `.selekta-cake-mark`
- `.selekta-cake-subtitle`
- `.cupom-company-data`
- `.cupom-company-data span`
- `.cupom-report`
- `.cupom-header`
- `.cupom-header .selekta-cake-logo`
- `.cupom-header .selekta-cake-logo img`
- `.cupom-header .selekta-cake-logo-fallback`
- `.cupom-header .selekta-cake-mark`
- `.cupom-header .selekta-cake-subtitle`
- `.cupom-report .cupom-company-data`
- `.cupom-report .cupom-company-data strong`
- `.cupom-report .cupom-company-data span`
- `.cupom-separator`
- `.cupom-title`
- `.cupom-title strong`
- `.cupom-title span`
- `.cupom-meta`
- `.cupom-items`
- `.cupom-items th`
- `.cupom-items td`
- `.cupom-items th:nth-child(1)`
- `.cupom-items td:nth-child(1)`
- `.cupom-items th:nth-child(3)`
- `.cupom-items td:nth-child(3)`
- `.cupom-items th:nth-child(4)`
- `.cupom-items td:nth-child(4)`
- `.cupom-description`
- `.cupom-description strong`
- `.cupom-description ol`
- `.cupom-description li`
- `.cupom-total`
- `.cupom-total strong`
- `.cupom-consumer`
- `.cupom-consumer strong`
- `.cupom-footer`
- `.no-print`
- `.no-print *`
- `.contador-report`
- `.contador-report *`
- `.print-report`
- `.print-report *`
- `.contador-report h3`
- `.contador-report table`

## Dependências preservadas

Os componentes legados .card, .cards, form.inline-form, button.secondary e as tabelas ainda são usados por Envelopes, Conciliação, Pedidos e demais módulos. As regras globais de impressão body/body * foram preservadas porque os relatórios antigos dependem de ocultar o restante da página. O novo layout também oculta sidebar/gaveta na impressão. Os atalhos .btn-* e .input de globals.css permanecem para login, entregador e formulários ainda não migrados; brand já aponta para os tokens vinho, sem magenta.

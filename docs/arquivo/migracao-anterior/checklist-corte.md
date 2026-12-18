# Corte e retorno

1. Revisar aplicação e relatório de ensaio, incluindo pendências e classificação do histórico.
2. Preparar um PostgreSQL/Supabase de destino separado, com acesso restrito e backups.
3. Validar as operações concorrentes em conexões reais: pagamentos, sequência de pedido, duas baixas, compra e fechamento simultâneo.
4. Ensaiar importação e restauração no destino de homologação; comparar contagens e centavos por empresa/competência.
5. Combinar janela sem gravações nas origens; gerar snapshot final consistente. Exportação remota deve ser consistente, não paginação de uma base sendo alterada.
6. Importar em destino novo e reconciliar. Não sobrescrever bases originais ou uma instância já em uso. Origem alterada desde a prévia deve ser revisada antes de continuar.
7. Validar logins, acessos, pedidos, recebimentos, estoque, rotas e equipe. Revogar sessões antigas é intencional; usuários entram novamente.
8. Só depois ativar um único endereço operacional. Não permitir dois sistemas gravando em paralelo sem sincronização definida.
9. Se necessário retornar antes de novas gravações: reabrir a origem preservada. Após novas gravações no unificado: congelar ambos, reconciliar os novos registros e restaurar em destino separado; nunca descartar o delta silenciosamente.

Nesta entrega não houve corte, publicação ou alteração de banco remoto. A cópia local é para revisão. Backup e restauração locais foram testados com dados sintéticos.

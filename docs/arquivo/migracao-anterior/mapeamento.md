# Mapeamento de dados

- SQLite Gestão → tabelas privadas gestao, usando origens gestao/entidade/id.
- JSON/Snapshot operacional → origens selekta/entidade/id.
- IDs de origem e números históricos ficam preservados; IDs do destino recebem prefixos por sistema e entidade.
- Usuários preservam hashes e perfis; sessões não são migradas. Usuários migrados têm IDs prefixados e associações explícitas de empresa.
- Produto global é copiado para cada empresa e itens apontam à cópia correspondente.
- Venda com cliente vinculado gera pedido e um lançamento financeiro único. Venda agregada permanece lançamento sem entrega.
- Pedido operacional sem valor não gera receita. Data de criação não é tratada como data da entrega.
- Custos, folha, vales, diárias, reservas, retiradas, fechamentos e referências da planilha mantêm valores. Reservas negativas são ajustes válidos.
- Identificações incertas geram pendência; não fundir por nome/número. Repetir o mesmo snapshot não duplica registros.
- Histórico de origem alterado depois da importação é sinalizado, sem atualizar o destino silenciosamente.

O ensaio de 07/11/2026 importou 3.090 registros e preservou 29 ajustes negativos de envelopes. As seis categorias financeiras conferidas têm quantidades e somas idênticas às origens. O relatório JSON contém os valores agregados; nenhum nome, telefone, hash ou salário individual é registrado nele.

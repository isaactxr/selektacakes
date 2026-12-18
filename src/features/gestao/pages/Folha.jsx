"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, gestaoFetch } from "../api.js";
import { useEmpresa } from "../EmpresaContext";
import {
  Accordion,
  Badge,
  Button,
  Card,
  Callout,
  CurrencyField,
  DataTable,
  Dialog,
  EmptyState,
  Field,
  FileUpload,
  Meter,
  MonthField,
  PageHeader,
  StatCard,
  useConfirmation,
} from "@/components/design-system/components";
import { formatDate, formatMonth, pluralize } from "@/lib/formatters";

function mesAtual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const empty = {
  funcionario_id: "",
  competencia: mesAtual(),
  salario_liquido: "",
  adicional_filhos: "",
  vale_almoco: "",
  vale_transporte: "",
  hora_extra: "",
  feriados: "",
  complemento_salarial: "",
  vale_descontado: "",
  plano_saude_descontado: "",
};

function money(v) {
  return Number(v || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function nomeExibicaoFuncionario(funcionario) {
  return funcionario?.nome_completo || funcionario?.nome || "—";
}

function nomeExibicaoFolha(item) {
  return (
    item?.funcionario_nome_completo || item?.funcionario_nome || "Desconhecido"
  );
}

export default function Folha() {
  const { empresaId } = useEmpresa();
  const formRef = useRef(null);
  const [analysisExpanded, setAnalysisExpanded] = useState(false);
  const { confirm, dialog } = useConfirmation();
  const [items, setItems] = useState([]);
  const [itemsAnalise, setItemsAnalise] = useState([]);
  const [funcionarios, setFuncionarios] = useState([]);
  const [form, setForm] = useState(empty);
  const [competencia, setCompetencia] = useState("");
  const [periodoFolha, setPeriodoFolha] = useState("ano");
  const [anoFolha, setAnoFolha] = useState(String(new Date().getFullYear()));
  const [error, setError] = useState("");

  // Modal Banco de Horas
  const [showModal, setShowModal] = useState(false);
  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState("");
  const [compImportacao, setCompImportacao] = useState(mesAtual());
  const [parsedFuncionarios, setParsedFuncionarios] = useState(null);
  const [parsedDiaristas, setParsedDiaristas] = useState(null);
  const [loadingParse, setLoadingParse] = useState(false);
  const [loadingApply, setLoadingApply] = useState(false);

  // Modal Importação da Folha da Contabilidade (PDF Fortes Pessoal)
  const [showModalFolhaPdf, setShowModalFolhaPdf] = useState(false);
  const [folhaPdfFile, setFolhaPdfFile] = useState(null);
  const [compFolhaPdf, setCompFolhaPdf] = useState(mesAtual());
  const [parsedFolhaPdf, setParsedFolhaPdf] = useState(null);
  const [loadingFolhaParse, setLoadingFolhaParse] = useState(false);
  const [loadingFolhaApply, setLoadingFolhaApply] = useState(false);

  function load(comp) {
    const query = comp ? `?competencia=${comp}` : "";
    api
      .get(`/folha${query}`)
      .then(setItems)
      .catch((err) => setError(err.message));
    api
      .get("/folha")
      .then(setItemsAnalise)
      .catch((err) => setError(err.message));
    api
      .get("/funcionarios")
      .then(setFuncionarios)
      .catch((err) => setError(err.message));
  }

  useEffect(() => load(competencia), [competencia, empresaId]);

  useEffect(() => {
    if (competencia) setCompImportacao(competencia);
  }, [competencia]);

  async function handleProcessarArquivo(e) {
    if (e) e.preventDefault();
    if (!file && !pastedText.trim()) {
      alert("Anexe um arquivo PDF/XLSX/TXT ou cole o texto do relatório.");
      return;
    }
    setLoadingParse(true);
    setError("");
    try {
      let data;
      if (file) {
        const formData = new FormData();
        formData.append("bancoHorasFile", file);
        formData.append("empresa_id", empresaId);
        const res = await gestaoFetch("/folha/parse-banco-horas", {
          method: "POST",
          body: formData,
        });
        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || "Erro ao processar arquivo");
        }
        data = await res.json();
      } else {
        data = await api.post("/folha/parse-banco-horas", {
          texto: pastedText,
          empresa_id: empresaId,
        });
      }
      setParsedFuncionarios(data.funcionarios || []);
      setParsedDiaristas(data.diaristas || []);
    } catch (err) {
      alert("Erro ao processar: " + err.message);
    } finally {
      setLoadingParse(false);
    }
  }

  async function handleAplicarBancoHoras() {
    if (!parsedFuncionarios || parsedFuncionarios.length === 0) return;
    setLoadingApply(true);
    try {
      const res = await api.post("/folha/aplicar-banco-horas", {
        empresa_id: empresaId,
        competencia: compImportacao || mesAtual(),
        itens: parsedFuncionarios,
      });
      alert(
        `Sucesso! ${pluralize(res.atualizados || 0, "folha atualizada", "folhas atualizadas")} e ${pluralize(res.criados || 0, "folha criada", "folhas criadas")} para a competência ${formatMonth(compImportacao)}.`,
      );
      setShowModal(false);
      setParsedFuncionarios(null);
      setParsedDiaristas(null);
      setFile(null);
      setPastedText("");
      load(competencia);
    } catch (err) {
      alert("Erro ao aplicar: " + err.message);
    } finally {
      setLoadingApply(false);
    }
  }

  async function handleProcessarFolhaPdf(e) {
    if (e) e.preventDefault();
    if (!folhaPdfFile) {
      alert("Selecione o arquivo PDF da folha enviado pela contabilidade.");
      return;
    }
    setLoadingFolhaParse(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("folhaPdfFile", folhaPdfFile);
      formData.append("empresa_id", empresaId);
      const res = await gestaoFetch("/folha/parse-folha-contabilidade", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Erro ao processar PDF da folha");
      }
      const data = await res.json();
      if (data.competencia) {
        setCompFolhaPdf(data.competencia);
      }
      setParsedFolhaPdf(data.funcionarios || []);
    } catch (err) {
      alert("Erro ao processar: " + err.message);
    } finally {
      setLoadingFolhaParse(false);
    }
  }

  async function handleAplicarFolhaPdf() {
    if (!parsedFolhaPdf || parsedFolhaPdf.length === 0) return;
    setLoadingFolhaApply(true);
    try {
      const res = await api.post("/folha/aplicar-folha-contabilidade", {
        empresa_id: empresaId,
        competencia: compFolhaPdf || mesAtual(),
        itens: parsedFolhaPdf,
      });
      alert(
        `Pré-preenchimento concluído! ${pluralize(res.atualizados || 0, "folha atualizada", "folhas atualizadas")} e ${pluralize(res.criados || 0, "folha criada", "folhas criadas")} para a competência ${formatMonth(compFolhaPdf)}.`,
      );
      setShowModalFolhaPdf(false);
      setParsedFolhaPdf(null);
      setFolhaPdfFile(null);
      load(competencia);
    } catch (err) {
      alert("Erro ao aplicar: " + err.message);
    } finally {
      setLoadingFolhaApply(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      const numeric = { ...form };
      [
        "salario_liquido",
        "adicional_filhos",
        "vale_almoco",
        "vale_transporte",
        "hora_extra",
        "feriados",
        "complemento_salarial",
        "vale_descontado",
        "plano_saude_descontado",
      ].forEach((k) => {
        numeric[k] = Number(numeric[k]) || 0;
      });
      await api.post("/folha", numeric);
      setForm({ ...empty, competencia });
      load(competencia);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!(await confirm("Remover este lançamento de folha?"))) return;
    await api.del(`/folha/${id}`);
    load(competencia);
  }

  async function marcarPago(id) {
    await api.post(`/folha/${id}/pagar`, {
      data: new Date().toISOString().slice(0, 10),
    });
    load(competencia);
  }

  async function marcarTodasPagas() {
    const alvo = competencia
      ? `a competência ${formatMonth(competencia)}`
      : "TODAS as competências";
    if (!(await confirm(`Marcar como pagas todas as folhas de ${alvo}?`)))
      return;
    setError("");
    try {
      const resultado = await api.post(
        "/folha/marcar-todas-pagas",
        competencia ? { competencia } : {},
      );
      load(competencia);
      alert(`${pluralize(resultado.atualizados, "lançamento")} com pagamento registrado.`);
    } catch (err) {
      setError(err.message);
    }
  }

  const rankingFolha = useMemo(() => {
    const map = {};
    items.forEach((item) => {
      const nome = nomeExibicaoFolha(item);
      if (!map[nome]) {
        map[nome] = { nome, total: 0, quantidade: 0 };
      }
      map[nome].total += Number(item.total_a_receber || 0);
      map[nome].quantidade += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [items]);

  const totalFolhaAcumulado = rankingFolha.reduce((sum, f) => sum + f.total, 0);
  const anosDisponiveis = useMemo(() => {
    const anos = new Set([String(new Date().getFullYear())]);
    itemsAnalise.forEach((item) => {
      const ano = String(item.competencia || "").slice(0, 4);
      if (ano) anos.add(ano);
    });
    return Array.from(anos).sort((a, b) => Number(b) - Number(a));
  }, [itemsAnalise]);
  const analisePeriodo = useMemo(() => {
    const mesesSemestre =
      periodoFolha === "semestre1"
        ? ["01", "02", "03", "04", "05", "06"]
        : ["07", "08", "09", "10", "11", "12"];
    const filtrados = itemsAnalise.filter((item) => {
      const competenciaItem = String(item.competencia || "");
      if (!competenciaItem.startsWith(`${anoFolha}-`)) return false;
      if (periodoFolha === "ano") return true;
      return mesesSemestre.includes(competenciaItem.slice(5, 7));
    });
    const porFuncionario = {};
    const porMes = {};
    filtrados.forEach((item) => {
      const nome = nomeExibicaoFolha(item);
      const valor = Number(item.total_a_receber || 0);
      if (!porFuncionario[nome])
        porFuncionario[nome] = { nome, total: 0, quantidade: 0 };
      porFuncionario[nome].total += valor;
      porFuncionario[nome].quantidade += 1;
      if (!porMes[item.competencia])
        porMes[item.competencia] = {
          competencia: item.competencia,
          total: 0,
          quantidade: 0,
        };
      porMes[item.competencia].total += valor;
      porMes[item.competencia].quantidade += 1;
    });
    return {
      total: filtrados.reduce(
        (sum, item) => sum + Number(item.total_a_receber || 0),
        0,
      ),
      quantidade: filtrados.length,
      porFuncionario: Object.values(porFuncionario).sort(
        (a, b) => b.total - a.total,
      ),
      porMes: Object.values(porMes).sort((a, b) =>
        a.competencia.localeCompare(b.competencia),
      ),
    };
  }, [itemsAnalise, anoFolha, periodoFolha]);

  const salaryFields = [
    ["salario_liquido", "Salário líquido"],
    ["adicional_filhos", "Adicional por filhos"],
    ["vale_almoco", "Vale-almoço"],
    ["vale_transporte", "Vale-transporte"],
    ["hora_extra", "Hora extra"],
    ["feriados", "Feriados"],
    ["complemento_salarial", "Complemento salarial"],
    ["vale_descontado", "Vale (desconto)"],
    ["plano_saude_descontado", "Plano de saúde (desconto)"],
  ];
  const focusForm = () => formRef.current?.querySelector("select")?.focus();
  function closeHours() {
    setShowModal(false);
    setParsedFuncionarios(null);
    setParsedDiaristas(null);
  }
  function closePayroll() {
    setShowModalFolhaPdf(false);
    setParsedFolhaPdf(null);
  }
  function hoursTable(list, setList, caption) {
    return (
      <DataTable
        caption={caption}
        columns={[
          { key: "nome", label: "Colaborador" },
          { key: "horas", label: "Horas / saldo" },
          { key: "valor", label: "Valor de hora extra", numeric: true },
          { key: "origem", label: "Origem no arquivo" },
        ]}
        rows={list.map((item, idx) => ({
          nome: <strong>{item.nome}</strong>,
          horas: item.strHora
            ? `${item.strHora} (${Number(item.horas || 0).toFixed(1)}h)`
            : "—",
          valor: (
            <CurrencyField
              label={`Hora extra de ${item.nome}`}
              placeholder="0,00"
              value={item.hora_extra}
              onChange={(e) => {
                const copy = [...list];
                copy[idx] = {
                  ...copy[idx],
                  hora_extra: Number(e.target.value) || 0,
                };
                setList(copy);
              }}
            />
          ),
          origem: item.linha_original,
        }))}
        footer={{
          nome: "Total",
          valor: money(
            list.reduce((sum, item) => sum + Number(item.hora_extra || 0), 0),
          ),
        }}
        mobileSummary={{
          titleKey: "nome",
          subtitleKey: "horas",
          valueKey: "valor",
          detailKey: "origem",
        }}
      />
    );
  }
  return (
    <div className="sc-stack">
      <PageHeader
        title="Folha de pagamento"
        subtitle={
          competencia
            ? `Competência de ${formatMonth(competencia)}`
            : "Todas as competências"
        }
        actions={
          <>
            <MonthField
              label="Competência"
              value={competencia}
              onChange={setCompetencia}
            />
            {competencia && (
              <Button variant="ghost" onClick={() => setCompetencia("")}>
                Ver todas
              </Button>
            )}
            <Button variant="secondary" onClick={marcarTodasPagas}>
              Marcar todas como pagas
            </Button>
            <Button onClick={() => setShowModalFolhaPdf(true)}>
              Pré-preencher via PDF
            </Button>
            <Button variant="secondary" onClick={() => setShowModal(true)}>
              Importar banco de horas
            </Button>
          </>
        }
      />
      {error && <Callout tone="danger">{error}</Callout>}
      <div className="sc-kpi-grid">
        <StatCard
          label="Total a receber"
          value={money(totalFolhaAcumulado)}
          detail={
            competencia ? formatMonth(competencia) : "Todas as competências"
          }
        />
        <StatCard label="Lançamentos" value={String(items.length)} />
        <StatCard
          label="Funcionários na folha"
          value={String(rankingFolha.length)}
        />
      </div>
      <Card className="sc-stack">
        <Accordion
          title="Gasto com folha por período"
          summary={`${money(analisePeriodo.total)} · ${pluralize(analisePeriodo.quantidade, "lançamento", "lançamentos")}`}
          expanded={analysisExpanded}
          onToggle={() => setAnalysisExpanded(!analysisExpanded)}
        >
          <div className="sc-stack">
            <p className="sc-caption">
              Somente lançamentos da folha de pagamento.
            </p>
            <div className="sc-form-grid">
              <Field
                as="select"
                label="Ano"
                value={anoFolha}
                onChange={(e) => setAnoFolha(e.target.value)}
              >
                {anosDisponiveis.map((ano) => (
                  <option key={ano} value={ano}>
                    {ano}
                  </option>
                ))}
              </Field>
              <Field
                as="select"
                label="Período"
                value={periodoFolha}
                onChange={(e) => setPeriodoFolha(e.target.value)}
              >
                <option value="ano">Ano inteiro</option>
                <option value="semestre1">1º semestre</option>
                <option value="semestre2">2º semestre</option>
              </Field>
            </div>
            <p className="sc-caption">
              {pluralize(
                analisePeriodo.porMes.length,
                "competência",
                "competências",
              )}{" "}
              no período.
            </p>
            {analisePeriodo.porMes.length ? (
              <DataTable
                caption="Gasto com folha por competência"
                columns={[
                  { key: "competencia", label: "Competência" },
                  { key: "total", label: "Total da folha", numeric: true },
                  { key: "quantidade", label: "Lançamentos", numeric: true },
                ]}
                rows={analisePeriodo.porMes.map((item) => ({
                  competencia: formatMonth(item.competencia),
                  total: money(item.total),
                  quantidade: item.quantidade,
                }))}
                footer={{
                  competencia: "Total do período",
                  total: money(analisePeriodo.total),
                  quantidade: analisePeriodo.quantidade,
                }}
                mobileSummary={{
                  titleKey: "competencia",
                  valueKey: "total",
                  detailKey: "quantidade",
                }}
              />
            ) : (
              <p className="sc-caption">
                Nenhuma folha encontrada para o período selecionado.
              </p>
            )}
          </div>
        </Accordion>
      </Card>
      {rankingFolha.length > 0 && (
        <Card className="sc-stack">
          <h2 className="sc-section-title">Gastos por funcionário</h2>
          <p className="sc-caption">
            {competencia
              ? `Demonstrativo de ${formatMonth(competencia)}`
              : "Demonstrativo acumulado de todas as competências"}
          </p>
          {rankingFolha.map((item, idx) => (
            <div className="sc-stack" key={item.nome}>
              <div className="sc-row sc-between">
                <div>
                  <strong>
                    {idx + 1}. {item.nome}
                  </strong>
                  <p className="sc-caption">
                    {pluralize(item.quantidade, "folha", "folhas")}
                  </p>
                </div>
                <strong className="sc-numeric">{money(item.total)}</strong>
              </div>
              <Meter
                value={Math.round(
                  (item.total / (rankingFolha[0]?.total || 1)) * 100,
                )}
                label={`Gasto com folha de ${item.nome}`}
              />
            </div>
          ))}
        </Card>
      )}
      <Card className="sc-stack">
        <h2 className="sc-section-title">Adicionar lançamento</h2>
        <form ref={formRef} className="sc-stack" onSubmit={handleSubmit}>
          <div className="sc-form-grid">
            <Field
              as="select"
              label="Funcionário"
              required
              value={form.funcionario_id}
              onChange={(e) =>
                setForm({ ...form, funcionario_id: e.target.value })
              }
            >
              <option value="">Selecione o funcionário</option>
              {funcionarios.map((f) => (
                <option key={f.id} value={f.id}>
                  {nomeExibicaoFuncionario(f)}
                </option>
              ))}
            </Field>
            <MonthField
              required label="Competência do lançamento"
              value={form.competencia}
              onChange={(value) => setForm({ ...form, competencia: value })}
            />
            {salaryFields.map(([key, label]) => (
              <CurrencyField
                key={key}
                label={label}
                placeholder="0,00"
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            ))}
          </div>
          <div className="sc-actions">
            <Button type="submit">Adicionar lançamento</Button>
            <Button variant="secondary" onClick={() => setShowModal(true)}>
              Importar horas extras
            </Button>
          </div>
        </form>
      </Card>
      {items.length > 0 && <Card className="sc-stack">
        <h2 className="sc-section-title">Lançamentos da folha</h2>
        <DataTable caption="Lançamentos da folha" mobileSummary={{ titleKey:'nome', subtitleKey:'competencia', valueKey:'total', badgeKey:'status' }}
          columns={[{key:'nome',label:'Funcionário'},{key:'competencia',label:'Competência'},...salaryFields.map(([key,label]) => ({key,label,numeric:true})),{key:'total',label:'Total a receber',numeric:true},{key:'status',label:'Status'}]}
          rows={items.map((item) => ({ nome:nomeExibicaoFolha(item), competencia:formatMonth(item.competencia), ...Object.fromEntries(salaryFields.map(([key])=>[key,money(item[key])])), total:money(item.total_a_receber), status:<Badge tone={item.pago ? 'success':'warning'}>{item.pago ? 'Pago':'Pendente'}</Badge> }))}
          footer={{nome:'Total',total:money(totalFolhaAcumulado)}} />
      </Card>}
      {!items.length && (
        <Card>
          <EmptyState
            title="Nenhuma folha nesta seleção"
            description="Adicione um lançamento ou importe o PDF da contabilidade para começar."
            action={<Button onClick={focusForm}>Adicionar lançamento</Button>}
          />
        </Card>
      )}
      <Dialog
        title="Importar banco de horas"
        open={showModal}
        onClose={closeHours}
        wide
        footer={null}
      >
        <div className="sc-stack">
          <p className="sc-description">
            Anexe o relatório do sistema de ponto ou cole o texto para revisar
            as horas extras de cada colaborador.
          </p>
          <form className="sc-stack" onSubmit={handleProcessarArquivo}>
            <div className="sc-form-grid">
              <MonthField
                required label="Competência da folha"
                value={compImportacao}
                onChange={setCompImportacao}
              />
              <FileUpload
                label="Relatório de ponto"
                accept=".pdf,.txt,.csv,.xlsx,.xls"
                onChange={(e) => setFile(e.target.files[0] || null)}
              />
            </div>
            <Field
              as="textarea"
              rows={4}
              label="Texto do relatório"
              placeholder="Cole aqui o relatório de horas extras"
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
            />
            {file && (
              <p className="sc-caption">Arquivo selecionado: {file.name}</p>
            )}
            <div className="sc-actions">
              <Button variant="secondary" onClick={closeHours}>
                Cancelar
              </Button>
              <Button type="submit" loading={loadingParse}>
                Analisar arquivo ou texto
              </Button>
            </div>
          </form>
          {(parsedFuncionarios || parsedDiaristas) && (
            <>
              <Card className="sc-stack">
                <h3 className="sc-section-title">
                  Funcionários registrados ({parsedFuncionarios?.length || 0})
                </h3>
                <p className="sc-caption">
                  Estes valores serão lançados nos contracheques da folha.
                </p>
                {parsedFuncionarios?.length ? (
                  <>
                    {hoursTable(
                      parsedFuncionarios,
                      setParsedFuncionarios,
                      "Horas extras de funcionários registrados",
                    )}
                    <div className="sc-actions">
                      <Button
                        loading={loadingApply}
                        onClick={handleAplicarBancoHoras}
                      >
                        Aplicar à folha de {formatMonth(compImportacao)}
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="sc-caption">
                    Nenhum funcionário cadastrado foi identificado no relatório.
                  </p>
                )}
              </Card>
              <Card className="sc-stack">
                <div className="sc-row sc-between">
                  <h3 className="sc-section-title">
                    Diaristas e prestadores ({parsedDiaristas?.length || 0})
                  </h3>
                  <Badge tone="info">Controle separado</Badge>
                </div>
                <Callout tone="info">
                  Estes valores servem exclusivamente para controle de diaristas
                  e prestadores externos e ficam fora da folha de pagamento.
                </Callout>
                {parsedDiaristas?.length ? (
                  hoursTable(
                    parsedDiaristas,
                    setParsedDiaristas,
                    "Controle separado de diaristas e prestadores",
                  )
                ) : (
                  <p className="sc-caption">
                    Nenhum diarista ou prestador identificado neste arquivo.
                  </p>
                )}
              </Card>
            </>
          )}
        </div>
      </Dialog>
      <Dialog
        title="Pré-preencher folha via PDF"
        open={showModalFolhaPdf}
        onClose={closePayroll}
        wide
        footer={null}
      >
        <div className="sc-stack">
          <p className="sc-description">
            Anexe a folha oficial enviada pela contabilidade. Revise a
            competência e os salários líquidos antes de confirmar.
          </p>
          <form className="sc-stack" onSubmit={handleProcessarFolhaPdf}>
            <div className="sc-form-grid">
              <MonthField
                required label="Competência da folha"
                value={compFolhaPdf}
                onChange={setCompFolhaPdf}
              />
              <FileUpload
                label="Arquivo da contabilidade"
                accept=".pdf,.txt"
                onChange={(e) => setFolhaPdfFile(e.target.files[0] || null)}
              />
            </div>
            {folhaPdfFile && (
              <p className="sc-caption">
                Arquivo selecionado: {folhaPdfFile.name}
              </p>
            )}
            <div className="sc-actions">
              <Button variant="secondary" onClick={closePayroll}>
                Cancelar
              </Button>
              <Button type="submit" loading={loadingFolhaParse}>
                Ler PDF da contabilidade
              </Button>
            </div>
          </form>
          {parsedFolhaPdf && (
            <div className="sc-stack">
              <h3 className="sc-section-title">
                Valores extraídos ({parsedFolhaPdf.length})
              </h3>
              <p className="sc-caption">
                Competência detectada: {formatMonth(compFolhaPdf)}
              </p>
              <DataTable
                caption="Salários líquidos extraídos do PDF"
                columns={[
                  { key: "nome", label: "Funcionário" },
                  { key: "origem", label: "Nome no PDF" },
                  { key: "valor", label: "Salário líquido", numeric: true },
                ]}
                rows={parsedFolhaPdf.map((item, idx) => ({
                  nome: <strong>{item.nome}</strong>,
                  origem: item.nome_pdf,
                  valor: (
                    <CurrencyField
                      label={`Salário líquido de ${item.nome}`}
                      placeholder="0,00"
                      value={item.salario_liquido}
                      onChange={(e) => {
                        const copy = [...parsedFolhaPdf];
                        copy[idx] = {
                          ...copy[idx],
                          salario_liquido: Number(e.target.value) || 0,
                        };
                        setParsedFolhaPdf(copy);
                      }}
                    />
                  ),
                }))}
                footer={{
                  nome: "Total líquido",
                  valor: money(
                    parsedFolhaPdf.reduce(
                      (sum, item) => sum + Number(item.salario_liquido || 0),
                      0,
                    ),
                  ),
                }}
                mobileSummary={{
                  titleKey: "nome",
                  subtitleKey: "origem",
                  valueKey: "valor",
                }}
              />
              <div className="sc-actions">
                <Button
                  loading={loadingFolhaApply}
                  disabled={!parsedFolhaPdf.length}
                  onClick={handleAplicarFolhaPdf}
                >
                  Confirmar e pré-preencher {formatMonth(compFolhaPdf)}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Dialog>
      {dialog}
    </div>
  );
}

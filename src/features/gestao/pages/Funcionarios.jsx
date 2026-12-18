"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api.js";
import { useEmpresa } from "../EmpresaContext";
import {
  Badge,
  Button,
  Card,
  Callout,
  CurrencyField,
  DataTable,
  EmptyState,
  Field,
  Meter,
  MonthField,
  PageHeader,
  useConfirmation,
} from "@/components/design-system/components";
import { formatDate, pluralize } from "@/lib/formatters";

const empty = {
  nome: "",
  nome_completo: "",
  cargo: "",
  salario_base: "",
  insalubridade: "",
  produtividade: "",
  data_admissao: "",
  pix: "",
};

function money(v) {
  return Number(v || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export default function Funcionarios() {
  const { empresaId } = useEmpresa();
  const nameInput = useRef(null);
  const { confirm, dialog } = useConfirmation();
  const [items, setItems] = useState([]);
  const [admissaoMes, setAdmissaoMes] = useState("");
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(empty);
  const [error, setError] = useState("");

  function load() {
    api
      .get("/funcionarios")
      .then(setItems)
      .catch((err) => setError(err.message));
  }

  useEffect(load, [empresaId]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/funcionarios", {
        ...form,
        salario_base: Number(form.salario_base) || 0,
        insalubridade: Number(form.insalubridade) || 0,
        produtividade: Number(form.produtividade) || 0,
      });
      setForm(empty);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdate(id) {
    setError("");
    try {
      await api.put(`/funcionarios/${id}`, {
        ...editForm,
        salario_base: Number(editForm.salario_base) || 0,
        insalubridade: Number(editForm.insalubridade) || 0,
        produtividade: Number(editForm.produtividade) || 0,
      });
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!(await confirm("Remover este funcionário?"))) return;
    await api.del(`/funcionarios/${id}`);
    load();
  }

  function startEdit(f) {
    setEditingId(f.id);
    setEditForm({
      nome: f.nome || "",
      nome_completo: f.nome_completo || "",
      cargo: f.cargo || "",
      salario_base: f.salario_base || "",
      insalubridade: f.insalubridade || "",
      produtividade: f.produtividade || "",
      data_admissao: f.data_admissao || "",
      pix: f.pix || "",
      ativo: f.ativo ?? 1,
    });
  }

  const visibleItems = useMemo(() => admissaoMes ? items.filter((item) => String(item.data_admissao || "").startsWith(admissaoMes)) : items, [items, admissaoMes]);

  const rankingSalarios = useMemo(() => {
    return [...visibleItems].sort(
      (a, b) => Number(b.salario_base || 0) - Number(a.salario_base || 0),
    );
  }, [visibleItems]);

  const total = (key) =>
    visibleItems.reduce((sum, item) => sum + Number(item[key] || 0), 0);
  function employeeFields(value, setValue, editing = false) {
    const change = (key) => (e) =>
      setValue({ ...value, [key]: e.target.value });
    return (
      <div className="sc-form-grid">
        <Field
          label="Nome (apelido)"
          placeholder="Ex.: Dani"
          required={!editing}
          inputRef={editing ? undefined : nameInput}
          value={value.nome}
          onChange={change("nome")}
        />
        <Field
          label="Nome completo (contabilidade)"
          placeholder="Nome conforme registro"
          value={value.nome_completo}
          onChange={change("nome_completo")}
        />
        <Field
          label="Cargo"
          placeholder="Ex.: Confeiteira"
          value={value.cargo}
          onChange={change("cargo")}
        />
        <CurrencyField
          label="Salário base"
          placeholder="0,00"
          value={value.salario_base}
          onChange={change("salario_base")}
        />
        <CurrencyField
          label="Insalubridade"
          placeholder="0,00"
          value={value.insalubridade}
          onChange={change("insalubridade")}
        />
        <CurrencyField
          label="Produtividade"
          placeholder="0,00"
          value={value.produtividade}
          onChange={change("produtividade")}
        />
        <Field
          label="Data de admissão"
          type="date"
          value={value.data_admissao}
          onChange={change("data_admissao")}
        />
        <Field
          label="Chave Pix"
          placeholder="CPF, telefone, e-mail ou chave aleatória"
          value={value.pix}
          onChange={change("pix")}
        />
        {editing && (
          <Field
            as="select"
            label="Status"
            value={value.ativo}
            onChange={(e) =>
              setValue({ ...value, ativo: Number(e.target.value) })
            }
          >
            <option value={1}>Ativo</option>
            <option value={0}>Inativo</option>
          </Field>
        )}
      </div>
    );
  }
  return (
    <div className="sc-stack">
      <PageHeader
        title="Funcionários"
        subtitle={`${pluralize(visibleItems.length, "funcionário cadastrado", "funcionários cadastrados")}`}
        actions={<>
          <MonthField label="Mês de admissão" value={admissaoMes} onChange={setAdmissaoMes} />
          {admissaoMes && <Button variant="secondary" onClick={() => setAdmissaoMes("")}>Ver todos</Button>}
          <Button onClick={() => nameInput.current?.focus()}>
            Cadastrar funcionário
          </Button>
        </>}
      />
      {error && <Callout tone="danger">{error}</Callout>}
      {visibleItems.length > 0 && <Card className="sc-stack">
        <div className="sc-row sc-between">
          <div>
            <h2 className="sc-section-title">Salários base</h2>
            <p className="sc-caption">
              Comparativo dos salários cadastrados, do maior para o menor.
            </p>
          </div>
          <strong className="sc-numeric">{money(total("salario_base"))}</strong>
        </div>
        {rankingSalarios.map((item, index) => (
          <div className="sc-stack" key={item.id}>
            <div className="sc-row sc-between">
              <div>
                <strong>
                  {index + 1}. {item.nome_completo || item.nome}
                </strong>
                <p className="sc-caption">
                  {item.cargo || "Sem cargo"}
                  {Number(item.insalubridade) > 0
                    ? ` · Insalubridade: ${money(item.insalubridade)}`
                    : ""}
                  {Number(item.produtividade) > 0
                    ? ` · Produtividade: ${money(item.produtividade)}`
                    : ""}
                </p>
              </div>
              <strong className="sc-numeric">{money(item.salario_base)}</strong>
            </div>
            <Meter
              value={Math.round(
                (Number(item.salario_base || 0) /
                  (Number(rankingSalarios[0]?.salario_base) || 1)) *
                  100,
              )}
              label={`Salário base de ${item.nome}`}
            />
          </div>
        ))}
      </Card>}
      <Card className="sc-stack">
        <h2 className="sc-section-title">Cadastrar funcionário</h2>
        <form className="sc-stack" onSubmit={handleSubmit}>
          {employeeFields(form, setForm)}
          <div className="sc-actions">
            <Button type="submit">Cadastrar funcionário</Button>
          </div>
        </form>
      </Card>
      {editingId !== null && (
        <Card className="sc-stack">
          <h2 className="sc-section-title">Editar funcionário</h2>
          <form key={editingId}
            className="sc-stack"
            onSubmit={(e) => {
              e.preventDefault();
              handleUpdate(editingId);
            }}
          >
            {employeeFields(editForm, setEditForm, true)}
            <div className="sc-actions">
              <Button type="submit">Salvar alterações</Button>
              <Button variant="secondary" onClick={() => setEditingId(null)}>
                Cancelar
              </Button>
            </div>
          </form>
        </Card>
      )}
      <Card className="sc-stack">
        <h2 className="sc-section-title">Equipe cadastrada</h2>
        {!visibleItems.length ? (
          <EmptyState
            title={items.length ? "Nenhuma admissão neste mês" : "Nenhum funcionário cadastrado"}
            description={items.length ? "Escolha outro mês ou cadastre um funcionário para ampliar a equipe." : "Cadastre o primeiro funcionário para organizar os salários e a folha."}
            action={
              <Button onClick={() => nameInput.current?.focus()}>
                Cadastrar funcionário
              </Button>
            }
          />
        ) : (
          <DataTable
            caption="Funcionários cadastrados"
            columns={[
              { key: "nome", label: "Funcionário" },
              { key: "apelido", label: "Apelido" },
              { key: "cargo", label: "Cargo" },
              { key: "salario", label: "Salário base", numeric: true },
              { key: "insalubridade", label: "Insalubridade", numeric: true },
              { key: "produtividade", label: "Produtividade", numeric: true },
              { key: "admissao", label: "Admissão" },
              { key: "pix", label: "Pix" },
              { key: "status", label: "Status" },
              { key: "acoes", label: "Ações" },
            ]}
            rows={visibleItems.map((f) => ({
              nome: <strong>{f.nome_completo || f.nome}</strong>,
              apelido: f.nome,
              cargo: f.cargo || "—",
              salario: money(f.salario_base),
              insalubridade: money(f.insalubridade),
              produtividade: money(f.produtividade),
              admissao: formatDate(f.data_admissao),
              pix: f.pix || "—",
              status: (
                <Badge tone={f.ativo ? "success" : "neutral"}>
                  {f.ativo ? "Ativo" : "Inativo"}
                </Badge>
              ),
              acoes: (
                <div className="sc-actions">
                  <Button variant="secondary" onClick={() => startEdit(f)}>
                    Editar
                  </Button>
                  <Button variant="danger" onClick={() => handleDelete(f.id)}>
                    Remover
                  </Button>
                </div>
              ),
            }))}
            footer={{
              nome: "Total",
              salario: money(total("salario_base")),
              insalubridade: money(total("insalubridade")),
              produtividade: money(total("produtividade")),
            }}
            mobileSummary={{
              titleKey: "nome",
              subtitleKey: "cargo",
              valueKey: "salario",
              detailKey: "apelido",
              badgeKey: "status",
              actionsKey: "acoes",
            }}
          />
        )}
      </Card>
      {dialog}
    </div>
  );
}

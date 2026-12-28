import { useEffect, useState } from "react";

import {
  User,
  Mail,
  Shield,
  Lock,
  Power,
  Check,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { Button } from "@/components/ui/button";
import { getUserModulos } from "@/modules/user/userService";
import { CATALOGO_WIDGETS_DASHBOARD } from "@/modules/dashboardGestor/dashboardWidgetsCatalogo";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type UserFormData = {
  nome: string;
  email: string;
  senha?: string;
  role: string;
  ativo: boolean;
  /** módulos (dentre os contratados pela empresa) que esse funcionário pode acessar — só vale pra TECNICO/OPERADOR */
  modulos: string[];
};

/** Perfis cuja visão de módulo pode ser restringida por quem cadastra (gestor mexe só nesses dois). */
const PAPEIS_COM_MODULO_RESTRITO = ["TECNICO", "OPERADOR"];

type Props = {
  loading?: boolean;
  initialData?: Partial<UserFormData> & { id?: number };
  mode?: "create" | "edit";
  onSubmit: (data: UserFormData) => void;
};

type FormErrors = Partial<
  Record<keyof UserFormData, string>
>;

function validate(
  form: UserFormData,
  mode: "create" | "edit"
): FormErrors {
  const errors: FormErrors = {};

  if (!form.nome.trim()) {
    errors.nome = "Nome é obrigatório.";
  }

  if (!form.email.trim()) {
    errors.email = "E-mail é obrigatório.";
  }

  if (
    form.email &&
    !/\S+@\S+\.\S+/.test(form.email)
  ) {
    errors.email = "E-mail inválido.";
  }

  if (!form.role) {
    errors.role = "Selecione um perfil.";
  }

  if (
    mode === "create" &&
    !form.senha?.trim()
  ) {
    errors.senha = "Senha é obrigatória.";
  } else if (
    mode === "create" &&
    (form.senha?.length ?? 0) < 6
  ) {
    errors.senha =
      "A senha precisa ter pelo menos 6 caracteres.";
  }

  return errors;
}

export function UserForm({
  loading,
  initialData,
  onSubmit,
  mode = "create",
}: Props) {
  // gestor cadastra só técnico e operador; gestor novo e administrador são do dono do sistema
  const { role: meuPapel, temModulo } = usePermissoes();
  const souAdmin = meuPapel === "ADMIN";

  const modulosContratados = CATALOGO_WIDGETS_DASHBOARD.filter((w) => temModulo(w.modulo));

  const [form, setForm] =
    useState<UserFormData>({
      nome: initialData?.nome ?? "",
      email: initialData?.email ?? "",
      senha: "",
      role:
        initialData?.role ??
        "OPERADOR",
      ativo:
        initialData?.ativo ?? true,
      // cadastro novo nasce sem restrição (todos marcados); edição busca o estado
      // real do funcionário logo abaixo
      modulos: initialData?.modulos ?? modulosContratados.map((w) => w.modulo),
    });

  const [carregandoModulos, setCarregandoModulos] = useState(
    mode === "edit" && PAPEIS_COM_MODULO_RESTRITO.includes(initialData?.role ?? "") && !!initialData?.id
  );

  useEffect(() => {
    if (!carregandoModulos || !initialData?.id) return;

    let ativo = true;
    getUserModulos(initialData.id)
      .then((r) => {
        if (!ativo) return;
        setForm((f) => ({ ...f, modulos: r.permitidos }));
      })
      .finally(() => ativo && setCarregandoModulos(false));

    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só busca uma vez, ao montar
  }, []);

  function alternarModulo(modulo: string) {
    setForm((f) => {
      const atual = new Set(f.modulos);
      if (atual.has(modulo)) atual.delete(modulo);
      else atual.add(modulo);
      return { ...f, modulos: [...atual] };
    });
  }

  const [errors, setErrors] =
    useState<FormErrors>({});

  const [touched, setTouched] =
    useState<
      Partial<
        Record<
          keyof UserFormData,
          boolean
        >
      >
    >({});

  function touch(
    field: keyof UserFormData
  ) {
    setTouched((prev) => ({
      ...prev,
      [field]: true,
    }));
  }

  function handleChange<
    K extends keyof UserFormData
  >(
    field: K,
    value: UserFormData[K]
  ) {
    const updated = {
      ...form,
      [field]: value,
    };

    setForm(updated);

    if (touched[field]) {
      const errs = validate(
        updated,
        mode
      );

      setErrors((prev) => ({
        ...prev,
        [field]: errs[field],
      }));
    }
  }

  function handleSubmit(
    e: React.FormEvent
  ) {
    e.preventDefault();

    const allTouched =
      Object.fromEntries(
        Object.keys(form).map((k) => [
          k,
          true,
        ])
      ) as Partial<
        Record<
          keyof UserFormData,
          boolean
        >
      >;

    setTouched(allTouched);

    const errs = validate(
      form,
      mode
    );

    setErrors(errs);

    if (
      Object.keys(errs).length === 0
    ) {
      onSubmit(form);
    }
  }

  const baseInput =
    "h-11 w-full rounded-xl border bg-white px-4 text-sm text-slate-700 shadow-sm placeholder:text-slate-400 transition-all duration-150 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500";

  const inputClass = (
    field: keyof UserFormData
  ) =>
    `${baseInput} ${
      touched[field] &&
      errors[field]
        ? "border-red-400 focus:ring-red-100 focus:border-red-400"
        : "border-slate-200 hover:border-slate-300"
    }`;

  const selectTriggerClass = (
    field: keyof UserFormData
  ) =>
    `h-11 w-full rounded-xl border bg-white px-4 text-sm shadow-sm transition-all duration-150 hover:shadow-md focus:ring-2 ${
      touched[field] &&
      errors[field]
        ? "border-red-400 focus:ring-red-100 focus:border-red-400"
        : "border-slate-200 hover:border-slate-300 focus:ring-blue-100 focus:border-blue-500"
    }`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="w-full"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-5">

        {/* NOME */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Nome
            <span className="text-red-400">
              {" "}*
            </span>
          </label>

          <div className="relative">
            <User
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <Input
              value={form.nome}
              placeholder="Nome do usuário"
              className={`${inputClass(
                "nome"
              )} pl-10`}
              onChange={(e) =>
                handleChange(
                  "nome",
                  e.target.value
                )
              }
              onBlur={() =>
                touch("nome")
              }
            />
          </div>

          {touched.nome &&
            errors.nome && (
              <p className="text-xs text-red-500">
                {errors.nome}
              </p>
            )}
        </div>

        {/* EMAIL */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            E-mail
            <span className="text-red-400">
              {" "}*
            </span>
          </label>

          <div className="relative">
            <Mail
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <Input
              value={form.email}
              placeholder="usuario@email.com"
              className={`${inputClass(
                "email"
              )} pl-10`}
              onChange={(e) =>
                handleChange(
                  "email",
                  e.target.value
                )
              }
              onBlur={() =>
                touch("email")
              }
            />
          </div>

          {touched.email &&
            errors.email && (
              <p className="text-xs text-red-500">
                {errors.email}
              </p>
            )}
        </div>

        {/* PERFIL */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700">
            Perfil
            <span className="text-red-400">
              {" "}*
            </span>
          </label>

          <Select
            value={form.role}
            onValueChange={(v) => {
              handleChange("role", v);
              touch("role");
            }}
          >
            <SelectTrigger
              className={selectTriggerClass(
                "role"
              )}
            >
              <div className="flex items-center gap-2">
                <Shield
                  size={15}
                  className="text-slate-400"
                />
                <SelectValue />
              </div>
            </SelectTrigger>

            <SelectContent>
              {initialData?.role === "ADMIN" && (
                <SelectItem value="ADMIN">
                  Administrador
                </SelectItem>
              )}

              {(souAdmin || initialData?.role === "GESTOR") && (
                <SelectItem value="GESTOR">
                  Gestor
                </SelectItem>
              )}

              <SelectItem value="TECNICO">
                Técnico
              </SelectItem>

              <SelectItem value="OPERADOR">
                Operador
              </SelectItem>
            </SelectContent>
          </Select>

          {mode === "create" && (
            <p className="text-xs text-slate-500">
              O funcionário começa com as permissões padrão do perfil. Depois de cadastrar,
              ajuste o que ele pode acessar em “Permissões”.
            </p>
          )}
        </div>

        {/* MÓDULOS (só pra técnico/operador — gestor/admin sempre veem tudo contratado) */}
        {PAPEIS_COM_MODULO_RESTRITO.includes(form.role) && modulosContratados.length > 0 && (
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-sm font-medium text-slate-700">Módulos que esse usuário pode acessar</label>
            <p className="text-xs text-slate-500">
              Dentre os módulos contratados pela empresa. Desmarcado = não aparece no menu nem no dashboard dele.
            </p>

            {carregandoModulos ? (
              <p className="text-xs text-slate-400">Carregando...</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {modulosContratados.map((w) => {
                  const marcado = form.modulos.includes(w.modulo);
                  return (
                    <button
                      key={w.modulo}
                      type="button"
                      onClick={() => alternarModulo(w.modulo)}
                      aria-pressed={marcado}
                      className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                        marcado ? "border-blue-300 bg-blue-50/60" : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <span
                        className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          marcado ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white"
                        }`}
                      >
                        {marcado && <Check size={13} strokeWidth={3} />}
                      </span>
                      <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-slate-700">
                        <w.icon size={14} className="shrink-0 text-slate-400" />
                        {w.titulo}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STATUS */}
        {mode === "edit" && (
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">
              Status
            </label>

            <Select
              value={
                form.ativo
                  ? "ativo"
                  : "inativo"
              }
              onValueChange={(v) =>
                handleChange(
                  "ativo",
                  v === "ativo"
                )
              }
            >
              <SelectTrigger
                className={selectTriggerClass(
                  "ativo"
                )}
              >
                <div className="flex items-center gap-2">
                  <Power
                    size={15}
                    className="text-slate-400"
                  />
                  <SelectValue />
                </div>
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="ativo">
                  Ativo
                </SelectItem>

                <SelectItem value="inativo">
                  Inativo
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* SENHA */}
        {mode === "create" && (
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-sm font-medium text-slate-700">
              Senha
              <span className="text-red-400">
                {" "}*
              </span>
            </label>

            <div className="relative">
              <Lock
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <Input
                type="password"
                value={form.senha}
                placeholder="Digite a senha"
                className={`${inputClass(
                  "senha"
                )} pl-10`}
                onChange={(e) =>
                  handleChange(
                    "senha",
                    e.target.value
                  )
                }
                onBlur={() =>
                  touch("senha")
                }
              />
            </div>

            {touched.senha &&
              errors.senha && (
                <p className="text-xs text-red-500">
                  {errors.senha}
                </p>
              )}
          </div>
        )}
      </div>

      <div className="flex justify-end pt-6">
        <Button
          type="submit"
          disabled={loading}
          className="h-11 px-8 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-medium shadow-sm hover:opacity-90 active:scale-[0.98] transition-all"
        >
          {loading
            ? "Salvando..."
            : "Salvar usuário"}
        </Button>
      </div>
    </form>
  );
}
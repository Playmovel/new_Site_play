import { api } from "./api";
import type { DocsData } from "../pages/docs/DocsPage";

/**
 * Acesso à documentação da API (/docs), só para o staff da Play.
 *
 * A coleção NÃO vai no JS do site (revisão de 14/12/2026): ela vem do infiniti
 * depois do login, em três passos no backend sistema.playmovel.com.br:
 *  1. POST /api/login: confere CPF e senha (o mesmo login do SGM) e devolve o
 *     token do parceiro;
 *  2. POST /api/sessao-operador: abre a sessão do operador com a mesma senha
 *     (o diálogo de senha do SGM);
 *  3. POST /api/docs-api/colecao: devolve a coleção, só para o staff da Play.
 *
 * Token e sessão ficam só nesta função: nada vai para o sessionStorage nem
 * para o localStorage. Recarregar a página pede o login de novo.
 */
export interface DocsAcesso {
  name: string;
  data: DocsData;
}

interface LoginResponse {
  token?: unknown;
  name?: string;
  companyName?: string;
  nome?: string;
  erro?: string;
  descricao?: string;
}

interface SessaoResponse {
  sessao?: unknown;
}

type ErroHttp = {
  response?: { status?: number; data?: { erro?: string; descricao?: string } | string };
};

const SEM_ACESSO = "Acesso restrito à equipe da Play.";

function mensagemDoBackend(e: unknown): string | null {
  const d = (e as ErroHttp)?.response?.data;
  if (typeof d === "string") return d || null;
  return d?.descricao || d?.erro || null;
}

function statusDe(e: unknown): number | null {
  return (e as ErroHttp)?.response?.status ?? null;
}

async function entrar(cpf: string, password: string): Promise<{ token: string; name: string }> {
  try {
    const res = await api.post<LoginResponse>("/api/login", {
      cpf,
      password,
      latitude: "Geolocalização indisponível",
      longitude: "Geolocalização indisponível",
      acao_realizada: "Login",
      tipo_login: "SGM",
      origem: "NOVO SGM",
    });

    const data = res.data;
    if (data && typeof data.token === "string" && data.token) {
      return { token: data.token, name: data.name || data.companyName || data.nome || "" };
    }
    // alguns backends RPC devolvem 200 com { erro, descricao }
    throw new Error(data?.descricao || data?.erro || "CPF ou senha inválidos.");
  } catch (e: unknown) {
    if ((e as ErroHttp)?.response) {
      throw new Error(mensagemDoBackend(e) || "Não foi possível entrar. Confira o CPF e a senha.");
    }
    if (e instanceof Error) throw e;
    throw new Error("Não foi possível entrar. Tente novamente.");
  }
}

async function abrirSessao(token: string, cpf: string, password: string): Promise<string> {
  try {
    const res = await api.post<SessaoResponse>("/api/sessao-operador", { token, cpf, senha: password });
    if (typeof res.data?.sessao === "string" && res.data.sessao) return res.data.sessao;
  } catch (e: unknown) {
    // 429: muitas tentativas de senha (a mensagem diz quanto esperar).
    if (statusDe(e) === 429) throw new Error(mensagemDoBackend(e) || "Muitas tentativas. Tente mais tarde.");
    // A senha já passou no login: aqui o 401 é quem não pode abrir a sessão.
    if (statusDe(e) === 401 || statusDe(e) === 403) throw new Error(SEM_ACESSO);
  }
  throw new Error("Não foi possível entrar. Tente novamente.");
}

async function carregarColecao(token: string, sessao: string): Promise<DocsData> {
  try {
    const res = await api.post<DocsData>(
      "/api/docs-api/colecao",
      { token },
      { headers: { "X-Sessao-Operador": sessao } },
    );
    if (Array.isArray(res.data?.collections) && res.data.collections.length > 0) return res.data;
  } catch (e: unknown) {
    if (statusDe(e) === 401 || statusDe(e) === 403) throw new Error(SEM_ACESSO);
  }
  throw new Error("Não foi possível carregar a documentação. Tente novamente.");
}

export async function entrarNaDocs(cpfRaw: string, password: string): Promise<DocsAcesso> {
  const cpf = (cpfRaw || "").replace(/\D/g, "");

  const { token, name } = await entrar(cpf, password);
  const sessao = await abrirSessao(token, cpf, password);
  const data = await carregarColecao(token, sessao);

  return { name, data };
}

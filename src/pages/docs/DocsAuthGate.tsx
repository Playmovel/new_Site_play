import { useState, type FormEvent } from "react";
import DocsPage from "./DocsPage";
import { entrarNaDocs, type DocsAcesso } from "../../services/docsAuthService";
import "./docs.css";

/**
 * Protege a /docs: a documentação só existe depois do login (CPF + senha do
 * SGM), porque a coleção vem do infiniti e só para o staff da Play (ver
 * docsAuthService). O acesso fica só na memória: recarregar pede o login de novo.
 */

function formatCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

export default function DocsAuthGate() {
  const [acesso, setAcesso] = useState<DocsAcesso | null>(null);
  const [cpf, setCpf] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      setAcesso(await entrarNaDocs(cpf, password));
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar.");
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setAcesso(null);
    setCpf("");
    setPassword("");
    setError("");
  };

  if (acesso) return <DocsPage data={acesso.data} onLogout={logout} />;

  return (
    <div className="docs-login">
      <form className="docs-login-card" onSubmit={onSubmit}>
        <div className="docs-login-brand">play<i>.</i><span>API</span></div>
        <h1>Documentação da API</h1>
        <p>Acesso restrito. Entre com seu login do SGM.</p>

        <label className="docs-login-field">
          <span>CPF</span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="username"
            placeholder="000.000.000-00"
            value={cpf}
            onChange={(e) => setCpf(formatCpf(e.target.value))}
            required
          />
        </label>

        <label className="docs-login-field">
          <span>Senha</span>
          <input
            type="password"
            autoComplete="current-password"
            placeholder="Sua senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {error && <div className="docs-login-err">{error}</div>}

        <button className="docs-login-btn" type="submit" disabled={loading}>
          {loading ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}

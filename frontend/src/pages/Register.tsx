import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../store/auth";

export default function Register() {
  const navigate = useNavigate();
  const setAuth = useAuth((s) => s.setAuth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.register(email, password);
      setAuth({ token: res.token, userId: res.user_id, email: res.email });
      navigate("/", { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-full flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-surface rounded-ds-lg border border-line p-6">
        <h1 className="text-xl font-semibold mb-4">Create account</h1>
        <form onSubmit={onSubmit} className="space-y-3">
          <label className="block">
            <span className="block text-sm text-muted mb-1">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-ds border border-line bg-raised text-fg px-3 py-2 focus:outline-none focus:border-accent"
            />
          </label>
          <label className="block">
            <span className="block text-sm text-muted mb-1">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-ds border border-line bg-raised text-fg px-3 py-2 focus:outline-none focus:border-accent"
            />
          </label>
          {error && <div className="text-sm text-negative" role="alert">{error}</div>}
          <button
            type="submit"
            disabled={loading || !email || !password}
            className="w-full rounded-ds bg-accent hover:bg-accent-hover text-accent-fg font-medium py-2 disabled:opacity-50"
          >
            {loading ? "Creating..." : "Create account"}
          </button>
        </form>
        <p className="text-sm text-muted mt-4">
          Already have one? <Link to="/login" className="text-neutral underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

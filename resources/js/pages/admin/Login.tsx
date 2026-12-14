import { Head, Link, useForm } from "@inertiajs/react";
import type { FormEvent } from "react";
import { AdminGate } from "../../admin/AdminApp";

export default function Login() {
  const form = useForm({ email: "", password: "" });

  function submit(e: FormEvent) {
    e.preventDefault();
    form.post("/admin/login", { onFinish: () => form.reset("password") });
  }

  return (
    <AdminGate>
      <Head title="Вход для организаторов" />
      <h1>Вход для организаторов</h1>
      <form onSubmit={submit} className="stack">
        <label>
          <span className="field-label">Эл. почта</span>
          <input
            type="email"
            autoComplete="username"
            value={form.data.email}
            onChange={(e) => form.setData("email", e.target.value)}
            required
          />
        </label>
        <label>
          <span className="field-label">Пароль</span>
          <input
            type="password"
            autoComplete="current-password"
            value={form.data.password}
            onChange={(e) => form.setData("password", e.target.value)}
            required
          />
        </label>
        {form.errors.email && (
          <p className="field-error" role="alert">
            Неверная почта или пароль, либо слишком много попыток. Попробуйте
            позже.
          </p>
        )}
        <button className="btn btn-primary" disabled={form.processing}>
          {form.processing ? "Вход…" : "Войти"}
        </button>
      </form>
      <Link href="/">Назад на сайт голосования</Link>
    </AdminGate>
  );
}

import { Head, Link, router, usePage } from "@inertiajs/react";
import { AdminGate } from "../../admin/AdminApp";

export default function NoAccess() {
  const { user } = usePage<{ user: { email: string } | null }>().props;
  return (
    <AdminGate>
      <Head title="Нет доступа" />
      <h1>Нет доступа к панели</h1>
      <p>
        Вы вошли как {user?.email}, но эта учётная запись не является
        организатором. Попросите владельца проекта сделать её администратором.
      </p>
      <button
        className="btn btn-ghost"
        onClick={() => router.post("/admin/logout")}
      >
        Выйти
      </button>
      <Link href="/">Назад на сайт голосования</Link>
    </AdminGate>
  );
}

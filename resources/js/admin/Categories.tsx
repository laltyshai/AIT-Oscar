import { useState, type FormEvent } from "react";
import { useAdmin } from "./AdminApp";
import {
  adminMessage,
  createCategory,
  deleteCategory,
  updateCategory,
} from "./adminData";
import { ruPlural } from "../i18n/format";
import type { Category, NomineeType } from "../lib/types";

export default function Categories() {
  const { categories, nominations, votes, refresh } = useAdmin();
  const [err, setErr] = useState<string | null>(null);

  async function act(fn: () => Promise<void>) {
    setErr(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      console.error(e);
      setErr(adminMessage(e, "Изменение не сохранилось. Попробуйте ещё раз."));
    }
  }

  const ballots = (c: Category) =>
    (nominations[c.id]?.length ?? 0) + (votes[c.id]?.length ?? 0);
  const sorted = [...categories].sort(
    (a, b) => Number(a.archived) - Number(b.archived) || a.order - b.order,
  );

  return (
    <section className="admin-section">
      <h1>Номинации</h1>
      <p className="muted">
        Лучше всего работают 5–10 номинаций. Если в номинации уже есть
        бюллетени, её можно только архивировать, но не удалить, чтобы ничего не
        потерялось.
      </p>
      {err && (
        <p className="field-error" role="alert">
          {err}
        </p>
      )}

      <NewCategory
        nextOrder={categories.length + 1}
        onCreate={(input) => act(() => createCategory(input))}
      />

      <ul className="admin-list">
        {sorted.map((c) => (
          <CategoryRow
            key={c.id}
            cat={c}
            ballots={ballots(c)}
            onSave={(patch) => act(() => updateCategory(c.id, patch))}
            onDelete={() => {
              if (confirm(`Удалить «${c.title}»? Это нельзя отменить.`))
                act(() => deleteCategory(c.id));
            }}
          />
        ))}
      </ul>
    </section>
  );
}

function NewCategory({
  nextOrder,
  onCreate,
}: {
  nextOrder: number;
  onCreate: (c: {
    title: string;
    description: string;
    nomineeType: NomineeType;
    order: number;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<NomineeType>("student");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    await onCreate({
      title: title.trim(),
      description: description.trim(),
      nomineeType: type,
      order: nextOrder,
    });
    setTitle("");
    setDescription("");
    setBusy(false);
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>Добавить номинацию</h2>
      <label>
        <span className="field-label">Название</span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="напр. Лучший отладчик"
          maxLength={60}
          required
        />
      </label>
      <label>
        <span className="field-label">Краткое описание</span>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="напр. Находит ошибку, пока остальные ещё читают стек вызовов"
          maxLength={160}
        />
      </label>
      <fieldset className="radio-row">
        <legend className="field-label">Кого можно номинировать</legend>
        <label>
          <input
            type="radio"
            checked={type === "student"}
            onChange={() => setType("student")}
          />{" "}
          Студентов (курс 1–4)
        </label>
        <label>
          <input
            type="radio"
            checked={type === "teacher"}
            onChange={() => setType("teacher")}
          />{" "}
          Преподавателей
        </label>
      </fieldset>
      <div>
        <button className="btn btn-primary" disabled={busy}>
          Добавить номинацию
        </button>
      </div>
    </form>
  );
}

function CategoryRow({
  cat,
  ballots,
  onSave,
  onDelete,
}: {
  cat: Category;
  ballots: number;
  onSave: (patch: Partial<Category>) => Promise<void>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(cat.title);
  const [description, setDescription] = useState(cat.description);
  const [order, setOrder] = useState(cat.order);

  if (editing)
    return (
      <li className="card stack">
        <label>
          <span className="field-label">Название</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={60}
          />
        </label>
        <label>
          <span className="field-label">Описание</span>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={160}
          />
        </label>
        <label>
          <span className="field-label">Позиция в списке</span>
          <input
            type="number"
            min={1}
            value={order}
            onChange={(e) => setOrder(Number(e.target.value))}
          />
        </label>
        <div className="inline">
          <button
            className="btn btn-primary"
            onClick={async () => {
              await onSave({
                title: title.trim(),
                description: description.trim(),
                order,
              });
              setEditing(false);
            }}
          >
            Сохранить
          </button>
          <button className="btn btn-quiet" onClick={() => setEditing(false)}>
            Отмена
          </button>
        </div>
      </li>
    );

  return (
    <li className={`card row ${cat.archived ? "is-archived" : ""}`}>
      <div className="row-main">
        <h3>
          {cat.order}. {cat.title}
        </h3>
        {cat.description && <p className="muted">{cat.description}</p>}
        <p className="small">
          <span className={`tag tag-${cat.nomineeType}`}>
            {cat.nomineeType === "teacher" ? "Преподаватели" : "Студенты"}
          </span>{" "}
          {ballots} {ruPlural(ballots, "бюллетень", "бюллетеня", "бюллетеней")}
          {cat.archived && ", в архиве (скрыта от участников)"}
        </p>
      </div>
      <div className="row-actions">
        <button className="btn btn-ghost" onClick={() => setEditing(true)}>
          Изменить
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => onSave({ archived: !cat.archived })}
        >
          {cat.archived ? "Восстановить" : "В архив"}
        </button>
        {ballots === 0 && (
          <button className="btn btn-danger" onClick={onDelete}>
            Удалить
          </button>
        )}
      </div>
    </li>
  );
}

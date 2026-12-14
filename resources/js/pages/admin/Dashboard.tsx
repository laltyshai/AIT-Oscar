import { Head } from "@inertiajs/react";
import { LocaleProvider } from "../../i18n/LocaleContext";
import AdminApp, { type Section } from "../../admin/AdminApp";

export default function Dashboard({ section }: { section: Section }) {
  return (
    <>
      <Head title="Панель организатора" />
      <LocaleProvider forced="ru">
        <AdminApp section={section} />
      </LocaleProvider>
    </>
  );
}

import { createInertiaApp } from "@inertiajs/react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import VoterLayout from "./layouts/VoterLayout";
import pages from "./pages.generated";

const VOTER_PAGES = new Set(["Home", "Nominate", "Vote", "Results"]);
const voterLayout = (page: ReactNode) => <VoterLayout>{page}</VoterLayout>;

createInertiaApp({
  resolve: async (name) => {
    const loader = pages[name as keyof typeof pages];

    if (!loader) {
      throw new Error(`Inertia page not found: ${name}`);
    }

    const module = await loader();
    const page = module.default as { layout?: typeof voterLayout };

    if (VOTER_PAGES.has(name)) {
      page.layout = voterLayout;
    }

    return module.default;
  },

  setup({ el, App, props }) {
    createRoot(el).render(<App {...props} />);
  },
});

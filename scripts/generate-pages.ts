import { Glob } from "bun";

const glob = new Glob("./resources/js/pages/**/*.tsx");

const pages = Array.from(glob.scanSync(".")).map((file) => {
  const name = file.replace("./resources/js/pages/", "").replace(/\.tsx$/, "");

  const importPath = `./pages/${name}`;

  return `    '${name}': () => import('${importPath}')`;
});

const output = `export default {
${pages.join(",\n")}
};\n`;

await Bun.write("./resources/js/pages.generated.ts", output);

console.log(`Generated ${pages.length} page imports`);

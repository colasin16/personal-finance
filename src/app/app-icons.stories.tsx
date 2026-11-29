import type { Meta, StoryObj } from "@storybook/nextjs-vite";
const ICONS = [
  { file: "icon.svg", src: new URL("./icon.svg", import.meta.url).href, sizes: [16, 32, 64, 128, 256] },
  { file: "apple-icon.png", src: new URL("./apple-icon.png", import.meta.url).href, sizes: [60, 180] },
  { file: "favicon.ico", src: new URL("./favicon.ico", import.meta.url).href, sizes: [16, 32] },
];

/** App icons from src/app (Next.js file-based metadata), shown at the sizes browsers and devices use. */
function AppIcons() {
  return (
    <div className="space-y-8">
      {ICONS.map(({ file, src, sizes }) => (
        <section key={file} className="space-y-3">
          <h2 className="font-mono text-sm text-muted-foreground">{file}</h2>
          <div className="flex flex-wrap items-end gap-6">
            {sizes.map((size) => (
              <figure key={size} className="flex flex-col items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} width={size} height={size} alt={`${file} at ${size}px`} />
                <figcaption className="text-xs text-muted-foreground">{size}px</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const meta = { title: "Brand/App icons", component: AppIcons } satisfies Meta<typeof AppIcons>;
export default meta;

export const Default: StoryObj<typeof meta> = {};

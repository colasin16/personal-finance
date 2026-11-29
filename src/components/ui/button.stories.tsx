import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  ArrowLeft,
  ArrowRight,
  ChartPie,
  Check,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  FileText,
  Flag,
  List,
  ListFilter,
  Loader2,
  Plus,
  RotateCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "./button";

const meta = {
  title: "UI/Button",
  component: Button,
  args: { children: "Button" },
  argTypes: {
    variant: { control: "select", options: ["default", "brand", "outline", "secondary", "ghost", "destructive", "link"] },
    size: { control: "select", options: ["default", "xs", "sm", "lg", "icon"] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      {(["default", "brand", "outline", "secondary", "ghost", "destructive", "link"] as const).map((variant) => (
        <Button key={variant} {...args} variant={variant}>
          {variant}
        </Button>
      ))}
    </div>
  ),
};

export const WithIcon: Story = {
  args: { variant: "outline", size: "sm", children: [<Trash2 key="icon" />, " Remove"] },
};

function Group({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </section>
  );
}

/** The button patterns the app actually uses, with their real labels and icons, grouped by role. */
export const InTheApp: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <div className="max-w-3xl space-y-6">
      <Group title="Brand call to action" note="One per screen at most: upload statements, choose files, landing page sign-up.">
        <Button variant="brand">
          <Upload /> Upload statements
        </Button>
        <Button variant="brand">Choose files</Button>
        <Button variant="brand" size="lg">
          Get started for free <ArrowRight />
        </Button>
      </Group>

      <Group title="Primary" note="Form submits and dialog confirmations.">
        <Button>
          <ArrowRight /> Continue
        </Button>
        <Button size="sm">Apply</Button>
        <Button className="w-40">Done</Button>
        <Button disabled>
          <Loader2 className="animate-spin" /> Saving
        </Button>
      </Group>

      <Group title="Outline" note="Secondary actions on rows and page headers.">
        <Button variant="outline">
          <Plus /> Add account
        </Button>
        <Button variant="outline">
          <ListFilter /> Filters
        </Button>
        <Button variant="outline" size="sm">
          <FileText /> View PDF
        </Button>
        <Button variant="outline" size="sm">
          <RotateCw /> Retry
        </Button>
        <Button variant="outline" size="sm">
          Review <ArrowRight />
        </Button>
      </Group>

      <Group title="Ghost" note="Low-emphasis navigation and dismiss actions.">
        <Button variant="ghost" size="sm">
          <ArrowLeft /> Back to import
        </Button>
        <Button variant="ghost" size="sm">
          Sign in
        </Button>
        <Button variant="ghost">Cancel</Button>
      </Group>

      <Group title="Destructive" note="Deleting statements, accounts or members, always behind a confirmation.">
        <Button variant="outline">Cancel</Button>
        <Button variant="destructive">
          <Trash2 /> Delete
        </Button>
      </Group>

      <Group title="Confirm statement" note="Green approval kept for marking a reviewed statement as correct.">
        <Button className="bg-emerald-600 hover:bg-emerald-700">
          <Check /> Confirm statement
        </Button>
      </Group>

      <Group title="Icon buttons" note="Toolbar, row menus and month steppers; always with an aria-label.">
        <Button variant="ghost" size="icon" aria-label="Previous month">
          <ChevronLeft />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Next month">
          <ChevronRight />
        </Button>
        <Button variant="ghost" size="icon" aria-label="More actions">
          <Ellipsis />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Close">
          <X />
        </Button>
      </Group>

      <Group title="Toggle pairs" note="Selected option is secondary, the other ghost (net worth chart, category view); the Needs attention filter is default when on, outline when off.">
        <div className="flex gap-1">
          <Button size="sm" variant="secondary">
            Total
          </Button>
          <Button size="sm" variant="ghost">
            By account
          </Button>
        </div>
        <div className="flex gap-1">
          <Button size="icon-sm" variant="secondary" aria-label="List" aria-pressed>
            <List />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Pie chart" aria-pressed={false}>
            <ChartPie />
          </Button>
        </div>
        <Button size="sm" variant="default">
          <Flag /> Needs attention
        </Button>
        <Button size="sm" variant="outline">
          <Flag /> Needs attention
        </Button>
      </Group>
    </div>
  ),
};

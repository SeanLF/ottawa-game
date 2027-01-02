import { defineCatalog } from "@json-render/core";
import { shadcnComponentDefinitions as standard } from "@json-render/shadcn/catalog";
import { z } from "zod";
import { schema } from "../../base/design/catalog.ts";

const side = z.enum(["top", "left", "right"]),
  how = z.object({ kind: z.enum(["key", "button", "symbol", "word"]), name: z.string() });
export const catalog = defineCatalog(schema, {
  components: {
    Tabs: standard.Tabs,
    Grid: standard.Grid,
    Stack: standard.Stack,
    ToggleGroup: standard.ToggleGroup,
    Switch: standard.Switch,
    Slider: {
      ...standard.Slider,
      props: standard.Slider.props.extend({
        day: z.tuple([z.number(), z.number()]).nullable().describe("for a time of day: when the sun rises and sets"),
        months: z.boolean().nullable().describe("true for a month of the year: names and season colours"),
        disabled: z.boolean().nullable(),
        percent: z
          .boolean()
          .nullable()
          .describe("a share of the usual, set when it is let go because the page itself changes with it"),
      }),
    },
    Menu: {
      props: z.object({
        label: z.string(),
        items: z.array(z.object({ label: z.string(), value: z.string() })),
        value: z.string().nullable(),
        waits: z
          .record(z.string(), z.string())
          .nullable()
          .describe("choices that cannot be taken now, each with the one word it waits for"),
        apart: z.array(z.string()).describe("choices that stand below a line and are left out while they wait"),
      }),
      description: "one choice out of many, behind a button that shows it",
    },
    Group: {
      props: z.object({ says: z.string().nullable() }),
      description: "rows that belong together, with their name or a line above",
    },
    Scenes: {
      props: z.object({
        says: z.string(),
        of: z.string().nullable().describe("the value that is chosen now"),
      }),
      description: "a choice whose answers stand there as pictures",
    },
    Scene: {
      props: z.object({
        says: z.string(),
        path: z.string(),
        picture: z.string(),
        is: z.string().describe("the value this picture stands for"),
      }),
      description: "one picture to choose",
    },
    Pills: { props: z.object({ says: z.string() }), description: "a row of pills, each on or off by itself" },
    Pill: {
      props: z.object({ says: z.string(), path: z.string(), symbol: z.string(), checked: z.boolean().nullable() }),
      description: "one thing that is shown or not",
    },
    Weather: {
      props: z.object({}),
      description: "one short line with the weather outside now, while the page follows it",
    },
    Field: {
      props: z.object({
        says: z.string(),
        path: z.string().describe("which value of the record it changes"),
        bare: z.boolean().describe("true when the control says it all, so the name is only read aloud"),
      }),
      description: "one setting: its name and its control",
    },
    Row: {
      props: z.object({ says: z.string(), also: z.string().nullable(), how: z.array(how) }),
      description: "one control: what it does and how to do it",
    },
    Fingers: { props: z.object({}), description: "what fingers do on a screen, and what each button there is for" },
    Stage: {
      props: z.object({}),
      description: "a large picture of the controller, words on both sides and a line from each to its part",
    },
    Keyboard: { props: z.object({}), description: "the whole keyboard with what each key does written on it" },
    Either: { props: z.object({}), description: "the first child where there is room for it, else the second" },
    Side: { props: z.object({ side }), description: "the words on one side of the picture" },
    Label: {
      props: z.object({
        side,
        points: z.array(z.number()).describe("the outline of the part, x and y in turn, in the units of the picture"),
        via: z.array(z.array(z.number())).describe("points the line goes round"),
        keys: z.array(z.string()),
      }),
      description: "what one part does",
    },
    Game: {
      props: z.object({}),
      description:
        "what a running game shows: the point you aim at, hearts, counts, one line and a button to start again",
    },
    Stats: { props: z.object({}), description: "panel with readings" },
    Frames: { props: z.object({}), description: "graph of the last frames" },
    Copies: {
      props: z.object({
        all: z.array(z.object({ says: z.string(), name: z.string().describe("which live value it shows") })),
      }),
      description: "live values on one line; a click on one copies it",
    },
    Head: {
      props: z.object({ says: z.string(), name: z.string().describe("which live value it shows"), first: z.boolean() }),
      description: "a live value in large figures",
    },
    Reading: {
      props: z.object({
        says: z.string(),
        name: z.string().describe("which live value it shows"),
        starts: z.boolean().describe("a line stands above it"),
      }),
      description: "one live value",
    },
  },
});
export type How = z.infer<typeof how>;

import { defineCatalog } from "@json-render/core";
import { shadcnComponentDefinitions as standard } from "@json-render/shadcn/catalog";
import { z } from "zod";
import { schema } from "../design/catalog";

const how = z.object({ kind: z.enum(["key", "button", "symbol", "word"]), name: z.string() });
export const catalog = defineCatalog(schema, {
  components: {
    Tabs: standard.Tabs,
    Grid: standard.Grid,
    Stack: standard.Stack,
    ToggleGroup: standard.ToggleGroup,
    Switch: standard.Switch,
    Slider: { ...standard.Slider, props: standard.Slider.props.extend({ day: z.tuple([z.number(), z.number()]).nullable().describe("for a time of day: when the sun rises and sets"), months: z.boolean().nullable().describe("true for a month of the year: names and season colours"), disabled: z.boolean().nullable() }) },
    Weather: { props: z.object({}), description: "one short line with the weather outside now, while the page follows it" },
    Field: { props: z.object({ says: z.string(), path: z.string().describe("which value of the record it changes"), disabled: z.boolean().nullable() }), description: "one setting: its name and its control" },
    Row: { props: z.object({ says: z.string(), also: z.string().nullable(), how: z.array(how) }), description: "one control: what it does and how to do it" },
    Pad: { props: z.object({}), description: "the controller drawing, its sides around it and a line from every card to its button" },
    PadSide: { props: z.object({ side: z.enum(["top", "left", "right"]) }), description: "the cards on one side of the drawing" },
    PadCard: { props: z.object({ dot: z.tuple([z.number(), z.number()]).describe("where the line ends, in pixels of the drawing") }), description: "the rows of one group of buttons" },
    Lines: { props: z.object({}), description: "the first-run guide, one line at a time" },
    Line: { props: z.object({ parts: z.array(z.object({ kind: z.enum(["text", "action"]), name: z.string() })) }), description: "one sentence of the guide; an action is drawn as its key or button" },
    Game: { props: z.object({}), description: "what a running game shows: the point you aim at, hearts, counts, one line and a button to start again" },
    Stats: { props: z.object({}), description: "dark panel with readings" },
    Frames: { props: z.object({}), description: "graph of the last frames" },
    Reading: { props: z.object({ says: z.string(), name: z.string().describe("which live value it shows") }), description: "one live value" },
  },
});
export type How = z.infer<typeof how>;

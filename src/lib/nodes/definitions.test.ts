import { describe, expect, it } from "vitest";
import {
  createNode,
  findPort,
  newInputField,
  portsForNode,
  readInputFields,
  templateVariables,
} from "@/lib/nodes/definitions";

describe("input fields", () => {
  it("reads only valid field entries", () => {
    const fields = readInputFields({
      fields: [
        { id: "a", key: "text_1", type: "text", label: "Prompt", value: "hi" },
        { id: "b", key: "image_1", type: "image" },
        { id: "c", key: "x", type: "other" },
        { id: 3, key: "y", type: "text" },
        "nope",
      ],
    });
    expect(fields).toHaveLength(2);
    expect(fields[1]).toMatchObject({
      key: "image_1",
      type: "image",
      label: "image_1",
      value: "",
    });
  });

  it("returns an empty list for missing data", () => {
    expect(readInputFields({})).toEqual([]);
    expect(readInputFields({ fields: "nope" })).toEqual([]);
  });

  it("allocates a unique key and label", () => {
    const first = newInputField("text", []);
    expect(first.key).toBe("text_1");
    const second = newInputField("text", [first]);
    expect(second.key).toBe("text_2");
    const skipped = newInputField("text", [
      first,
      { ...second, id: "x", key: "text_2", label: "x", value: "" },
    ]);
    expect(skipped.key).toBe("text_3");
    expect(skipped.id).not.toBe(first.id);
  });
});

describe("template variables", () => {
  it("extracts unique variables in order and ignores whitespace", () => {
    expect(
      templateVariables("Hello {{ name }}, {{audience}} and {{name}}!"),
    ).toEqual(["name", "audience"]);
  });

  it("ignores malformed tokens and caps the list", () => {
    expect(templateVariables("{{ 1bad }} {{ok}} {{}}")).toEqual(["ok"]);
    const many = Array.from({ length: 20 }, (_, i) => `{{v${i}}}`).join(" ");
    expect(templateVariables(many)).toHaveLength(12);
  });
});

describe("portsForNode", () => {
  it("derives input node outputs from fields", () => {
    const ports = portsForNode({
      type: "input",
      data: {
        fields: [
          { id: "a", key: "text_1", type: "text", label: "Prompt" },
          { id: "b", key: "image_1", type: "image" },
        ],
      },
    });
    expect(ports.inputs).toEqual([]);
    expect(ports.outputs.map((port) => `${port.id}:${port.type}`)).toEqual([
      "a:text",
      "b:image",
    ]);
  });

  it("derives template handles from the template text", () => {
    const ports = portsForNode({
      type: "template",
      data: { template: "{{topic}} / {{tone}}" },
    });
    expect(ports.inputs.map((port) => port.id)).toEqual(["topic", "tone"]);
    expect(ports.outputs).toEqual([
      expect.objectContaining({ id: "text", type: "text" }),
    ]);
  });

  it("finds ports only on the requested side", () => {
    const node = { type: "llm" as const, data: {} };
    expect(findPort(node, "inputs", "prompt")?.type).toBe("text");
    expect(findPort(node, "outputs", "prompt")).toBeUndefined();
    expect(findPort(node, "outputs", null)).toBeUndefined();
  });
});

describe("createNode", () => {
  it("merges default data with overrides", () => {
    const node = createNode("crop", { x: 1, y: 2 }, { width: 40 });
    expect(node.type).toBe("crop");
    expect(node.position).toEqual({ x: 1, y: 2 });
    expect(node.data).toMatchObject({ width: 40, height: 80, x: 10, y: 10 });
    expect(typeof node.id).toBe("string");
  });
});

import { z, type ZodObject, type ZodRawShape } from "zod";
import type { ToolDefinition } from "../providers/base.js";

export abstract class BaseSkill<T extends ZodRawShape = ZodRawShape> {
  abstract readonly name: string;
  abstract readonly description: string;
  abstract readonly parameters: ZodObject<T>;

  abstract execute(params: z.infer<ZodObject<T>>): Promise<string>;

  /** Convert this skill into the LLM tool format used by providers. */
  toToolDefinition(): ToolDefinition {
    return {
      name: this.name,
      description: this.description,
      parameters: zodToJsonSchema(this.parameters),
    };
  }

  /** Validate and execute with raw input (from LLM tool calls). */
  async run(rawParams: Record<string, unknown>): Promise<string> {
    const parsed = this.parameters.parse(rawParams);
    return this.execute(parsed);
  }
}

/**
 * Minimal Zod-to-JSON-Schema converter supporting the types skills typically use.
 * Handles string, number, boolean, enum, optional, array, and object shapes.
 */
function zodToJsonSchema(schema: ZodObject<ZodRawShape>): Record<string, unknown> {
  const shape = schema.shape;
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const [key, value] of Object.entries(shape)) {
    const { jsonType, isOptional } = zodFieldToJson(value as z.ZodTypeAny);
    properties[key] = jsonType;
    if (!isOptional) {
      required.push(key);
    }
  }

  return {
    type: "object",
    properties,
    ...(required.length ? { required } : {}),
  };
}

function zodFieldToJson(field: z.ZodTypeAny): { jsonType: Record<string, unknown>; isOptional: boolean } {
  let isOptional = false;
  let current = field;

  // Unwrap optionals
  if (current instanceof z.ZodOptional) {
    isOptional = true;
    current = current.unwrap();
  }
  if (current instanceof z.ZodDefault) {
    current = current.removeDefault();
  }

  if (current instanceof z.ZodString) {
    return { jsonType: { type: "string", description: current.description ?? "" }, isOptional };
  }
  if (current instanceof z.ZodNumber) {
    return { jsonType: { type: "number", description: current.description ?? "" }, isOptional };
  }
  if (current instanceof z.ZodBoolean) {
    return { jsonType: { type: "boolean", description: current.description ?? "" }, isOptional };
  }
  if (current instanceof z.ZodEnum) {
    return {
      jsonType: { type: "string", enum: current.options, description: current.description ?? "" },
      isOptional,
    };
  }
  if (current instanceof z.ZodArray) {
    const inner = zodFieldToJson(current.element);
    return { jsonType: { type: "array", items: inner.jsonType, description: current.description ?? "" }, isOptional };
  }

  // Fallback
  return { jsonType: { type: "string", description: current.description ?? "" }, isOptional };
}

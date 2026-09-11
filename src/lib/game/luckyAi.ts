import { createServerFn } from "@tanstack/react-start";
import { LUCKY_ACTIONS, createLuckyWheelPack } from "./luckyWheel";

interface LuckyRefreshInput {
  previousIds?: string[];
}

interface OpenAIOutputPart {
  type?: string;
  text?: string;
}

interface OpenAIResponseBody {
  output?: Array<{ content?: OpenAIOutputPart[] }>;
}

function responseText(body: OpenAIResponseBody): string | null {
  for (const item of body.output ?? []) {
    for (const part of item.content ?? []) {
      if (part.type === "output_text" && typeof part.text === "string")
        return part.text;
    }
  }
  return null;
}

/**
 * AI only chooses from the reviewed action library; it cannot invent or
 * return unreviewed intimate content. Without a server key, the same button
 * stays useful by returning a cryptographically shuffled local pack.
 */
export const refreshLuckyWheel = createServerFn({ method: "POST" })
  .validator((input: LuckyRefreshInput) => ({
    previousIds: Array.isArray(input.previousIds)
      ? input.previousIds
          .filter((id): id is string => typeof id === "string")
          .slice(0, 8)
      : [],
  }))
  .handler(async ({ data }) => {
    const fallback = createLuckyWheelPack(LUCKY_ACTIONS, data.previousIds).map(
      (action) => action.id,
    );
    const apiKey = process.env["OPENAI_API_KEY"];
    if (!apiKey) return { actionIds: fallback, source: "local" as const };

    try {
      const candidates = LUCKY_ACTIONS.map((action) => ({
        id: action.id,
        label: action.label.replace("\n", " "),
        intensity: action.intensity,
        points: action.points,
      }));
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env["OPENAI_LUCKY_MODEL"] ?? "gpt-6-astra",
          instructions:
            "Select a varied, playful wheel pack for a consenting married adult couple. Select IDs only from the supplied reviewed library. Avoid the previous IDs when possible. Return JSON matching the schema.",
          input: JSON.stringify({ candidates, previousIds: data.previousIds }),
          text: {
            format: {
              type: "json_schema",
              name: "lucky_wheel_pack",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  actionIds: {
                    type: "array",
                    minItems: 8,
                    maxItems: 8,
                    items: {
                      type: "string",
                      enum: LUCKY_ACTIONS.map((action) => action.id),
                    },
                  },
                },
                required: ["actionIds"],
                additionalProperties: false,
              },
            },
          },
          max_output_tokens: 300,
          store: false,
        }),
      });
      if (!response.ok)
        return { actionIds: fallback, source: "local" as const };
      const body = (await response.json()) as OpenAIResponseBody;
      const text = responseText(body);
      if (!text) return { actionIds: fallback, source: "local" as const };
      const parsed = JSON.parse(text) as { actionIds?: unknown };
      const actionIds = Array.isArray(parsed.actionIds)
        ? parsed.actionIds.filter(
            (id): id is string =>
              typeof id === "string" &&
              LUCKY_ACTIONS.some((action) => action.id === id),
          )
        : [];
      if (new Set(actionIds).size !== 8)
        return { actionIds: fallback, source: "local" as const };
      return { actionIds, source: "ai" as const };
    } catch {
      return { actionIds: fallback, source: "local" as const };
    }
  });

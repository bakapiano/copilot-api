import type { Model } from "~/services/copilot/get-models"

import { state } from "~/lib/state"

/**
 * The `[1m]` suffix on a model id is a Claude Code convention to request
 * the 1M-context variant of a Claude model. The `/v1/models` route adds
 * this suffix to display ids when the upstream capability reports
 * `max_context_window_tokens === 1_000_000`, and Claude Code reads it back
 * via `/\[1m\]/i` to enable its 1M-context UI/budget.
 *
 * GitHub Copilot exposes the actual 1M-context Claude SKUs under a
 * `-1m-internal` upstream id (e.g. `claude-opus-4.7-1m-internal`). The
 * upstream `/v1/models` listing does NOT advertise these SKUs, but the
 * `/v1/chat/completions` endpoint accepts them and grants the full 1M
 * window. Without this rewrite, requests for `claude-opus-4.7[1m]` are
 * forwarded as-is and fall back to the standard ~168k prompt limit,
 * producing `model_max_prompt_tokens_exceeded` errors on long contexts.
 *
 * Strip the `[1m]` marker and append `-1m-internal` so the request lands
 * on the real 1M SKU. Idempotent if the base id already carries a
 * `-1m` / `-1m-internal` suffix.
 */
export const rewriteOneMContextModelId = (modelId: string): string => {
  const match = modelId.match(/^(.+?)\[1m\]$/i)
  if (!match) return modelId
  const base = match[1]
  if (/-1m(?:-internal)?$/i.test(base)) return base
  return `${base}-1m-internal`
}

export const findEndpointModel = (sdkModelId: string): Model | undefined => {
  const models = state.models?.data ?? []
  const exactMatch = models.find((m) => m.id === sdkModelId)
  if (exactMatch) {
    return exactMatch
  }

  const normalized = _normalizeSdkModelId(sdkModelId)
  if (!normalized) {
    return undefined
  }

  const modelName = `claude-${normalized.family}-${normalized.version}`
  const model = models.find((m) => m.id === modelName)
  if (model) {
    return model
  }

  return undefined
}

/**
 * Normalizes an SDK model ID to extract the model family and version.
 * this method from github copilot extension
 * Examples:
 * - "claude-opus-4-5-20251101" -> { family: "opus", version: "4.5" }
 * - "claude-3-5-sonnet-20241022" -> { family: "sonnet", version: "3.5" }
 * - "claude-sonnet-4-20250514" -> { family: "sonnet", version: "4" }
 * - "claude-haiku-3-5-20250514" -> { family: "haiku", version: "3.5" }
 * - "claude-haiku-4.5" -> { family: "haiku", version: "4.5" }
 */
const _normalizeSdkModelId = (
  sdkModelId: string,
): { family: string; version: string } | undefined => {
  const lower = sdkModelId.toLowerCase()

  // Strip date suffix (8 digits at the end)
  const withoutDate = lower.replace(/-\d{8}$/, "")

  // Pattern 1: claude-{family}-{major}-{minor} (e.g., claude-opus-4-5, claude-haiku-3-5)
  const pattern1 = withoutDate.match(/^claude-(\w+)-(\d+)-(\d+)$/)
  if (pattern1) {
    return { family: pattern1[1], version: `${pattern1[2]}.${pattern1[3]}` }
  }

  // Pattern 2: claude-{major}-{minor}-{family} (e.g., claude-3-5-sonnet)
  const pattern2 = withoutDate.match(/^claude-(\d+)-(\d+)-(\w+)$/)
  if (pattern2) {
    return { family: pattern2[3], version: `${pattern2[1]}.${pattern2[2]}` }
  }

  // Pattern 3: claude-{family}-{major}.{minor} (e.g., claude-haiku-4.5)
  const pattern3 = withoutDate.match(/^claude-(\w+)-(\d+)\.(\d+)$/)
  if (pattern3) {
    return { family: pattern3[1], version: `${pattern3[2]}.${pattern3[3]}` }
  }

  // Pattern 4: claude-{family}-{major} (e.g., claude-sonnet-4)
  const pattern4 = withoutDate.match(/^claude-(\w+)-(\d+)$/)
  if (pattern4) {
    return { family: pattern4[1], version: pattern4[2] }
  }

  // Pattern 5: claude-{major}-{family} (e.g., claude-3-opus)
  const pattern5 = withoutDate.match(/^claude-(\d+)-(\w+)$/)
  if (pattern5) {
    return { family: pattern5[2], version: pattern5[1] }
  }

  return undefined
}

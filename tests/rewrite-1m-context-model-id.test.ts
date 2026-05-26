import { describe, expect, test } from "bun:test"

import { rewriteOneMContextModelId } from "../src/lib/models"

describe("rewriteOneMContextModelId", () => {
  test("rewrites [1m] suffix to -1m-internal SKU", () => {
    expect(rewriteOneMContextModelId("claude-opus-4.7[1m]")).toBe(
      "claude-opus-4.7-1m-internal",
    )
  })

  test("is case-insensitive on the marker", () => {
    expect(rewriteOneMContextModelId("claude-opus-4.7[1M]")).toBe(
      "claude-opus-4.7-1m-internal",
    )
  })

  test("leaves ids without [1m] alone", () => {
    expect(rewriteOneMContextModelId("claude-opus-4.7")).toBe("claude-opus-4.7")
    expect(rewriteOneMContextModelId("gpt-5.5")).toBe("gpt-5.5")
  })

  test("is idempotent when base already has -1m / -1m-internal", () => {
    expect(rewriteOneMContextModelId("claude-opus-4.7-1m-internal[1m]")).toBe(
      "claude-opus-4.7-1m-internal",
    )
    expect(rewriteOneMContextModelId("claude-opus-4.7-1m[1m]")).toBe(
      "claude-opus-4.7-1m",
    )
  })

  test("only strips [1m] when it is a trailing marker", () => {
    // No marker -> no rewrite
    expect(rewriteOneMContextModelId("claude-[1m]-mid")).toBe("claude-[1m]-mid")
  })
})

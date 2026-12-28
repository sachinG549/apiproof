import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "APIProof: regression tests for how AI agents use your API";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0c0c0f", color: "#ededf1", padding: "72px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 600 }}>
          <div style={{ width: 44, height: 44, borderRadius: 10, background: "#7b74ff", display: "flex", alignItems: "center", justifyContent: "center", color: "#0c0c0f", fontSize: 30 }}><svg width="40" height="40" viewBox="0 0 32 32"><path d="M9 17.5l4.5 4.5L23 11" fill="none" stroke="#0c0c0f" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
          APIProof
        </div>
        <div style={{ display: "flex", fontSize: 72, lineHeight: 1.05, fontWeight: 600, maxWidth: 980, letterSpacing: -2 }}>
          Regression tests for how AI agents use your API.
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#a6a6b2" }}>Multi-step task success across Claude, GPT and Gemini, on every pull request.</div>
      </div>
    ),
    size,
  );
}

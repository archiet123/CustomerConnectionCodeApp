import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

type FetchEntityResult = {
  value: Record<string, any>[];
};

type PowerContextType = {
  fetchEntitySet: (
    entitySet: string,
    select?: string
  ) => Promise<FetchEntityResult>;
  sendGetRequest: (
    url: string,
    headers?: Record<string, string>
  ) => Promise<{ status: number; body: any }>;
};

const PowerContext = createContext<PowerContextType | undefined>(undefined);

type PowerProviderProps = {
  children?: ReactNode;
  dataverseBaseUrl?: string;
  accessToken?: string;
};

export default function PowerProvider({
  children,
  dataverseBaseUrl: dataverseBaseUrlProp,
  accessToken: accessTokenProp,
}: PowerProviderProps) {
  // Read env safely in browser builds without referencing bare `process`
  const env =
    (globalThis as any).process?.env ?? (globalThis as any).__env ?? {};
  const dataverseBaseUrl =
    dataverseBaseUrlProp ?? env.REACT_APP_DATAVERSE_BASE_URL;
  const accessToken = accessTokenProp ?? env.REACT_APP_DATAVERSE_TOKEN;

  const fetchEntitySet = async (
    entitySet: string,
    select = ""
  ): Promise<FetchEntityResult> => {
    if (!dataverseBaseUrl) {
      throw new Error("dataverseBaseUrl is not configured on PowerProvider");
    }
    if (!accessToken) {
      throw new Error("accessToken is not provided to PowerProvider");
    }

    const url = `${dataverseBaseUrl.replace(/\/$/, "")}/${entitySet}${
      select ? "?$select=" + encodeURIComponent(select) : ""
    }`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        "OData-MaxVersion": "4.0",
        "OData-Version": "4.0",
      },
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Dataverse fetch failed: ${res.status} ${text}`);
    }

    return (await res.json()) as FetchEntityResult;
  };

  const sendGetRequest = async (
    url: string,
    headers: Record<string, string> = {}
  ) => {
    const res = await fetch(url, { method: "GET", headers });
    const contentType = res.headers.get("content-type") ?? "";
    let body: any;
    if (contentType.includes("application/json")) {
      body = await res.json();
    } else {
      body = await res.text();
    }
    return { status: res.status, body };
  };

  // UI state for simple HTTP tool
  const [url, setUrl] = useState<string>("");
  const [headersText, setHeadersText] = useState<string>("{}");
  const [authHeader, setAuthHeader] = useState<string>("");
  const [reqLoading, setReqLoading] = useState<boolean>(false);
  const [reqStatus, setReqStatus] = useState<number | null>(null);
  const [reqResponse, setReqResponse] = useState<any>(null);
  const [reqError, setReqError] = useState<string | null>(null);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setReqError(null);
    setReqResponse(null);
    setReqStatus(null);

    let parsedHeaders: Record<string, string> = {};
    try {
      parsedHeaders = headersText.trim() ? JSON.parse(headersText) : {};
      if (typeof parsedHeaders !== "object" || Array.isArray(parsedHeaders)) {
        throw new Error("Headers must be a JSON object of key/value pairs.");
      }
    } catch (err: any) {
      //setReqError("Headers JSON parse error: " + err?.message ?? String(err));
      return;
    }

    if (authHeader.trim()) {
      parsedHeaders["Authorization"] = authHeader.trim();
    }

    if (!url.trim()) {
      setReqError("URL is required.");
      return;
    }

    setReqLoading(true);
    try {
      const result = await sendGetRequest(url.trim(), parsedHeaders);
      setReqStatus(result.status);
      setReqResponse(result.body);
    } catch (err: any) {
      setReqError(String(err));
    } finally {
      setReqLoading(false);
    }
  };

  return (
    <PowerContext.Provider value={{ fetchEntitySet, sendGetRequest }}>
      <div className="http-tool">
        <strong className="http-title">HTTP GET tool</strong>

        <form onSubmit={handleSubmit} className="http-form">
          <label className="http-label">
            URL
            <input
              className="http-input"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://api.example.com/endpoint"
            />
          </label>

          <label className="http-label">
            Headers (JSON)
            <textarea
              className="http-textarea"
              value={headersText}
              onChange={(e) => setHeadersText(e.target.value)}
              placeholder='{"Accept":"application/json"}'
            />
          </label>

          <label className="http-label">
            Authorization header (optional)
            <input
              className="http-input"
              type="text"
              value={authHeader}
              onChange={(e) => setAuthHeader(e.target.value)}
              placeholder="Bearer ey..."
            />
          </label>

          <div className="http-actions">
            <button type="submit" disabled={reqLoading} className="btn">
              {reqLoading ? "Sending..." : "Send GET"}
            </button>
            <button
              type="button"
              onClick={() => {
                setUrl("");
                setHeadersText("{}");
                setAuthHeader("");
                setReqResponse(null);
                setReqError(null);
                setReqStatus(null);
              }}
              className="btn btn-secondary"
            >
              Reset
            </button>
          </div>

          <div className="http-result">
            {reqError && <div className="http-error">Error: {reqError}</div>}

            {reqStatus !== null && (
              <div className="http-status">
                <strong>Status:</strong> {reqStatus}
              </div>
            )}

            {reqResponse !== null && (
              <div className="http-response">
                <strong>Response:</strong>
                <pre className="response-pre">
                  {typeof reqResponse === "string"
                    ? reqResponse
                    : JSON.stringify(reqResponse, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </form>
      </div>

      {children}
    </PowerContext.Provider>
  );
}

export function usePower() {
  const ctx = useContext(PowerContext);
  if (!ctx) throw new Error("usePower must be used within PowerProvider");
  return ctx;
}

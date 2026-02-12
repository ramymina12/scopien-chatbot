"use client";

import { Button } from "./ui/button";
import { Download, ExternalLink } from "lucide-react";
import { useEffect, useState, useRef, useCallback } from "react";
// @ts-ignore
import type html2pdf from "html2pdf.js";

interface ActionableResponseProps {
    htmlContent: string;
    /** Optional: a CSS selector that appears only after your script renders data */
    readySelector?: string; // e.g. "#report[data-loaded='true']" or ".row-rendered"
}

export function ActionableResponse({
    htmlContent,
    readySelector,
}: ActionableResponseProps) {
    const [h2p, setH2p] = useState<typeof html2pdf | null>(null);
    const [iframeSrc, setIframeSrc] = useState<string | undefined>(undefined);
    const [isDomReady, setIsDomReady] = useState(false);
    const iframeRef = useRef<HTMLIFrameElement>(null);

    // --- util: wait until a selector exists (fallback if you can't modify the HTML) ---
    const waitForSelector = useCallback(
        (doc: Document, selector: string, timeoutMs = 10000) => {
            return new Promise<void>((resolve, reject) => {
                if (!selector) return resolve();

                const found = () => !!doc.querySelector(selector);
                if (found()) return resolve();

                const obs = new MutationObserver(() => {
                    if (found()) {
                        obs.disconnect();
                        resolve();
                    }
                });

                obs.observe(doc.documentElement, {
                    childList: true,
                    subtree: true,
                });
                const t = setTimeout(() => {
                    obs.disconnect();
                    reject(
                        new Error(`Timed out waiting for selector: ${selector}`)
                    );
                }, timeoutMs);

                // Clean up if resolved early
                const done = () => {
                    clearTimeout(t);
                    obs.disconnect();
                };
                // Patch resolve to cleanup
                const origResolve = resolve as any;
                resolve = (...args: any[]) => {
                    done();
                    return origResolve(...args);
                };
            });
        },
        []
    );

    // --- load html2pdf.js ---
    useEffect(() => {
        // @ts-ignore
        import("html2pdf.js").then((m) => setH2p(() => m.default));
    }, []);

    // --- create blob URL for iframe ---
    useEffect(() => {
        if (!htmlContent) return;
        const blob = new Blob([injectReadyNotifier(htmlContent)], {
            type: "text/html",
        });
        const url = URL.createObjectURL(blob);
    setIframeSrc(url);
        setIsDomReady(false);
        return () => URL.revokeObjectURL(url);
    }, [htmlContent]);

    // --- listen for "ready" postMessage from the iframe content ---
    useEffect(() => {
        const onMessage = (e: MessageEvent) => {
            // We only care about our custom message type
            if (e.data && e.data.type === "AR_RENDER_READY") {
                setIsDomReady(true);
            }
        };
        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, []);

    const openInNewTab = () => {
        const blob = new Blob([htmlContent], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
    };

    const downloadPdf = async () => {
        if (!h2p || !iframeRef.current) return;

        const iframe = iframeRef.current;
        const doc = iframe.contentDocument;
        if (!doc) return;

        // If you can’t modify the HTML to postMessage “ready”, fall back to a selector wait.
        if (!isDomReady && readySelector) {
            try {
                await waitForSelector(doc, readySelector, 15000);
                setIsDomReady(true);
            } catch {
                // Continue anyway; worst case we capture partially rendered DOM.
            }
        }

        const opt = {
            margin: 1,
            filename: `report-${new Date().toISOString().split("T")[0]}.pdf`,
            image: { type: "jpeg", quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true, logging: false },
            jsPDF: { unit: "in", format: "letter", orientation: "portrait" },
        } as const;

        // IMPORTANT: generate from the live DOM, not the raw HTML string
        const node = doc.documentElement; // or doc.body
        await h2p().from(node).set(opt).save();
    };

    return (
        <div className="w-full">
            <iframe
                key={htmlContent.length}
                ref={iframeRef}
                src={iframeSrc || undefined}
                className="w-full h-[600px] border rounded-md bg-white"
                title="HTML Content"
                // allow-scripts + allow-same-origin lets your code run and keeps it accessible to the parent
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                onLoad={async () => {
                    // If a readySelector is provided, try the fallback automatically after load
                    if (
                        !isDomReady &&
                        readySelector &&
                        iframeRef.current?.contentDocument
                    ) {
                        try {
                            await waitForSelector(
                                iframeRef.current.contentDocument,
                                readySelector,
                                15000
                            );
                            setIsDomReady(true);
                        } catch {
                            // ignore timeout; user can still click Download and we’ll attempt anyway
                        }
                    }
                }}
            />
            <div className="flex gap-2 mt-4">
                <Button variant="outline" size="sm" onClick={openInNewTab}>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open in New Tab
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadPdf}
                    disabled={!h2p}
                >
                    <Download className="mr-2 h-4 w-4" />
                    Download PDF
                </Button>
            </div>
        </div>
    );
}

/**
 * Inject a tiny script that notifies the parent window when the page is "ready".
 * You can enhance this to signal after your fetch/render completes (see notes below).
 */
function injectReadyNotifier(html: string): string {
    const notifier = `
<script>
(function () {
  // Basic ready: after window load + a couple animation frames
  function signalReady() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      parent.postMessage({ type: "AR_RENDER_READY" }, "*");
    }));
  }
  window.addEventListener("load", signalReady, { once: true });

  // OPTIONAL: If your app sets window.AR_MANUAL_READY=true when it finishes rendering dynamic data,
  // you can do: new MutationObserver(() => { if (window.AR_MANUAL_READY) { obs.disconnect(); signalReady(); } }).observe(document.documentElement,{subtree:true,childList:true,attributes:true});
})();
</script>`;
    // insert before </body> if possible
    if (html.includes("</body>"))
        return html.replace("</body>", `${notifier}\n</body>`);
    return html + notifier;
}

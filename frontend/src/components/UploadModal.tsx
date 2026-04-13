import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X, Upload, FileText, AlertTriangle, Check } from "lucide-react";
import { api } from "@/api/client";
import type { Account, UploadPreview, ImportResult } from "@/types";

type Step = "select" | "preview" | "done";

export default function UploadModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>("select");
  const [selectedAccount, setSelectedAccount] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<UploadPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { data: accounts } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => api.getAccounts(),
  });

  const handleFile = useCallback(
    async (f: File) => {
      if (!selectedAccount) return;
      setFile(f);
      setLoading(true);
      setError("");
      try {
        const p = await api.previewUpload(selectedAccount, f);
        setPreview(p);
        setStep("preview");
      } catch (e: any) {
        setError(e.message || "Failed to parse file");
      } finally {
        setLoading(false);
      }
    },
    [selectedAccount]
  );

  const handleImport = async () => {
    if (!selectedAccount || !file) return;
    setLoading(true);
    setError("");
    try {
      const r = await api.importFile(selectedAccount, file);
      setResult(r);
      setStep("done");
      queryClient.invalidateQueries();
    } catch (e: any) {
      setError(e.message || "Import failed");
    } finally {
      setLoading(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="card w-full max-w-lg mx-4 max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100">
          <h2 className="font-semibold text-lg">Upload Statement</h2>
          <button onClick={onClose} className="btn-ghost p-1.5 -mr-1.5">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          {/* Step 1: Select account + file */}
          {step === "select" && (
            <>
              <div>
                <label className="block text-sm font-medium mb-1.5">Account</label>
                <select
                  className="input"
                  value={selectedAccount ?? ""}
                  onChange={(e) => setSelectedAccount(Number(e.target.value) || null)}
                >
                  <option value="">Select an account…</option>
                  {accounts?.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.institution || a.type})
                    </option>
                  ))}
                </select>
              </div>

              <div
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
                  selectedAccount
                    ? "border-surface-300 hover:border-brand-500 cursor-pointer"
                    : "border-surface-200 opacity-50 cursor-not-allowed"
                }`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={selectedAccount ? onDrop : undefined}
                onClick={() => {
                  if (!selectedAccount) return;
                  const input = document.createElement("input");
                  input.type = "file";
                  input.accept = ".csv,.pdf,.ofx,.qfx";
                  input.onchange = () => {
                    if (input.files?.[0]) handleFile(input.files[0]);
                  };
                  input.click();
                }}
              >
                <Upload size={32} className="mx-auto mb-3 text-surface-300" />
                <p className="text-sm font-medium">
                  Drop a file here or click to browse
                </p>
                <p className="text-xs text-surface-300 mt-1">CSV, PDF, OFX, QFX</p>
              </div>

              {loading && (
                <p className="text-sm text-surface-700 text-center animate-pulse">
                  Parsing file…
                </p>
              )}
            </>
          )}

          {/* Step 2: Preview */}
          {step === "preview" && preview && (
            <>
              <div className="flex items-center gap-2 text-sm">
                <FileText size={16} className="text-surface-700" />
                <span className="font-medium">{preview.filename}</span>
                <span className="text-surface-300">
                  — {preview.parseable_rows} of {preview.total_rows} rows parsed
                </span>
              </div>

              {preview.duplicate_count > 0 && (
                <p className="text-sm text-amber-600">
                  {preview.duplicate_count} likely duplicate(s) will be skipped.
                </p>
              )}

              <div className="max-h-64 overflow-y-auto border border-surface-200 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-surface-50 sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Date</th>
                      <th className="text-left px-3 py-2 font-medium">Description</th>
                      <th className="text-right px-3 py-2 font-medium">Amount</th>
                      <th className="px-3 py-2 font-medium w-16">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-100">
                    {preview.transactions.slice(0, 50).map((t) => (
                      <tr
                        key={t.row_number}
                        className={t.is_duplicate ? "opacity-40" : ""}
                      >
                        <td className="px-3 py-1.5 font-mono">
                          {t.date || "—"}
                        </td>
                        <td className="px-3 py-1.5 truncate max-w-[200px]">
                          {t.description}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono">
                          {t.amount != null ? t.amount.toFixed(2) : "—"}
                        </td>
                        <td className="px-3 py-1.5 text-center">
                          {t.is_duplicate && (
                            <span className="badge bg-amber-100 text-amber-700">
                              dup
                            </span>
                          )}
                          {t.parse_error && (
                            <span className="badge bg-red-100 text-red-700">
                              err
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Step 3: Done */}
          {step === "done" && result && (
            <div className="text-center py-6">
              <div className="mx-auto h-12 w-12 rounded-full bg-brand-100 flex items-center justify-center mb-3">
                <Check size={24} className="text-brand-600" />
              </div>
              <h3 className="font-semibold text-lg mb-1">Import Complete</h3>
              <p className="text-sm text-surface-700">
                {result.imported_count} transactions imported.{" "}
                {result.duplicate_count > 0 &&
                  `${result.duplicate_count} duplicates skipped. `}
                {result.transfer_count > 0 &&
                  `${result.transfer_count} transfers detected. `}
                {result.needs_review_count > 0 &&
                  `${result.needs_review_count} need review.`}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-surface-100">
          {step === "preview" && (
            <>
              <button
                className="btn-secondary"
                onClick={() => {
                  setStep("select");
                  setPreview(null);
                }}
              >
                Back
              </button>
              <button
                className="btn-primary"
                onClick={handleImport}
                disabled={loading || !preview?.parseable_rows}
              >
                {loading ? "Importing…" : `Import ${preview?.parseable_rows ?? 0} transactions`}
              </button>
            </>
          )}
          {step === "done" && (
            <button className="btn-primary" onClick={onClose}>
              Done
            </button>
          )}
          {step === "select" && (
            <button className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

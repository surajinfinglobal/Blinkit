import { useCallback, useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import { getAllhelp } from "../services/orderService";

export default function HelpSection() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRequests(await getAllhelp());
    } catch (requestError) {
      setError(requestError.message || "Help requests could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAllhelp()
      .then((helpRequests) => {
        if (active) setRequests(helpRequests);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Help requests could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="rounded-2xl bg-surface-container-lowest p-space-lg shadow-sm">
      <PageHeader
        eyebrow="Customer Support"
        title="Help Requests"
        description="Review customer issues submitted for their orders."
        actions={
          <button
            type="button"
            onClick={loadRequests}
            disabled={loading}
            className="rounded-xl bg-primary-container px-4 py-2 font-label-md text-label-md font-bold text-on-primary-container disabled:opacity-60"
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        }
      />

      {error && (
        <p role="alert" className="mb-4 rounded-xl bg-error-container p-3 text-sm text-on-error-container">
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-on-surface-variant">Loading help requests...</p>
      ) : requests.length === 0 ? (
        <p className="py-8 text-center text-sm text-on-surface-variant">No help requests found.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-surface-container">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead className="bg-surface-container-low text-xs uppercase tracking-wider text-on-surface-variant">
              <tr>
                <th className="px-4 py-3 font-bold">Customer</th>
                <th className="px-4 py-3 font-bold">Order</th>
                <th className="px-4 py-3 font-bold">Issue</th>
                <th className="px-4 py-3 font-bold">Submitted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container text-sm text-on-surface">
              {requests.map((request) => (
                <tr key={request._id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{request.userId?.name || "Customer"}</div>
                    <div className="text-xs text-on-surface-variant">{request.userId?.phone || "—"}</div>
                  </td>
                  <td className="px-4 py-3">{request.orderId || "—"}</td>
                  <td className="max-w-md whitespace-normal px-4 py-3">
                    {request.issue || "No issue details provided"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-on-surface-variant">
                    {request.createdAt ? new Date(request.createdAt).toLocaleString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

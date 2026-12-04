import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Award,
  Hash,
  Share2,
  Copy,
  Check,
  Printer,
  Sparkles,
  ChevronLeft,
  RefreshCw,
} from "lucide-react";
import { certificatesApi } from "../services/api";
import Footer from "../components/Footer";

export default function VerifyCertificate() {
  const { uuid: routeUuid } = useParams();
  const navigate = useNavigate();

  const [inputUuid, setInputUuid] = useState(routeUuid || "");
  const [loading, setLoading] = useState(false);
  const [certData, setCertData] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchCertificate = useCallback(async (idToVerify) => {
    if (!idToVerify || !idToVerify.trim()) return;
    try {
      setLoading(true);
      setErrorMessage("");
      const data = await certificatesApi.verify(idToVerify.trim());
      if (data && data.verified !== false) {
        setCertData(data);
      } else {
        setCertData(null);
        setErrorMessage(
          data?.message || "Certificate with this UUID is not authentic or has been revoked."
        );
      }
    } catch {
      setCertData(null);
      setErrorMessage(`Certificate with UUID '${idToVerify}' could not be cryptographically validated.`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!routeUuid) return;
    const t = setTimeout(() => {
      setInputUuid(routeUuid);
      fetchCertificate(routeUuid);
    }, 0);
    return () => clearTimeout(t);
  }, [routeUuid, fetchCertificate]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (inputUuid.trim()) {
      navigate(`/verify-cert/${inputUuid.trim()}`);
      fetchCertificate(inputUuid.trim());
    }
  };

  const copySignatureHash = () => {
    if (certData?.signatureHash) {
      navigator.clipboard.writeText(certData.signatureHash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    }
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0A0E1A]">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-certificate-container {
            border: 3px solid #0A0E1A !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      {/* Sticky Header */}
      <header className="no-print sticky top-0 z-40 border-b border-gray-100 bg-white/95 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/contests"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#5A6478] hover:text-[#E5322D] transition"
            >
              <ChevronLeft size={16} /> Contests
            </Link>
            <span className="text-[#E5E7EB]">|</span>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#065F46]">
              <ShieldCheck size={14} className="text-[#059669]" />
              Public Certificate Verifier
            </div>
          </div>

          <form onSubmit={handleSearch} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={inputUuid}
                onChange={(e) => setInputUuid(e.target.value)}
                placeholder="kz-cert-uuid..."
                className="w-full rounded-full border border-[#E5E7EB] bg-[#F8FAFC] pl-8 pr-4 py-2 text-xs text-[#0A0E1A] placeholder-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:outline-none font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-full bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shrink-0"
            >
              {loading ? <RefreshCw size={13} className="animate-spin" /> : "Verify"}
            </button>
          </form>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {certData && (
          <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-white border border-[#A7F3D0] flex items-center justify-center text-[#059669] shrink-0">
                <CheckCircle2 size={21} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-base font-bold text-[#065F46]">
                    Authentic Cryptographic Certificate
                  </h2>
                  <span className="rounded-full bg-white border border-[#A7F3D0] px-2.5 py-0.5 text-[10px] font-mono font-bold text-[#059669]">
                    SHA-256 SIGNED
                  </span>
                </div>
                <p className="text-xs text-[#065F46]/80 mt-0.5">
                  Verified by the Knightzone Competitive Programming Accreditation Registry.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={copyShareLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#A7F3D0] bg-white px-3.5 py-2 text-xs font-semibold text-[#065F46] hover:bg-[#F8FAFC] transition"
              >
                {copiedLink ? <Check size={13} /> : <Share2 size={13} />}
                {copiedLink ? "Copied!" : "Share Link"}
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm"
              >
                <Printer size={14} />
                Print / Save PDF
              </button>
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="no-print rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-[#FECACA] text-[#E5322D]">
              <ShieldAlert size={24} />
            </div>
            <h3 className="font-heading text-lg font-bold text-[#0A0E1A]">Certificate Not Verified</h3>
            <p className="text-xs text-[#B91C1C] max-w-md mx-auto">{errorMessage}</p>
          </div>
        )}

        {!certData && !errorMessage && !loading && (
          <div className="no-print rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center space-y-2">
            <h2 className="font-heading text-lg font-bold text-[#0A0E1A]">Enter a Certificate UUID</h2>
            <p className="text-xs text-[#5A6478] max-w-md mx-auto">
              Paste your official Knightzone certificate UUID above to verify its cryptographic SHA-256 signature against the backend registry.
            </p>
          </div>
        )}

        {certData && (
          <div className="print-certificate-container relative overflow-hidden rounded-3xl border-2 border-[#E5E7EB] bg-white p-6 sm:p-12 shadow-sm">
            <div className="relative z-10 space-y-8 text-center">
              <div className="flex flex-col items-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-[#D97706] mb-4">
                  <Award className="h-8 w-8" />
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1 text-[11px] font-mono font-bold uppercase tracking-wider text-[#B45309] mb-2">
                  <Sparkles size={12} /> KNIGHTZONE ACCREDITED CERTIFICATE
                </div>
                <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0A0E1A] tracking-tight">
                  Certificate of Achievement
                </h1>
                <p className="text-xs text-[#5A6478] uppercase tracking-widest mt-1">
                  This official document certifies that
                </p>
              </div>

              <div className="py-3 border-b border-[#E5E7EB] max-w-lg mx-auto">
                <div className="font-heading text-3xl sm:text-4xl font-extrabold text-[#E5322D] tracking-tight">
                  {certData.recipientName}
                </div>
                <div className="text-xs font-mono text-[#5A6478] mt-1">{certData.recipientEmail}</div>
              </div>

              <div className="max-w-2xl mx-auto space-y-2">
                <p className="text-sm text-[#5A6478] leading-relaxed">
                  Has successfully competed in the national competitive programming championship and achieved distinction in
                </p>
                <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#0A0E1A]">
                  {certData.contestTitle}
                </h3>
              </div>

              <div className="flex flex-wrap justify-center items-center gap-4 pt-2">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-center min-w-[120px]">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#B45309] block">Rank Secured</span>
                  <span className="text-2xl font-extrabold text-[#D97706] font-mono">#{certData.rank}</span>
                </div>

                <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-5 py-3 text-center min-w-[120px]">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#065F46] block">Final Score</span>
                  <span className="text-2xl font-extrabold text-[#059669] font-mono">{certData.score} PTS</span>
                </div>

                <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] px-5 py-3 text-center min-w-[120px]">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#5A6478] block">Issue Date</span>
                  <span className="text-sm font-bold text-[#0A0E1A] font-mono mt-1 block">{certData.issueDate}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 max-w-2xl mx-auto text-left space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[10px] uppercase text-[#5A6478] tracking-wider flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-[#059669]" />
                    SHA-256 Cryptographic Digest Fingerprint
                  </span>
                  <button
                    type="button"
                    onClick={copySignatureHash}
                    className="no-print text-[11px] font-mono font-semibold text-[#E5322D] hover:underline flex items-center gap-1"
                  >
                    {copiedHash ? <Check size={11} /> : <Copy size={11} />}
                    {copiedHash ? "Copied" : "Copy Hash"}
                  </button>
                </div>
                <div className="rounded-xl bg-white p-3 font-mono text-[11px] text-[#065F46] break-all border border-[#E5E7EB] leading-relaxed select-all">
                  {certData.signatureHash}
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px] text-[#5A6478] font-mono pt-1">
                  <span>UUID: <span className="text-[#0A0E1A] font-bold">{certData.uuid}</span></span>
                  <span>Issued By: <span className="text-[#0A0E1A]">{certData.issuer}</span></span>
                </div>
              </div>

              <div className="pt-6 border-t border-[#E5E7EB] flex flex-col sm:flex-row items-center justify-between gap-6 max-w-2xl mx-auto text-xs text-[#5A6478]">
                <div className="text-center sm:text-left">
                  <div className="font-serif italic text-base text-[#0A0E1A] border-b border-[#E5E7EB] pb-1 mb-1 font-bold">
                    {certData.signatoryName || "Accreditation Chair"}
                  </div>
                  <span className="text-[10px] uppercase font-mono tracking-wider">Knightzone Registry</span>
                </div>

                <div className="h-16 w-16 rounded-full border-2 border-dashed border-[#059669]/50 flex items-center justify-center p-1 bg-[#ECFDF5]">
                  <div className="h-full w-full rounded-full border border-[#059669] flex flex-col items-center justify-center text-[8px] font-black uppercase text-[#065F46] tracking-tighter">
                    <span>VERIFIED</span>
                    <ShieldCheck size={12} className="my-0.5 text-[#059669]" />
                    <span>KNIGHTZONE</span>
                  </div>
                </div>

                <div className="text-center sm:text-right">
                  <div className="font-serif italic text-base text-[#0A0E1A] border-b border-[#E5E7EB] pb-1 mb-1 font-bold">
                    {certData.directorTitle || "Verification Officer"}
                  </div>
                  <span className="text-[10px] uppercase font-mono tracking-wider">Cryptographic Registry</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <div className="no-print">
        <Footer />
      </div>
    </div>
  );
}

import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FiArrowLeft, FiX, FiPlay } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { getStored, submit_warranty_claim } from '@/user/api/userApi';

/* ───────────────────────── theme ───────────────────────── */
const NAVY = '#0B0B2B';
const YELLOW = '#FDD63B';
const FONT = { fontFamily: 'Inter, "Segoe UI", Roboto, Arial, sans-serif' };
const MAX_CHARS = 500;
const MAX_FILES = 10;
const MAX_FILE_MB = 50;

const getUserId = () => {
  try {
    const user = getStored('user', null) || getStored('userData', null);
    return user?.id || user?.user_id || getStored('userId', '') || '';
  } catch {
    return '';
  }
};

const YELLOW_BTN =
  'w-full block py-2.5 rounded-full text-xs font-bold uppercase tracking-wide text-[#0B0B2B] shadow-md shadow-black/10 transition active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed';

/* ───────────────────────── stepper ───────────────────────── */
const Stepper = ({ step }) => (
  <div className="flex items-center">
    {[1, 2, 3].map((n, i) => (
      <div key={n} className={`flex items-center ${i < 2 ? 'flex-1' : ''}`}>
        <span
          className={`w-3.5 h-3.5 rounded-full flex-shrink-0 border-2 transition-colors ${
            n <= step ? 'bg-[#0B1217] border-[#0B1217]' : 'bg-white border-gray-500'
          }`}
        />
        {i < 2 && (
          <span
            className={`h-[2px] flex-1 transition-colors ${
              n < step ? 'bg-[#0B1217]' : 'bg-gray-200'
            }`}
          />
        )}
      </div>
    ))}
  </div>
);

/* ───────────────────────── page ───────────────────────── */
function SubmitWarrantyClaim() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const userId = getUserId();

  // id URL me nahi, router state me aati hai
  const bookingId = state?.booking_id ?? state?.bookingId ?? '';
  const productId = state?.product_id ?? state?.productId ?? '';

  const [step, setStep] = useState(1);
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]); // [{ file, url, isVideo }]
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);
  const filesRef = useRef([]);
  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  // direct URL open / refresh par state nahi hoti -> wapas bhej do
  useEffect(() => {
    if (!bookingId) {
      toast.info('Please select a booking to claim warranty');
      navigate('/dashboard/bookings', { replace: true });
    }
  }, [bookingId, navigate]);

  // unmount par object urls free karo
  useEffect(
    () => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.url)),
    [],
  );

  const handleBack = () => {
    if (submitting) return;
    if (step > 1) setStep(step - 1);
    else navigate(-1);
  };

  const handlePick = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = ''; // same file dobara select ho sake
    if (!picked.length) return;

    const next = [...files];
    for (const file of picked) {
      if (next.length >= MAX_FILES) {
        toast.warn(`Maximum ${MAX_FILES} files allowed`);
        break;
      }
      if (file.size > MAX_FILE_MB * 1024 * 1024) {
        toast.warn(`${file.name} is larger than ${MAX_FILE_MB}MB`);
        continue;
      }
      next.push({
        file,
        url: URL.createObjectURL(file),
        isVideo: file.type.startsWith('video/'),
      });
    }
    setFiles(next);
  };

  const removeFile = (idx) => {
    setFiles((prev) => {
      URL.revokeObjectURL(prev[idx]?.url);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const canContinue1 = description.trim().length > 0;

  const handleSubmit = async () => {
    if (submitting) return;
    if (!userId) return toast.error('User ID missing. Please login again.');
    if (!description.trim()) {
      setStep(1);
      return toast.warn('Please describe the issue');
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('userid', userId);
      fd.append('booking_id', bookingId);
      fd.append('product_id', productId);
      fd.append('description', description.trim());
      files.forEach((f) => fd.append('media[]', f.file));

      const res = await submit_warranty_claim(fd);
      const ok = res?.result === true || String(res?.result).toLowerCase() === 'true';

      if (ok) {
        toast.success(res?.msg || 'Warranty claim submitted successfully');
        navigate('/dashboard/bookings', { replace: true });
      } else {
        toast.error(res?.msg || 'Could not submit the claim. Please try again.');
      }
    } catch (err) {
      console.error('[SubmitWarrantyClaim] error:', err);
      toast.error('Could not submit the claim. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const thumbs = useMemo(
    () =>
      files.map((f, i) => (
        <div
          key={f.url}
          className="relative w-20 h-20 rounded-lg overflow-hidden bg-gray-100 border border-gray-200"
        >
          {f.isVideo ? (
            <>
              <video src={f.url} className="w-full h-full object-cover" muted playsInline />
              <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-white text-base">
                <FiPlay />
              </span>
            </>
          ) : (
            <img src={f.url} alt={f.file.name} className="w-full h-full object-cover" />
          )}
          {step === 2 && (
            <button
              type="button"
              onClick={() => removeFile(i)}
              aria-label="Remove"
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center text-xs"
            >
              <FiX />
            </button>
          )}
        </div>
      )),
    [files, step],
  );

  if (!bookingId) return null;

  return (
    <div className="min-h-screen bg-[#FCF8FF] flex flex-col" style={FONT}>
      {/* header */}
      <header className="bg-white border-b border-gray-200 h-12 flex items-center px-3 relative">
        <button
          onClick={handleBack}
          aria-label="Back"
          className="w-8 h-8 flex items-center justify-center text-lg"
          style={{ color: NAVY }}
        >
          <FiArrowLeft />
        </button>
        <h1
          className="absolute left-1/2 -translate-x-1/2 text-base font-bold"
          style={{ color: NAVY }}
        >
          Step {step} of 3
        </h1>
      </header>

      {/* narrow centered area */}
      <main className="flex-1 w-full flex justify-center px-4 py-5">
        {/* bordered card — saara content isi ke andar */}
        <div className="w-full max-w-6xl flex flex-col rounded-2xl border border-gray-300 bg-white px-5 pt-5 pb-5 shadow-sm">
          <Stepper step={step} />

          {/* ── step 1 ── */}
          {step === 1 && (
            <>
              <h2 className="mt-6 text-xl font-bold" style={{ color: NAVY }}>
                Describe the issue
              </h2>
              <p className="mt-1 text-sm text-gray-500">Please describe the issue in detail.</p>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value.slice(0, MAX_CHARS))}
                rows={6}
                placeholder="Type here..."
                className="mt-4 w-full resize-none rounded-2xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-[#FDD63B] focus:ring-0"
              />
              <p className="mt-1.5 text-right text-xs text-gray-500">
                {description.length} / {MAX_CHARS}
              </p>

              <div className="mt-auto pt-6">
                <button
                  onClick={() => setStep(2)}
                  disabled={!canContinue1}
                  className={YELLOW_BTN}
                  style={{ background: YELLOW }}
                >
                  Continue
                </button>
              </div>
            </>
          )}

          {/* ── step 2 ── */}
          {step === 2 && (
            <>
              <h2 className="mt-6 text-xl font-bold" style={{ color: NAVY }}>
                Upload photos &amp; videos
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Upload images or videos showing the issue.
              </p>

              <input
                ref={inputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handlePick}
                className="hidden"
              />
              <button
                onClick={() => inputRef.current?.click()}
                className={`${YELLOW_BTN} mt-4`}
                style={{ background: YELLOW }}
              >
                Add Photos / Videos
              </button>

              {files.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{thumbs}</div>}

              <div className="mt-auto pt-6">
                <button
                  onClick={() => setStep(3)}
                  className={YELLOW_BTN}
                  style={{ background: YELLOW }}
                >
                  Continue
                </button>
              </div>
            </>
          )}

          {/* ── step 3 ── */}
          {step === 3 && (
            <>
              <h2 className="mt-6 text-xl font-bold" style={{ color: NAVY }}>
                Review &amp; Submit
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Please review your information before submitting.
              </p>

              <div className="mt-4 rounded-2xl border border-gray-300 bg-white px-3.5 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-gray-700">Description</p>
                  <button
                    onClick={() => setStep(1)}
                    className="text-xs font-semibold text-[#F5C400]"
                    disabled={submitting}
                  >
                    Edit
                  </button>
                </div>
                <p className="mt-1.5 text-sm text-gray-600 break-words whitespace-pre-wrap">
                  {description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <p className="text-sm font-bold text-gray-700">Photos &amp; Videos</p>
                <button
                  onClick={() => setStep(2)}
                  className="text-xs font-semibold text-[#F5C400]"
                  disabled={submitting}
                >
                  Edit
                </button>
              </div>
              {files.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-2">{thumbs}</div>
              ) : (
                <p className="mt-2 text-xs text-gray-400">No photos or videos added.</p>
              )}

              <div className="mt-auto pt-6">
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className={`${YELLOW_BTN} inline-flex items-center justify-center gap-2`}
                  style={{ background: YELLOW }}
                >
                  {submitting ? (
                    <>
                      <span className="h-3.5 w-3.5 rounded-full border-2 border-[#0B0B2B]/30 border-t-[#0B0B2B] animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    'Submit Claim'
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default SubmitWarrantyClaim;
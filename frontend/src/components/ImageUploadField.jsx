'use client';

import { useRef, useState } from 'react';
import axios from 'axios';
import { Image as ImageIcon, RefreshCw, Upload, X } from 'lucide-react';
import { uploadAPI } from '@/services/apiService';
import { cloudinaryImage, BANNER_TRANSFORM } from '@/lib/cloudinary';

// GIF is intentionally excluded for now. It is planned as a premium feature.
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

export default function ImageUploadField({
  kind,
  label,
  hint,
  recommended,
  value,
  onChange,
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const isBanner = kind === 'banner';
  const preview = value?.url
    ? cloudinaryImage(
        value.url,
        isBanner ? BANNER_TRANSFORM : { width: 96, height: 96 }
      )
    : null;

  const openPicker = () => {
    if (!uploading) inputRef.current?.click();
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError('');

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Use a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Image must be 2MB or smaller.');
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const { data: signature } = await uploadAPI.sign(kind);

      const form = new FormData();
      form.append('file', file);
      form.append('api_key', signature.apiKey);
      form.append('timestamp', String(signature.timestamp));
      form.append('signature', signature.signature);
      form.append('folder', signature.folder);
      form.append('allowed_formats', signature.allowedFormats);

      const response = await axios.post(signature.uploadUrl, form, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
          }
        },
      });

      onChange({
        url: response.data.secure_url,
        publicId: response.data.public_id,
      });
    } catch (err) {
      const raw = err.response?.data?.error?.message
        || err.response?.data?.error
        || err.message;
      setError(typeof raw === 'string' ? raw : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono">
          {label}
        </label>
        {value && !uploading && (
          <button
            type="button"
            onClick={() => { setError(''); onChange(null); }}
            className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#9ca3af] hover:text-[#ff8a85] transition-colors"
          >
            <X size={11} /> Remove
          </button>
        )}
      </div>

      <div
        className={`relative overflow-hidden border border-[#2d3038] bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] rounded ${
          isBanner ? 'w-full max-w-[468px] aspect-[468/60]' : 'w-24 h-24'
        }`}
      >
        {preview ? (
          <img
            src={preview}
            alt={isBanner ? 'Banner preview' : 'Logo preview'}
            className="w-full h-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-[#4b5563]">
            <ImageIcon size={isBanner ? 20 : 18} />
            <span className="text-[9px] font-mono uppercase tracking-widest">
              {isBanner ? 'No banner' : 'No logo'}
            </span>
          </div>
        )}

        {uploading && (
          <div className="absolute inset-0 bg-[#0c0d0e]/80 flex flex-col items-center justify-center gap-2">
            <RefreshCw size={18} className="animate-spin text-[#3ca44a]" />
            <span className="text-[10px] font-mono font-bold text-[#e3e2e7]">{progress}%</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={openPicker}
          disabled={uploading}
          className="mc-btn mc-btn--secondary inline-flex items-center gap-1.5 bg-[#16171b] border border-[#2d3038] text-[#9ca3af] hover:border-[#3ca44a] hover:text-[#f3f4f6] px-3 py-1.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider transition-colors disabled:opacity-50 disabled:pointer-events-none"
        >
          {uploading ? <RefreshCw size={12} className="animate-spin" /> : <Upload size={12} />}
          {uploading ? 'Uploading…' : value ? 'Replace' : `Upload ${isBanner ? 'banner' : 'logo'}`}
        </button>
        <span className="text-[10px] text-[#6b7280] font-mono">
          {recommended || (isBanner ? '468×60 displayed · 936×120 recommended' : '256×256 recommended')}
          {' · '}JPG/PNG/WebP · max 2MB
        </span>
      </div>

      {hint && !error && <p className="text-[10px] text-[#6b7280]">{hint}</p>}
      {error && <p className="text-[10px] text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-2.5 py-1.5">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFile}
        className="hidden"
        aria-label={label}
      />
    </div>
  );
}

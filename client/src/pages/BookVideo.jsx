// 6-step client video editing request ("Book My Video") with real private file upload.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR } from '../api/format';
import { useToast } from '../components/Toast';

const SERVICES = [
  { name: 'Wedding Video Editing', estimate: 25000 },
  { name: 'Cinematic Video Editing', estimate: 18000 },
  { name: 'Instagram Reel Editing', estimate: 6000 },
  { name: 'YouTube Video Editing', estimate: 10000 },
  { name: 'Travel Video Editing', estimate: 14000 },
  { name: 'Corporate Video Editing', estimate: 22000 },
  { name: 'Product Advertisement', estimate: 20000 },
  { name: 'Photography Editing', estimate: 8000 },
  { name: 'Event Highlight Editing', estimate: 15000 },
  { name: 'Custom Editing', estimate: 12000 },
];

const STYLES = [
  'Cinematic',
  'Professional',
  'Minimal',
  'Trending Social Media',
  'Documentary',
  'Wedding Film',
  'Creative',
  'Custom',
];

const PLATFORMS = ['Instagram', 'YouTube', 'Facebook', 'TikTok', 'Personal Use', 'Other'];
const ALLOWED_EXTS = ['.mp4', '.mov', '.mkv', '.webm', '.avi', '.jpg', '.jpeg', '.png', '.webp', '.mp3', '.wav', '.aac', '.m4a', '.pdf'];
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const STEP_LABELS = ['1. Service', '2. Raw Media', '3. Instructions', '4. Subtitles', '5. Delivery', '6. Review'];

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function BookVideo() {
  const { showToast } = useToast();
  const [step, setStep] = useState(1);

  const [service, setService] = useState('Wedding Video Editing');
  const [rawFiles, setRawFiles] = useState([]);
  const [fileError, setFileError] = useState('');

  const [editing, setEditing] = useState({
    title: '',
    description: '',
    expectedDuration: '',
    format: 'MP4 (H.264)',
    resolution: '4K UHD',
    aspectRatio: '16:9',
    style: 'Cinematic',
    musicPreference: '',
    referenceUrl: '',
    specialInstructions: '',
  });

  const [subtitles, setSubtitles] = useState({
    needed: false,
    language: 'English',
    captionLanguage: 'English',
    style: 'Clean minimal',
    position: 'Bottom center',
    font: 'Sans-serif bold',
    color: 'White with soft shadow',
    deliveryType: 'Burned-in',
    animatedCaptions: false,
    socialCaptions: false,
    notes: '',
  });
  const [srtFile, setSrtFile] = useState(null);

  const [delivery, setDelivery] = useState({
    requiredDate: '',
    aspectRatio: '16:9',
    outputFormat: 'MP4',
    versionsCount: 1,
    platform: 'YouTube',
  });

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [createdProject, setCreatedProject] = useState(null);

  const selectedServiceObj = SERVICES.find((s) => s.name === service) || SERVICES[0];

  const handleRawFileSelect = (e) => {
    setFileError('');
    const picked = Array.from(e.target.files || []);
    const valid = [];

    for (const file of picked) {
      const ext = `.${file.name.split('.').pop().toLowerCase()}`;
      if (!ALLOWED_EXTS.includes(ext)) {
        setFileError(`Unsupported file "${file.name}". Allowed: video, image, audio, or PDF.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFileError(`"${file.name}" exceeds the 100 MB per-file limit.`);
        continue;
      }
      valid.push(file);
    }

    setRawFiles((prev) => [...prev, ...valid].slice(0, 10));
    e.target.value = '';
  };

  const handleSrtSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = `.${file.name.split('.').pop().toLowerCase()}`;
    if (ext !== '.srt' && ext !== '.vtt') {
      setErrors((prev) => ({ ...prev, srt: 'Subtitle file must be .srt or .vtt' }));
      return;
    }
    setErrors((prev) => ({ ...prev, srt: '' }));
    setSrtFile(file);
  };

  const validateCurrentStep = () => {
    const next = {};
    if (step === 3 && !editing.title.trim()) {
      next.title = 'Project title is required';
    }
    if (step === 5 && !delivery.requiredDate) {
      next.requiredDate = 'Required delivery date is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    if (!validateCurrentStep()) return;
    setStep((prev) => Math.min(6, prev + 1));
  };

  const handleSubmitAll = async () => {
    setSubmitting(true);
    setSubmitError('');
    setUploadProgress(0);

    try {
      const reqRes = await api.post('/client-portal/requests', {
        service,
        title: editing.title.trim(),
        description: editing.description.trim(),
        deadline: delivery.requiredDate,
        editingSpecs: editing,
        subtitleSpecs: subtitles,
        deliverySpecs: delivery,
      });

      const project = reqRes.data.project;

      if (rawFiles.length > 0) {
        const rawForm = new FormData();
        rawForm.append('projectId', project._id);
        rawForm.append('kind', 'raw');
        rawFiles.forEach((f) => rawForm.append('files', f));

        await api.post('/files/upload', rawForm, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
            }
          },
        });
      }

      if (srtFile) {
        const srtForm = new FormData();
        srtForm.append('projectId', project._id);
        srtForm.append('kind', 'subtitle');
        srtForm.append('files', srtFile);
        await api.post('/files/upload', srtForm, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      setCreatedProject(project);
      showToast('Editing request submitted.');
    } catch (err) {
      setSubmitError(
        `${getApiError(err).message}. If the project was created, you can manage uploads inside My Projects.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (createdProject) {
    return (
      <section className="card">
        <div className="alert alert-success">
          <strong>Request submitted!</strong> Reference code:{' '}
          <span className="num">{createdProject.projectCode || createdProject._id}</span>
        </div>
        <h2>{createdProject.title}</h2>
        <p className="muted">
          Service: {createdProject.category} &middot; Target delivery:{' '}
          {formatDate(createdProject.deadline)} &middot; Estimated fee:{' '}
          <strong className="num">{formatINR(createdProject.price)}</strong>
        </p>
        <div className="actions">
          <Link to={`/portal/projects/${createdProject._id}`} className="btn btn-primary">
            View project status
          </Link>
          <Link to="/portal" className="btn btn-secondary">
            Back to My Projects
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="wizard-steps" aria-label="Request progress">
        {STEP_LABELS.map((label, idx) => {
          const num = idx + 1;
          const cls =
            num === step ? 'wizard-step-pill active' : num < step ? 'wizard-step-pill done' : 'wizard-step-pill';
          return (
            <div key={label} className={cls}>
              {label}
            </div>
          );
        })}
      </div>

      {submitError && <div className="alert alert-error">{submitError}</div>}

      {step === 1 && (
        <div>
          <h2>Step 1: Select editing service</h2>
          <p className="muted">Choose the service closest to what you need.</p>
          <div className="service-grid">
            {SERVICES.map((item) => (
              <button
                key={item.name}
                type="button"
                className={`service-option ${service === item.name ? 'selected' : ''}`}
                onClick={() => setService(item.name)}
              >
                <strong style={{ display: 'block', marginBottom: '0.25rem' }}>{item.name}</strong>
                <span className="muted num">Starts around {formatINR(item.estimate)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <h2>Step 2: Upload raw media</h2>
          <p className="muted">
            Attach raw video clips, photos, logos, music, or voiceovers (private storage, max 100 MB per file).
          </p>

          {fileError && <div className="alert alert-error">{fileError}</div>}

          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label htmlFor="raw-media-input">Select files (up to 10)</label>
            <input
              id="raw-media-input"
              type="file"
              multiple
              accept={ALLOWED_EXTS.join(',')}
              onChange={handleRawFileSelect}
            />
          </div>

          {rawFiles.length === 0 ? (
            <p className="muted">No files attached yet (you can also upload files later from your project page).</p>
          ) : (
            <ul className="list-plain">
              {rawFiles.map((file, idx) => (
                <li key={`${file.name}-${idx}`}>
                  <div>
                    <strong>{file.name}</strong>
                    <div className="muted num">{formatBytes(file.size)}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setRawFiles((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="form-grid">
          <h2>Step 3: Editing instructions</h2>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="req-title">Project title *</label>
              <input
                id="req-title"
                value={editing.title}
                onChange={(e) => {
                  setEditing((p) => ({ ...p, title: e.target.value }));
                  setErrors((err) => ({ ...err, title: '' }));
                }}
                placeholder="e.g. Udaipur wedding highlight film"
              />
              {errors.title && <span className="field-error">{errors.title}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="req-style">Preferred editing style</label>
              <select
                id="req-style"
                value={editing.style}
                onChange={(e) => setEditing((p) => ({ ...p, style: e.target.value }))}
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="req-desc">Video description</label>
            <textarea
              id="req-desc"
              rows={3}
              value={editing.description}
              onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))}
              placeholder="Summarize the story, key moments to include, or mood..."
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="req-duration">Expected final duration</label>
              <input
                id="req-duration"
                value={editing.expectedDuration}
                onChange={(e) => setEditing((p) => ({ ...p, expectedDuration: e.target.value }))}
                placeholder="e.g. 4-5 minutes"
              />
            </div>
            <div className="form-group">
              <label htmlFor="req-resolution">Resolution</label>
              <select
                id="req-resolution"
                value={editing.resolution}
                onChange={(e) => setEditing((p) => ({ ...p, resolution: e.target.value }))}
              >
                <option value="1080p HD">1080p HD</option>
                <option value="4K UHD">4K UHD</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="req-aspect">Aspect ratio</label>
              <select
                id="req-aspect"
                value={editing.aspectRatio}
                onChange={(e) => setEditing((p) => ({ ...p, aspectRatio: e.target.value }))}
              >
                <option value="16:9">16:9 (Landscape)</option>
                <option value="9:16">9:16 (Vertical Reel/Short)</option>
                <option value="1:1">1:1 (Square)</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="req-music">Background music preference</label>
              <input
                id="req-music"
                value={editing.musicPreference}
                onChange={(e) => setEditing((p) => ({ ...p, musicPreference: e.target.value }))}
                placeholder="Acoustic guitar, upbeat electronic, or attached file"
              />
            </div>
            <div className="form-group">
              <label htmlFor="req-ref">Reference video URL</label>
              <input
                id="req-ref"
                value={editing.referenceUrl}
                onChange={(e) => setEditing((p) => ({ ...p, referenceUrl: e.target.value }))}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="req-special">Special instructions</label>
            <textarea
              id="req-special"
              rows={2}
              value={editing.specialInstructions}
              onChange={(e) => setEditing((p) => ({ ...p, specialInstructions: e.target.value }))}
              placeholder="Color grading notes, logo placement, or clips to skip..."
            />
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="form-grid">
          <h2>Step 4: Subtitle and caption requirements</h2>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="sub-needed">Do you need subtitles?</label>
              <select
                id="sub-needed"
                value={subtitles.needed ? 'yes' : 'no'}
                onChange={(e) => setSubtitles((p) => ({ ...p, needed: e.target.value === 'yes' }))}
              >
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="sub-delivery">Subtitle delivery format</label>
              <select
                id="sub-delivery"
                value={subtitles.deliveryType}
                onChange={(e) => setSubtitles((p) => ({ ...p, deliveryType: e.target.value }))}
              >
                <option value="Burned-in">Burned-in on video</option>
                <option value="Separate SRT file">Separate SRT file</option>
                <option value="Both">Both burned-in and SRT</option>
              </select>
            </div>
          </div>

          {subtitles.needed && (
            <>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="sub-lang">Subtitle language</label>
                  <input
                    id="sub-lang"
                    value={subtitles.language}
                    onChange={(e) => setSubtitles((p) => ({ ...p, language: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="sub-cap-lang">Caption language</label>
                  <input
                    id="sub-cap-lang"
                    value={subtitles.captionLanguage}
                    onChange={(e) => setSubtitles((p) => ({ ...p, captionLanguage: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="sub-pos">Position</label>
                  <input
                    id="sub-pos"
                    value={subtitles.position}
                    onChange={(e) => setSubtitles((p) => ({ ...p, position: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="sub-font">Font preference</label>
                  <input
                    id="sub-font"
                    value={subtitles.font}
                    onChange={(e) => setSubtitles((p) => ({ ...p, font: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="sub-color">Subtitle color</label>
                  <input
                    id="sub-color"
                    value={subtitles.color}
                    onChange={(e) => setSubtitles((p) => ({ ...p, color: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="sub-style">Style</label>
                  <input
                    id="sub-style"
                    value={subtitles.style}
                    onChange={(e) => setSubtitles((p) => ({ ...p, style: e.target.value }))}
                  />
                </div>
              </div>

              <div className="actions">
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={subtitles.animatedCaptions}
                    onChange={(e) => setSubtitles((p) => ({ ...p, animatedCaptions: e.target.checked }))}
                  />
                  <span>Animated captions</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={subtitles.socialCaptions}
                    onChange={(e) => setSubtitles((p) => ({ ...p, socialCaptions: e.target.checked }))}
                  />
                  <span>Social media captions</span>
                </label>
              </div>
            </>
          )}

          <div className="form-group">
            <label htmlFor="srt-upload">Existing SRT/VTT subtitle file (optional)</label>
            <input id="srt-upload" type="file" accept=".srt,.vtt" onChange={handleSrtSelect} />
            {srtFile && <span className="muted">Attached: {srtFile.name}</span>}
            {errors.srt && <span className="field-error">{errors.srt}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="sub-notes">Additional subtitle instructions</label>
            <textarea
              id="sub-notes"
              rows={2}
              value={subtitles.notes}
              onChange={(e) => setSubtitles((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Spelling of speaker names, brand terms..."
            />
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="form-grid">
          <h2>Step 5: Delivery requirements</h2>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="del-date">Required delivery date *</label>
              <input
                id="del-date"
                type="date"
                value={delivery.requiredDate}
                onChange={(e) => {
                  setDelivery((p) => ({ ...p, requiredDate: e.target.value }));
                  setErrors((err) => ({ ...err, requiredDate: '' }));
                }}
              />
              {errors.requiredDate && <span className="field-error">{errors.requiredDate}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="del-platform">Publishing platform</label>
              <select
                id="del-platform"
                value={delivery.platform}
                onChange={(e) => setDelivery((p) => ({ ...p, platform: e.target.value }))}
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="del-aspect">Preferred aspect ratio</label>
              <select
                id="del-aspect"
                value={delivery.aspectRatio}
                onChange={(e) => setDelivery((p) => ({ ...p, aspectRatio: e.target.value }))}
              >
                <option value="16:9">16:9</option>
                <option value="9:16">9:16</option>
                <option value="1:1">1:1</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="del-format">Final output format</label>
              <select
                id="del-format"
                value={delivery.outputFormat}
                onChange={(e) => setDelivery((p) => ({ ...p, outputFormat: e.target.value }))}
              >
                <option value="MP4">MP4 (H.264)</option>
                <option value="MOV">MOV (ProRes)</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="del-versions">Number of final versions</label>
              <input
                id="del-versions"
                type="number"
                min="1"
                max="10"
                value={delivery.versionsCount}
                onChange={(e) => setDelivery((p) => ({ ...p, versionsCount: e.target.value }))}
              />
            </div>
          </div>
        </div>
      )}

      {step === 6 && (
        <div>
          <h2>Step 6: Review and submit</h2>
          <div className="card" style={{ background: 'var(--surface-subtle)' }}>
            <p><strong>Service:</strong> {service} (estimated <span className="num">{formatINR(selectedServiceObj.estimate)}</span>)</p>
            <p><strong>Title:</strong> {editing.title}</p>
            <p><strong>Raw files attached:</strong> {rawFiles.length} {srtFile ? `+ ${srtFile.name}` : ''}</p>
            <p><strong>Style & Specs:</strong> {editing.style}, {editing.resolution}, {editing.aspectRatio}</p>
            <p><strong>Subtitles:</strong> {subtitles.needed ? `Yes (${subtitles.language}, ${subtitles.deliveryType})` : 'No'}</p>
            <p style={{ marginBottom: 0 }}>
              <strong>Delivery:</strong> {formatDate(delivery.requiredDate)} &middot; {delivery.platform} &middot; {delivery.outputFormat} ({delivery.versionsCount} version{Number(delivery.versionsCount) === 1 ? '' : 's'})
            </p>
          </div>

          {submitting && rawFiles.length > 0 && (
            <div style={{ marginBottom: '1rem' }}>
              <div className="muted" style={{ marginBottom: '0.35rem' }}>
                Uploading files... {uploadProgress}%
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="actions" style={{ justifyContent: 'space-between', marginTop: '1.5rem' }}>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={step === 1 || submitting}
          onClick={() => setStep((p) => Math.max(1, p - 1))}
        >
          &larr; Back
        </button>

        {step < 6 ? (
          <button type="button" className="btn btn-primary" onClick={goNext}>
            Continue &rarr;
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={submitting}
            onClick={handleSubmitAll}
          >
            {submitting ? 'Submitting...' : 'Submit editing request'}
          </button>
        )}
      </div>
    </section>
  );
}

import { useState, useEffect, useRef } from 'react'
import './App.css'

const API = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

function App() {
  const [mode, setMode] = useState('text')
  const [text, setText] = useState('')
  const [image, setImage] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const glowRef = useRef(null)
  const ringRef = useRef(null)

  useEffect(() => {
    const onMove = (e) => {
      const pos = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`
      if (glowRef.current) {
        glowRef.current.style.opacity = '1'
        glowRef.current.style.transform = pos
      }
      if (ringRef.current) {
        ringRef.current.style.opacity = '1'
        ringRef.current.style.transform = pos
      }
    }
    const onDown = () => ringRef.current?.classList.add('clicking')
    const onUp = () => ringRef.current?.classList.remove('clicking')
    const onLeave = () => {
      if (glowRef.current) glowRef.current.style.opacity = '0'
      if (ringRef.current) ringRef.current.style.opacity = '0'
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('mouseup', onUp)
    document.addEventListener('mouseleave', onLeave)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  const pickFile = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Please upload a valid image.')
    if (file.size > 7 * 1024 * 1024) return setError('Image must be under 7 MB.')

    const reader = new FileReader()
    reader.onload = () => {
      setImage({ name: file.name, size: file.size, src: reader.result })
      setResult(null)
      setError('')
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const value = text.trim()
    if (mode === 'text' && !value) return setError('Enter some text or a URL.')
    if (mode === 'image' && !image) return setError('Upload an image first.')

    setLoading(true)
    try {
      const res = await fetch(`${API}${mode === 'text' ? '/generate' : '/generate-image'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'text' ? { text: value } : { imageData: image.src }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to generate QR.')
      setResult({ qr: data.qr, label: mode === 'text' ? value : image.name })
    } catch (err) {
      setError(err.message || 'Server error.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page">
      <div ref={glowRef} className="cursor-glow" aria-hidden="true" />
      <div ref={ringRef} className="cursor-ring" aria-hidden="true" />
      <div className="bg-animation" aria-hidden="true">
        <span className="orb orb-1" />
        <span className="orb orb-2" />
        <span className="orb orb-3" />
        <div className="bg-grid" />
      </div>

      <section className="card">
        <header className="header">
          <div className="badge">QR Studio</div>
          <h1>QR Code Generator</h1>
          <p className="subtitle">Create a QR code from text, links, or an image.</p>
        </header>

        <div className="mode-tabs">
          {['text', 'image'].map((m) => (
            <button
              key={m}
              type="button"
              className={`tab-btn ${mode === m ? 'active' : ''}`}
              onClick={() => { setMode(m); setResult(null); setError('') }}
            >
              {m === 'text' ? 'Text / URL' : 'Upload Image'}
            </button>
          ))}
        </div>

        <form className="form" onSubmit={handleSubmit}>
          {mode === 'text' ? (
            <div className="input-row">
              <input
                type="text"
                value={text}
                onChange={(e) => { setText(e.target.value); setError('') }}
                placeholder="https://example.com or any text..."
              />
              {text && (
                <button type="button" className="clear-btn" onClick={() => { setText(''); setResult(null) }}>
                  Clear
                </button>
              )}
            </div>
          ) : !image ? (
            <label
              className="dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files?.[0]) }}
            >
              <input
                type="file"
                accept="image/*"
                onChange={(e) => pickFile(e.target.files?.[0])}
                className="sr-only"
              />
              <span className="dropzone-title">Click or drop an image here</span>
              <span className="dropzone-hint">PNG, JPG, WebP, GIF, SVG (max 7 MB)</span>
            </label>
          ) : (
            <div className="image-preview-card">
              <img src={image.src} alt={image.name} className="image-thumb" />
              <div className="image-meta">
                <span className="image-name">{image.name}</span>
                <span className="image-size">{(image.size / 1024).toFixed(1)} KB</span>
              </div>
              <button type="button" className="remove-image-btn" onClick={() => { setImage(null); setResult(null) }}>
                Remove
              </button>
            </div>
          )}

          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? 'Generating...' : 'Generate QR Code'}
          </button>
        </form>

        {error && <div className="error-box">{error}</div>}

        {result && (
          <div className="result">
            <div className="qr-frame">
              <img src={result.qr} alt="Generated QR code" />
            </div>
            <p className="encoded-text">{result.label}</p>
            <a href={result.qr} download="qrcode.png" className="download-btn">
              Download PNG
            </a>
          </div>
        )}
      </section>
    </main>
  )
}

export default App

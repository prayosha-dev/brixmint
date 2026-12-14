import { useEffect, useRef, useState } from 'react'

export type Device = 'desktop' | 'tablet' | 'mobile'
export const DEVICE_WIDTH: Record<Device, number> = { desktop: 1440, tablet: 820, mobile: 390 }

type Props = {
  html: string
  width: number
  className?: string
  onMessage?: (data: { type: string; [k: string]: unknown }) => void
  onReady?: (win: Window) => void
  title: string
}

// Shows a page at its real width (1440 / 820 / 390 px), scaled down to fit, keeping scroll position between updates.
export const PreviewFrame = ({ html, width, className = '', onMessage, onReady, title }: Props) => {
  const wrap = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const scrollY = useRef(0)
  const [box, setBox] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!onMessage) return
    const fn = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && e.data?.type) onMessage(e.data)
    }
    window.addEventListener('message', fn)
    return () => window.removeEventListener('message', fn)
  }, [onMessage])

  const onLoad = () => {
    const win = frame.current?.contentWindow
    if (!win) return
    win.scrollTo(0, scrollY.current)
    win.addEventListener('scroll', () => { scrollY.current = win.scrollY }, { passive: true })
    onReady?.(win)
  }

  const scale = box.w ? Math.min(1, box.w / width) : 1
  const left = box.w > width ? (box.w - width) / 2 : 0
  return (
    <div ref={wrap} className={`relative overflow-hidden ${className}`}>
      {box.w > 0 && (
        <iframe
          ref={frame}
          title={title}
          srcDoc={html}
          onLoad={onLoad}
          style={{ width, height: box.h / scale, transform: `scale(${scale})`, transformOrigin: 'top left', left, position: 'absolute', top: 0 }}
          className="border-0 bg-white"
        />
      )}
    </div>
  )
}

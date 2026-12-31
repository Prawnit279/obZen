import { useEffect, useRef, useState } from 'react'
import { FRAME_PX, playOf } from '@/data/exercise-figures'
import { useReducedMotion } from '@/hooks/useReducedMotion'

interface Props {
  /** The lift, as `figureFor` names it. */
  figure: string
  /** Its sheet of frames, from the side being looked at. */
  src: string
  alt: string
}

/** Plays a figure's sheet of frames as a loop, or shows one of them where less motion is asked for. */
export function FigurePlayer({ figure, src, alt }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const sheet = useRef<HTMLImageElement>(null)
  const [loaded, setLoaded] = useState('')
  const isStill = useReducedMotion()

  useEffect(() => {
    const pen = canvas.current?.getContext('2d')
    const image = sheet.current
    // While the next view loads, the last one stays up rather than a gap.
    if (!pen || !image || loaded !== src) return
    const { columns, rep, still } = playOf(figure)
    const draw = (frame: number) => {
      pen.clearRect(0, 0, FRAME_PX, FRAME_PX)
      pen.drawImage(
        image, (frame % columns) * FRAME_PX, Math.floor(frame / columns) * FRAME_PX, FRAME_PX, FRAME_PX,
        0, 0, FRAME_PX, FRAME_PX,
      )
    }
    if (isStill) {
      draw(still)
      return
    }
    let timer: ReturnType<typeof setTimeout>
    const play = (i: number) => {
      draw(rep[i].frame)
      timer = setTimeout(() => play((i + 1) % rep.length), rep[i].ms)
    }
    play(0)
    return () => clearTimeout(timer)
  }, [figure, src, loaded, isStill])

  return (
    <div className="relative">
      <img ref={sheet} src={src} alt={alt} onLoad={() => setLoaded(src)} className="sr-only" />
      <canvas ref={canvas} width={FRAME_PX} height={FRAME_PX} aria-hidden className="block w-full h-auto" />
    </div>
  )
}

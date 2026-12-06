import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

interface DownloadImageOptions {
  backgroundColor?: string
  pixelRatio?: number
  maxHeight?: number
}

export async function downloadAsImage(
  element: HTMLElement,
  filename: string,
  options: DownloadImageOptions = {}
): Promise<void> {
  const { toPng } = await import('html-to-image')
  const targetHeight = options.maxHeight
    ? Math.min(element.scrollHeight, options.maxHeight)
    : undefined
  const dataUrl = await toPng(element, {
    backgroundColor: options.backgroundColor ?? '#ffffff',
    pixelRatio: options.pixelRatio ?? 2,
    height: targetHeight,
    style: targetHeight
      ? {
          maxHeight: `${targetHeight}px`,
          height: `${targetHeight}px`,
          overflow: 'hidden',
        }
      : undefined,
  })
  const link = document.createElement('a')
  link.download = filename
  link.href = dataUrl
  link.click()
}

/** PR links are rendered from stored rows; only ever link out to github.com. */
export function safePullRequestUrl(url: string, repoFullName: string, prNumber: number): string {
  return url.startsWith('https://github.com/')
    ? url
    : `https://github.com/${repoFullName}/pull/${prNumber}`
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

/** Parses a JSON request body; returns an empty object for a missing or malformed body. */
export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** owner/repo as GitHub allows it */
export function isRepoFullName(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(value)
}
